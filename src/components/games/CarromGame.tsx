import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, Trophy, Users } from 'lucide-react';
import { sfx } from '../../lib/sound';
import type { CarromRoomMatch, Language } from '../../types';

interface CarromGameProps {
  lang: Language;
  roomId?: string;
  currentUid?: string;
  activeMatch?: CarromRoomMatch | null;
  onCarromAction?: (payload: Record<string, unknown>) => void;
}

type CoinColor = 'white' | 'black' | 'queen' | 'striker';

interface Disc {
  id: string;
  color: CoinColor;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  pocketed: boolean;
}

const BOARD = 500;
const MARGIN = 36;
const POCKET_R = 24;
const POCKETS = [
  { x: MARGIN + 8, y: MARGIN + 8 },
  { x: BOARD - MARGIN - 8, y: MARGIN + 8 },
  { x: MARGIN + 8, y: BOARD - MARGIN - 8 },
  { x: BOARD - MARGIN - 8, y: BOARD - MARGIN - 8 },
];
const COIN_R = 12;
const STRIKER_R = 15;
const FRICTION = 0.985;
const RESTITUTION = 0.86;
const STATS_KEY = 'tafran_carrom_wins';

function createInitialDiscs(): Disc[] {
  const discs: Disc[] = [];
  const cx = BOARD / 2;
  const cy = BOARD / 2;
  // Red Queen at center
  discs.push({ id: 'queen', color: 'queen', x: cx, y: cy, vx: 0, vy: 0, r: COIN_R, pocketed: false });
  // Inner ring of 6 alternating coins
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const d = COIN_R * 2.12;
    discs.push({
      id: `in_${i}`,
      color: i % 2 === 0 ? 'white' : 'black',
      x: cx + Math.cos(a) * d,
      y: cy + Math.sin(a) * d,
      vx: 0,
      vy: 0,
      r: COIN_R,
      pocketed: false,
    });
  }
  // Outer ring of 12 coins (6 white, 6 black)
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const d = COIN_R * 4.18;
    discs.push({
      id: `out_${i}`,
      color: i % 2 === 0 ? 'white' : 'black',
      x: cx + Math.cos(a) * d,
      y: cy + Math.sin(a) * d,
      vx: 0,
      vy: 0,
      r: COIN_R,
      pocketed: false,
    });
  }
  discs.push({
    id: 'striker',
    color: 'striker',
    x: cx,
    y: BOARD - MARGIN - 66,
    vx: 0,
    vy: 0,
    r: STRIKER_R,
    pocketed: false,
  });
  return discs;
}

export const CarromGame: React.FC<CarromGameProps> = ({
  lang,
  roomId,
  currentUid,
  activeMatch,
  onCarromAction,
}) => {
  const isAr = lang === 'ar';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastRemoteShotTsRef = useRef<number>(0);
  const discsRef = useRef<Disc[]>(createInitialDiscs());
  const rafRef = useRef<number | null>(null);
  const draggingRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });
  const shotInProgressRef = useRef(false);
  const turnPocketedRef = useRef<CoinColor[]>([]);
  const turnRef = useRef<1 | 2>(1);
  const modeRef = useRef<'bot' | 'pvp'>('bot');
  const gameOverRef = useRef(false);

  const [mode, setMode] = useState<'bot' | 'pvp'>('bot');
  const [turn, setTurn] = useState<1 | 2>(1);
  const [strikerX, setStrikerX] = useState(BOARD / 2);
  const [scores, setScores] = useState({ p1: 0, p2: 0 });
  const [status, setStatus] = useState(isAr ? 'اسحب المضرب للخلف وصوّب لإطلاق الضربة!' : 'Pull back the striker to shoot!');
  const [winner, setWinner] = useState<1 | 2 | null>(null);
  const [wins, setWins] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(STATS_KEY) || 0) || 0;
    } catch {
      return 0;
    }
  });

  modeRef.current = mode;

  const isMultiPlaying = Boolean(roomId && activeMatch && activeMatch.status === 'playing' && onCarromAction);
  const activeMultiPlayer = isMultiPlaying && activeMatch ? activeMatch.players[activeMatch.turnSeatIndex] : null;
  const isMyMultiTurn = Boolean(isMultiPlaying && activeMultiPlayer && activeMultiPlayer.uid === currentUid);

  // Replay opponent shots synced from server WebSocket
  useEffect(() => {
    const shot = activeMatch?.lastShot;
    if (!shot || !currentUid || shot.byUid === currentUid) return;
    if (shot.ts <= lastRemoteShotTsRef.current) return;
    lastRemoteShotTsRef.current = shot.ts;
    const striker = discsRef.current.find((d) => d.id === 'striker');
    if (!striker || shotInProgressRef.current) return;
    striker.pocketed = false;
    striker.x = shot.strikerX;
    striker.y = BOARD - MARGIN - 66;
    striker.vx = Math.cos(shot.angle) * shot.power;
    striker.vy = Math.sin(shot.angle) * shot.power;
    shotInProgressRef.current = true;
    turnPocketedRef.current = [];
    sfx.tap();
  }, [activeMatch?.lastShot, currentUid]);

  const placeStrikerForTurn = useCallback((nextTurn: 1 | 2, customX?: number) => {
    const s = discsRef.current.find((d) => d.id === 'striker');
    if (!s) return;
    s.pocketed = false;
    s.vx = 0;
    s.vy = 0;
    s.x = customX ?? BOARD / 2;
    s.y = nextTurn === 1 ? BOARD - MARGIN - 66 : MARGIN + 66;
    setStrikerX(s.x);
  }, []);

  const drawBoard = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, BOARD, BOARD);

    // Outer rosewood border
    ctx.fillStyle = '#3E1F14';
    ctx.fillRect(0, 0, BOARD, BOARD);

    // Inner bevel gold rim
    ctx.strokeStyle = '#C89B3C';
    ctx.lineWidth = 3;
    ctx.strokeRect(MARGIN - 4, MARGIN - 4, BOARD - (MARGIN - 4) * 2, BOARD - (MARGIN - 4) * 2);

    // Playing surface warm wood gradient
    const wood = ctx.createRadialGradient(BOARD / 2, BOARD / 2, 40, BOARD / 2, BOARD / 2, BOARD / 2);
    wood.addColorStop(0, '#EED7A8');
    wood.addColorStop(1, '#CFA469');
    ctx.fillStyle = wood;
    ctx.fillRect(MARGIN, MARGIN, BOARD - MARGIN * 2, BOARD - MARGIN * 2);

    // Corner pockets
    for (const p of POCKETS) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, POCKET_R, 0, Math.PI * 2);
      ctx.fillStyle = '#120C0A';
      ctx.fill();
      ctx.strokeStyle = '#C89B3C';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Baselines
    ctx.strokeStyle = 'rgba(62, 31, 20, 0.55)';
    ctx.lineWidth = 2;
    const lineX1 = MARGIN + 78;
    const lineX2 = BOARD - MARGIN - 78;
    for (const ly of [BOARD - MARGIN - 66, MARGIN + 66]) {
      ctx.beginPath();
      ctx.moveTo(lineX1, ly - 12);
      ctx.lineTo(lineX2, ly - 12);
      ctx.moveTo(lineX1, ly + 12);
      ctx.lineTo(lineX2, ly + 12);
      ctx.stroke();
      for (const ex of [lineX1, lineX2]) {
        ctx.beginPath();
        ctx.arc(ex, ly, 12, 0, Math.PI * 2);
        ctx.fillStyle = '#A31621';
        ctx.fill();
        ctx.strokeStyle = '#3E1F14';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    // Center star circle
    ctx.beginPath();
    ctx.arc(BOARD / 2, BOARD / 2, 62, 0, Math.PI * 2);
    ctx.strokeStyle = '#7A2A1D';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(BOARD / 2, BOARD / 2, 22, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(163, 22, 33, 0.25)';
    ctx.fill();
    ctx.strokeStyle = '#3E1F14';
    ctx.stroke();

    // Diagonal guide arrows
    ctx.strokeStyle = 'rgba(62, 31, 20, 0.25)';
    ctx.lineWidth = 1.5;
    for (const [sx, sy, ex, ey] of [
      [96, 96, 178, 178],
      [BOARD - 96, 96, BOARD - 178, 178],
      [96, BOARD - 96, 178, BOARD - 178],
      [BOARD - 96, BOARD - 96, BOARD - 178, BOARD - 178],
    ]) {
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }

    // Aiming slingshot line when dragging
    const striker = discsRef.current.find((d) => d.id === 'striker');
    if (draggingRef.current.active && striker && !striker.pocketed && !shotInProgressRef.current) {
      const dx = striker.x - draggingRef.current.x;
      const dy = striker.y - draggingRef.current.y;
      const dist = Math.min(130, Math.hypot(dx, dy));
      if (dist > 10) {
        const nx = dx / Math.hypot(dx, dy);
        const ny = dy / Math.hypot(dx, dy);
        ctx.save();
        ctx.setLineDash([7, 6]);
        ctx.strokeStyle = '#9A6B16';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(striker.x, striker.y);
        ctx.lineTo(striker.x + nx * dist * 1.9, striker.y + ny * dist * 1.9);
        ctx.stroke();
        ctx.restore();

        // Pull ring
        ctx.beginPath();
        ctx.arc(striker.x, striker.y, STRIKER_R + 4 + dist * 0.22, 0, Math.PI * 2);
        ctx.strokeStyle = dist > 90 ? '#DC2626' : '#9A6B16';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    }

    // Draw discs
    for (const d of discsRef.current) {
      if (d.pocketed) continue;
      // Soft drop shadow
      ctx.beginPath();
      ctx.arc(d.x + 2, d.y + 3, d.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      if (d.color === 'white') {
        const g = ctx.createRadialGradient(d.x - 3, d.y - 3, 2, d.x, d.y, d.r);
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(1, '#DCD3BD');
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = '#7C6C54';
      } else if (d.color === 'black') {
        const g = ctx.createRadialGradient(d.x - 3, d.y - 3, 2, d.x, d.y, d.r);
        g.addColorStop(0, '#4B4B4B');
        g.addColorStop(1, '#111111');
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = '#000000';
      } else if (d.color === 'queen') {
        const g = ctx.createRadialGradient(d.x - 3, d.y - 3, 2, d.x, d.y, d.r);
        g.addColorStop(0, '#FF6B81');
        g.addColorStop(1, '#A31621');
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = '#FDE68A';
      } else {
        const g = ctx.createRadialGradient(d.x - 4, d.y - 4, 2, d.x, d.y, d.r);
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(0.7, '#E9D5FF');
        g.addColorStop(1, '#9A6B16');
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = '#FDE68A';
      }
      ctx.lineWidth = d.color === 'striker' ? 2.5 : 1.5;
      ctx.stroke();

      // Inner ring detail
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r * 0.56, 0, Math.PI * 2);
      ctx.strokeStyle = d.color === 'black' ? 'rgba(255,255,255,0.2)' : 'rgba(62,31,20,0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }, []);

  const botTakeShot = useCallback(() => {
    if (gameOverRef.current) return;
    const striker = discsRef.current.find((d) => d.id === 'striker');
    if (!striker) return;
    const targets = discsRef.current.filter((d) => !d.pocketed && (d.color === 'black' || d.color === 'queen'));
    const fallback = discsRef.current.filter((d) => !d.pocketed && d.color !== 'striker');
    const pool = targets.length > 0 ? targets : fallback;
    if (pool.length === 0) return;

    const target = pool[Math.floor(Math.random() * pool.length)];
    const startX = Math.max(MARGIN + 84, Math.min(BOARD - MARGIN - 84, target.x + (Math.random() - 0.5) * 60));
    striker.x = startX;
    striker.y = MARGIN + 66;
    striker.pocketed = false;
    setStrikerX(startX);

    const dx = target.x - striker.x;
    const dy = target.y - striker.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    const speed = 13 + Math.random() * 6;
    const spread = (Math.random() - 0.5) * 0.08;
    const angle = Math.atan2(dy, dx) + spread;
    striker.vx = Math.cos(angle) * speed;
    striker.vy = Math.sin(angle) * speed;
    shotInProgressRef.current = true;
    turnPocketedRef.current = [];
    sfx.tap();
    void len;
  }, []);

  const finishTurn = useCallback(() => {
    shotInProgressRef.current = false;
    const pocketed = turnPocketedRef.current;
    turnPocketedRef.current = [];
    const activeTurn = turnRef.current;

    let whiteCount = 0;
    let blackCount = 0;
    let queenCount = 0;
    for (const d of discsRef.current) {
      if (d.pocketed) continue;
      if (d.color === 'white') whiteCount++;
      if (d.color === 'black') blackCount++;
      if (d.color === 'queen') queenCount++;
    }

    let deltaP1 = 0;
    let deltaP2 = 0;
    let foul = false;
    let scoredOwn = false;

    for (const c of pocketed) {
      if (c === 'striker') {
        foul = true;
      } else if (c === 'queen') {
        if (activeTurn === 1) deltaP1 += 25;
        else deltaP2 += 25;
        scoredOwn = true;
      } else if (c === 'white') {
        deltaP1 += 10;
        if (activeTurn === 1) scoredOwn = true;
      } else if (c === 'black') {
        deltaP2 += 10;
        if (activeTurn === 2) scoredOwn = true;
      }
    }

    if (foul) {
      if (activeTurn === 1) deltaP1 -= 5;
      else deltaP2 -= 5;
    }

    if (isMultiPlaying && isMyMultiTurn && onCarromAction) {
      const gained = Math.max(0, Math.abs(deltaP1) + Math.abs(deltaP2) - (foul ? 5 : 0));
      onCarromAction({
        type: 'carrom:score',
        points: gained,
        keepTurn: scoredOwn && !foul,
        gameOver: (whiteCount === 0 || blackCount === 0) && queenCount === 0,
      });
    }

    setScores((prev) => {
      const next = { p1: Math.max(0, prev.p1 + deltaP1), p2: Math.max(0, prev.p2 + deltaP2) };
      if ((whiteCount === 0 || blackCount === 0) && queenCount === 0) {
        gameOverRef.current = true;
        const winPlayer: 1 | 2 = next.p1 >= next.p2 ? 1 : 2;
        setWinner(winPlayer);
        if (winPlayer === 1) {
          sfx.bigWin();
          setWins((w) => {
            const nw = w + 1;
            try {
              localStorage.setItem(STATS_KEY, String(nw));
            } catch {
              // ignore
            }
            return nw;
          });
        }
        setStatus(
          isAr
            ? winPlayer === 1
              ? 'مبروك! فزت بمباراة الكيرم!'
              : modeRef.current === 'bot'
                ? 'فاز الذكاء الاصطناعي — حاول مرة أخرى!'
                : 'فاز اللاعب 2!'
            : `Player ${winPlayer} wins!`,
        );
      } else {
        const nextTurn: 1 | 2 = scoredOwn && !foul ? activeTurn : activeTurn === 1 ? 2 : 1;
        turnRef.current = nextTurn;
        setTurn(nextTurn);
        placeStrikerForTurn(nextTurn);
        if (foul) {
          setStatus(isAr ? 'مخالفة! دخل المضرب الحفرة (-5).' : 'Foul! Striker pocketed (-5).');
        } else if (scoredOwn) {
          setStatus(isAr ? 'ضربة رائعة! دور إضافي.' : 'Nice shot! Bonus turn.');
        } else {
          setStatus(
            isAr
              ? nextTurn === 1
                ? 'دورك الآن (الأبيض)'
                : modeRef.current === 'bot'
                  ? 'دور الذكاء الاصطناعي...'
                  : 'دور اللاعب 2 (الأسود)'
              : `Player ${nextTurn}'s turn`,
          );
        }
        if (nextTurn === 2 && modeRef.current === 'bot') {
          window.setTimeout(botTakeShot, 700);
        }
      }
      return next;
    });
  }, [botTakeShot, isAr, placeStrikerForTurn]);

  useEffect(() => {
    const step = () => {
      const discs = discsRef.current;
      let moving = false;

      if (shotInProgressRef.current) {
        for (const d of discs) {
          if (d.pocketed) continue;
          d.x += d.vx;
          d.y += d.vy;
          d.vx *= FRICTION;
          d.vy *= FRICTION;
          if (Math.hypot(d.vx, d.vy) < 0.14) {
            d.vx = 0;
            d.vy = 0;
          } else {
            moving = true;
          }

          // Wall collisions
          if (d.x - d.r < MARGIN) {
            d.x = MARGIN + d.r;
            d.vx = Math.abs(d.vx) * RESTITUTION;
          } else if (d.x + d.r > BOARD - MARGIN) {
            d.x = BOARD - MARGIN - d.r;
            d.vx = -Math.abs(d.vx) * RESTITUTION;
          }
          if (d.y - d.r < MARGIN) {
            d.y = MARGIN + d.r;
            d.vy = Math.abs(d.vy) * RESTITUTION;
          } else if (d.y + d.r > BOARD - MARGIN) {
            d.y = BOARD - MARGIN - d.r;
            d.vy = -Math.abs(d.vy) * RESTITUTION;
          }

          // Pocket detection
          for (const p of POCKETS) {
            if (Math.hypot(d.x - p.x, d.y - p.y) < POCKET_R - 2) {
              d.pocketed = true;
              d.vx = 0;
              d.vy = 0;
              turnPocketedRef.current.push(d.color);
              sfx.coin();
              break;
            }
          }
        }

        // Elastic disc-to-disc collisions
        for (let i = 0; i < discs.length; i++) {
          const a = discs[i];
          if (a.pocketed) continue;
          for (let j = i + 1; j < discs.length; j++) {
            const b = discs[j];
            if (b.pocketed) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dist = Math.hypot(dx, dy);
            const minDist = a.r + b.r;
            if (dist > 0 && dist < minDist) {
              const nx = dx / dist;
              const ny = dy / dist;
              const overlap = (minDist - dist) / 2;
              a.x -= nx * overlap;
              a.y -= ny * overlap;
              b.x += nx * overlap;
              b.y += ny * overlap;

              const dvx = b.vx - a.vx;
              const dvy = b.vy - a.vy;
              const relVel = dvx * nx + dvy * ny;
              if (relVel < 0) {
                const ma = a.color === 'striker' ? 1.6 : 1;
                const mb = b.color === 'striker' ? 1.6 : 1;
                const impulse = (-(1 + RESTITUTION) * relVel) / (1 / ma + 1 / mb);
                a.vx -= (impulse / ma) * nx;
                a.vy -= (impulse / ma) * ny;
                b.vx += (impulse / mb) * nx;
                b.vy += (impulse / mb) * ny;
              }
            }
          }
        }

        if (!moving) {
          finishTurn();
        }
      }

      drawBoard();
      rafRef.current = window.requestAnimationFrame(step);
    };

    rafRef.current = window.requestAnimationFrame(step);
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, [drawBoard, finishTurn]);

  const resetGame = (newMode = mode) => {
    setMode(newMode);
    modeRef.current = newMode;
    discsRef.current = createInitialDiscs();
    turnRef.current = 1;
    shotInProgressRef.current = false;
    gameOverRef.current = false;
    turnPocketedRef.current = [];
    setTurn(1);
    setScores({ p1: 0, p2: 0 });
    setWinner(null);
    setStrikerX(BOARD / 2);
    setStatus(isAr ? 'اسحب المضرب للخلف وصوّب لإطلاق الضربة!' : 'Pull back the striker to shoot!');
    sfx.tap();
  };

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const scaleX = BOARD / rect.width;
    const scaleY = BOARD / rect.height;
    return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameOverRef.current || shotInProgressRef.current) return;
    if (isMultiPlaying && !isMyMultiTurn) return;
    if (!isMultiPlaying && turn === 2 && mode === 'bot') return;
    const p = getCanvasPoint(e);
    const striker = discsRef.current.find((d) => d.id === 'striker');
    if (!striker || Math.hypot(p.x - striker.x, p.y - striker.y) > 48) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = { active: true, x: p.x, y: p.y };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current.active) return;
    const p = getCanvasPoint(e);
    draggingRef.current.x = p.x;
    draggingRef.current.y = p.y;
  };

  const handlePointerUp = () => {
    if (!draggingRef.current.active) return;
    draggingRef.current.active = false;
    const striker = discsRef.current.find((d) => d.id === 'striker');
    if (!striker) return;
    const dx = striker.x - draggingRef.current.x;
    const dy = striker.y - draggingRef.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 12) return;
    const power = Math.min(20, dist * 0.165);
    const vx = (dx / dist) * power;
    const vy = (dy / dist) * power;
    striker.vx = vx;
    striker.vy = vy;
    shotInProgressRef.current = true;
    turnPocketedRef.current = [];
    if (isMultiPlaying && isMyMultiTurn && onCarromAction) {
      onCarromAction({
        type: 'carrom:shoot',
        strikerX: striker.x,
        angle: Math.atan2(vy, vx),
        power,
      });
    }
    sfx.tap();
  };

  const handleSliderChange = (val: number) => {
    if (shotInProgressRef.current || (turn === 2 && mode === 'bot')) return;
    setStrikerX(val);
    const striker = discsRef.current.find((d) => d.id === 'striker');
    if (striker) striker.x = val;
  };

  const isHumanTurn = isMultiPlaying ? isMyMultiTurn : !(turn === 2 && mode === 'bot') && !winner;

  return (
    <div className="space-y-4 max-w-2xl mx-auto pb-6">
      {/* Real-time Room Multiplayer Lobby (2 or 4 Players) */}
      {roomId && onCarromAction && (
        <div className="rounded-2xl border border-amber-400/35 bg-[#0A1324] p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-black text-amber-300">
              {isAr ? 'طاولة الكيرم الجماعية بالغرفة (2 أو 4 لاعبين)' : 'Room Multiplayer Carrom (2 / 4 Players)'}
            </span>
            {!activeMatch ? (
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => onCarromAction({ type: 'carrom:create', maxPlayers: 2 })}
                  className="rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-black text-slate-950"
                >
                  {isAr ? 'إنشاء 2 لاعبين' : 'Create 2P'}
                </button>
                <button
                  type="button"
                  onClick={() => onCarromAction({ type: 'carrom:create', maxPlayers: 4 })}
                  className="rounded-lg bg-sky-500 px-2.5 py-1 text-[11px] font-black text-slate-950"
                >
                  {isAr ? 'إنشاء 4 لاعبين' : 'Create 4P'}
                </button>
              </div>
            ) : (
              <div className="flex gap-1.5">
                {activeMatch.status === 'lobby' && !activeMatch.players.some((p) => p.uid === currentUid) && activeMatch.players.length < activeMatch.maxPlayers && (
                  <button
                    type="button"
                    onClick={() => onCarromAction({ type: 'carrom:join' })}
                    className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-black text-slate-950"
                  >
                    {isAr ? 'انضمام للطاولة' : 'Join Table'}
                  </button>
                )}
                {activeMatch.status === 'lobby' && activeMatch.players.length >= 2 && (
                  <button
                    type="button"
                    onClick={() => onCarromAction({ type: 'carrom:start' })}
                    className="rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-black text-slate-950"
                  >
                    {isAr ? 'ابدأ اللعب' : 'Start'}
                  </button>
                )}
                {activeMatch.status === 'finished' && (
                  <button
                    type="button"
                    onClick={() => onCarromAction({ type: 'carrom:reset' })}
                    className="rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-black text-slate-950"
                  >
                    {isAr ? 'جولة جديدة' : 'Rematch'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onCarromAction({ type: 'carrom:leave' })}
                  className="rounded-lg border border-rose-400/40 bg-rose-600/20 px-2.5 py-1 text-[11px] font-bold text-rose-200"
                >
                  {isAr ? 'مغادرة' : 'Leave'}
                </button>
              </div>
            )}
          </div>
          {activeMatch && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {activeMatch.players.map((pl, idx) => (
                <div
                  key={pl.uid}
                  className={`rounded-xl border px-2.5 py-1.5 text-[11px] ${
                    activeMatch.status === 'playing' && activeMatch.turnSeatIndex === idx
                      ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                      : 'border-white/10 bg-[#0F1C36] text-slate-200'
                  }`}
                >
                  <div className="truncate font-bold">{pl.displayName}</div>
                  <div className="font-mono text-[10px] text-amber-300">{pl.score} pts</div>
                </div>
              ))}
            </div>
          )}
          {activeMatch?.status === 'finished' && activeMatch.winnerName && (
            <div className="rounded-lg bg-emerald-500/20 px-3 py-1.5 text-center text-xs font-black text-emerald-200">
              🏆 {isAr ? `الفائز: ${activeMatch.winnerName}` : `Winner: ${activeMatch.winnerName}`}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-white">{isAr ? 'لعبة الكيرم' : 'Carrom'}</h2>
          <p className="text-xs text-slate-400">
            {isMultiPlaying && activeMultiPlayer
              ? isMyMultiTurn
                ? (isAr ? 'دورك الآن! اسحب المضرب للتسديد' : 'Your turn! Shoot!')
                : (isAr ? `دور اللاعب: ${activeMultiPlayer.displayName}` : `${activeMultiPlayer.displayName}'s turn`)
              : status}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => resetGame(mode === 'bot' ? 'pvp' : 'bot')}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-[#120E09] px-3 text-xs font-semibold text-slate-200 hover:bg-white/10"
          >
            <Users className="h-3.5 w-3.5 text-[#FDE68A]" />
            {mode === 'bot' ? (isAr ? 'ضد الذكاء' : 'vs Bot') : (isAr ? 'لاعبان' : '2 Players')}
          </button>
          <button
            onClick={() => resetGame(mode)}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/12 px-3 text-xs font-bold text-[#FDE68A] hover:bg-[#D4AF37]/20"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {isAr ? 'إعادة' : 'Reset'}
          </button>
        </div>
      </div>

      {/* Score Strip */}
      <div className="grid grid-cols-3 gap-2.5 text-center">
        <div className={`rounded-2xl border p-3 ${turn === 1 ? 'border-[#D4AF37] bg-[#21180D]' : 'border-white/10 bg-[#120E09]'}`}>
          <p className="text-[11px] text-slate-300">{isAr ? 'أنت (الأبيض)' : 'P1 (White)'}</p>
          <p className="font-mono text-xl font-extrabold text-white tabular-nums">{scores.p1}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#120E09] p-3">
          <p className="text-[11px] text-[#FDE68A] inline-flex items-center gap-1">
            <Trophy className="h-3 w-3" /> {isAr ? 'انتصاراتك' : 'Wins'}
          </p>
          <p className="font-mono text-xl font-extrabold text-[#FDE68A] tabular-nums">{wins}</p>
        </div>
        <div className={`rounded-2xl border p-3 ${turn === 2 ? 'border-[#D4AF37] bg-[#21180D]' : 'border-white/10 bg-[#120E09]'}`}>
          <p className="text-[11px] text-slate-300">{mode === 'bot' ? (isAr ? 'الخصم (الأسود)' : 'Bot') : (isAr ? 'لاعب 2' : 'P2')}</p>
          <p className="font-mono text-xl font-extrabold text-white tabular-nums">{scores.p2}</p>
        </div>
      </div>

      {/* Canvas Board */}
      <div className="rounded-3xl border border-[#C89B3C]/45 bg-[#2A140C] p-2.5 shadow-xl">
        <canvas
          ref={canvasRef}
          width={BOARD}
          height={BOARD}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-auto rounded-2xl touch-none select-none cursor-crosshair block"
        />
      </div>

      {/* Striker Position Slider */}
      <div className="rounded-2xl border border-white/10 bg-[#120E09] px-4 py-3 space-y-1.5">
        <div className="flex items-center justify-between text-xs text-slate-300">
          <span>{isAr ? 'حرّك المضرب يميناً أو يساراً ثم اسحبه للخلف للإطلاق' : 'Slide striker position, then drag back to shoot'}</span>
        </div>
        <input
          type="range"
          min={MARGIN + 84}
          max={BOARD - MARGIN - 84}
          value={strikerX}
          disabled={!isHumanTurn}
          onChange={(e) => handleSliderChange(Number(e.target.value))}
          className="w-full accent-[#D4AF37]"
        />
      </div>

      {winner && (
        <div className="rounded-2xl border border-[#D4AF37] bg-[#1B122B] p-5 text-center space-y-3">
          <p className="text-lg font-extrabold text-[#FDE68A]">{status}</p>
          <button
            onClick={() => resetGame(mode)}
            className="min-h-[44px] rounded-xl bg-gradient-to-l from-[#9A6B16] to-[#D4AF37] px-6 text-sm font-bold text-white"
          >
            {isAr ? 'جولة جديدة' : 'Play Again'}
          </button>
        </div>
      )}
    </div>
  );
};
