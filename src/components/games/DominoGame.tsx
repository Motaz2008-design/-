import React, { useEffect, useState } from 'react';
import { RotateCcw, Trophy } from 'lucide-react';
import { sfx } from '../../lib/sound';
import type { Language } from '../../types';

interface DominoGameProps {
  lang: Language;
}

interface Tile {
  id: string;
  a: number;
  b: number;
}

const STATS_KEY = 'tafran_domino_wins';

function createDeck(): Tile[] {
  const tiles: Tile[] = [];
  for (let i = 0; i <= 6; i++) {
    for (let j = i; j <= 6; j++) {
      tiles.push({ id: `${i}-${j}`, a: i, b: j });
    }
  }
  for (let i = tiles.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [tiles[i], tiles[k]] = [tiles[k], tiles[i]];
  }
  return tiles;
}

function pipPositions(n: number): Array<[number, number]> {
  const map: Record<number, Array<[number, number]>> = {
    0: [],
    1: [[50, 50]],
    2: [[26, 26], [74, 74]],
    3: [[26, 26], [50, 50], [74, 74]],
    4: [[26, 26], [74, 26], [26, 74], [74, 74]],
    5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
    6: [[26, 22], [74, 22], [26, 50], [74, 50], [26, 78], [74, 78]],
  };
  return map[n] || [];
}

const DominoFace: React.FC<{ value: number; dark?: boolean; compact?: boolean }> = ({ value, dark, compact }) => (
  <svg viewBox="0 0 100 100" className={compact ? 'h-6 w-6' : 'h-8 w-8'}>
    {pipPositions(value).map(([cx, cy], idx) => (
      <circle key={idx} cx={cx} cy={cy} r={10} fill={dark ? '#FDE68A' : '#1E102E'} />
    ))}
  </svg>
);

const sumPips = (tiles: Tile[]) => tiles.reduce((s, t) => s + t.a + t.b, 0);

export const DominoGame: React.FC<DominoGameProps> = ({ lang }) => {
  const isAr = lang === 'ar';
  const [board, setBoard] = useState<Tile[]>([]);
  const [playerHand, setPlayerHand] = useState<Tile[]>([]);
  const [botHand, setBotHand] = useState<Tile[]>([]);
  const [boneyard, setBoneyard] = useState<Tile[]>([]);
  const [turn, setTurn] = useState<'player' | 'bot'>('player');
  const [selectedBoth, setSelectedBoth] = useState<Tile | null>(null);
  const [status, setStatus] = useState('');
  const [winner, setWinner] = useState<'player' | 'bot' | 'draw' | null>(null);
  const [passCount, setPassCount] = useState(0);
  const [wins, setWins] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(STATS_KEY) || 0) || 0;
    } catch {
      return 0;
    }
  });

  const leftEnd = board.length > 0 ? board[0].a : null;
  const rightEnd = board.length > 0 ? board[board.length - 1].b : null;

  const startRound = () => {
    const deck = createDeck();
    const pHand = deck.slice(0, 7);
    const bHand = deck.slice(7, 14);
    const rest = deck.slice(14);
    setBoard([]);
    setPlayerHand(pHand);
    setBotHand(bHand);
    setBoneyard(rest);
    setSelectedBoth(null);
    setWinner(null);
    setPassCount(0);
    setTurn('player');
    setStatus(isAr ? 'اختر أي قطعة لبدء السلسلة!' : 'Play any tile to open the round!');
    sfx.tap();
  };

  useEffect(() => {
    startRound();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const canPlayLeft = (t: Tile, b: Tile[]) => b.length === 0 || t.a === b[0].a || t.b === b[0].a;
  const canPlayRight = (t: Tile, b: Tile[]) => b.length === 0 || t.a === b[b.length - 1].b || t.b === b[b.length - 1].b;

  const placeTile = (tile: Tile, side: 'left' | 'right', currentBoard: Tile[]): Tile[] => {
    if (currentBoard.length === 0) return [{ ...tile }];
    if (side === 'left') {
      const target = currentBoard[0].a;
      const oriented = tile.b === target ? tile : { id: tile.id, a: tile.b, b: tile.a };
      return [oriented, ...currentBoard];
    }
    const target = currentBoard[currentBoard.length - 1].b;
    const oriented = tile.a === target ? tile : { id: tile.id, a: tile.b, b: tile.a };
    return [...currentBoard, oriented];
  };

  const resolveVictory = (who: 'player' | 'bot' | 'draw', msg: string) => {
    setWinner(who);
    setStatus(msg);
    if (who === 'player') {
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
  };

  const handlePlayerTile = (tile: Tile) => {
    if (turn !== 'player' || winner) return;
    if (board.length === 0) {
      const nextBoard = placeTile(tile, 'right', board);
      const nextHand = playerHand.filter((x) => x.id !== tile.id);
      setBoard(nextBoard);
      setPlayerHand(nextHand);
      setPassCount(0);
      sfx.tap();
      setTurn('bot');
      setStatus(isAr ? 'دور الخصم...' : 'Bot thinking...');
      return;
    }

    const fitL = canPlayLeft(tile, board);
    const fitR = canPlayRight(tile, board);
    if (!fitL && !fitR) return;

    if (fitL && fitR && leftEnd !== rightEnd) {
      setSelectedBoth(tile);
      return;
    }
    executePlayerMove(tile, fitR ? 'right' : 'left');
  };

  const executePlayerMove = (tile: Tile, side: 'left' | 'right') => {
    const nextBoard = placeTile(tile, side, board);
    const nextHand = playerHand.filter((x) => x.id !== tile.id);
    setBoard(nextBoard);
    setPlayerHand(nextHand);
    setSelectedBoth(null);
    setPassCount(0);
    sfx.tap();
    if (nextHand.length === 0) {
      resolveVictory('player', isAr ? 'مبروك! أنهيت جميع قطعك وفزت بالجولة!' : 'You emptied your hand and won!');
      return;
    }
    setTurn('bot');
    setStatus(isAr ? 'دور الخصم...' : 'Bot thinking...');
  };

  const handleDraw = () => {
    if (turn !== 'player' || winner) return;
    if (boneyard.length === 0) {
      const nextPass = passCount + 1;
      setPassCount(nextPass);
      if (nextPass >= 2) {
        const ps = sumPips(playerHand);
        const bs = sumPips(botHand);
        if (ps < bs) resolveVictory('player', isAr ? `أُغلقت اللعبة! فزت بأقل نقاط (${ps} مقابل ${bs}).` : `Blocked! You win ${ps} vs ${bs}`);
        else if (bs < ps) resolveVictory('bot', isAr ? `أُغلقت اللعبة! فاز الخصم (${bs} مقابل ${ps}).` : `Blocked! Bot wins ${bs} vs ${ps}`);
        else resolveVictory('draw', isAr ? `تعادل! (${ps} - ${bs})` : 'Draw!');
        return;
      }
      setTurn('bot');
      setStatus(isAr ? 'لا توجد قطع للسحب — مرّ الدور للخصم.' : 'No tiles to draw — turn passed.');
      return;
    }
    const [drawn, ...rest] = boneyard;
    setPlayerHand((prev) => [...prev, drawn]);
    setBoneyard(rest);
    sfx.coin();
    setStatus(isAr ? 'سحبت قطعة من البنك.' : 'Drew a tile.');
  };

  // Bot Turn AI
  useEffect(() => {
    if (turn !== 'bot' || winner) return;
    const timer = window.setTimeout(() => {
      let currentHand = [...botHand];
      let currentBank = [...boneyard];

      while (true) {
        const playable = currentHand.filter((t) => canPlayLeft(t, board) || canPlayRight(t, board));
        if (playable.length > 0) {
          playable.sort((x, y) => y.a + y.b - (x.a + x.b));
          const chosen = playable[0];
          const side: 'left' | 'right' = canPlayRight(chosen, board) ? 'right' : 'left';
          const nextBoard = placeTile(chosen, side, board);
          const nextHand = currentHand.filter((t) => t.id !== chosen.id);
          setBoard(nextBoard);
          setBotHand(nextHand);
          setBoneyard(currentBank);
          setPassCount(0);
          sfx.tap();
          if (nextHand.length === 0) {
            resolveVictory('bot', isAr ? 'فاز الخصم بهذه الجولة!' : 'Bot won this round!');
          } else {
            setTurn('player');
            setStatus(isAr ? 'دورك الآن — اختر قطعة مطابقة!' : 'Your turn!');
          }
          return;
        }

        if (currentBank.length > 0) {
          const [drawn, ...rest] = currentBank;
          currentHand = [...currentHand, drawn];
          currentBank = rest;
        } else {
          setBotHand(currentHand);
          setBoneyard(currentBank);
          const nextPass = passCount + 1;
          setPassCount(nextPass);
          if (nextPass >= 2) {
            const ps = sumPips(playerHand);
            const bs = sumPips(currentHand);
            if (ps < bs) resolveVictory('player', isAr ? `أُغلقت اللعبة! فزت (${ps} مقابل ${bs}).` : 'You win!');
            else if (bs < ps) resolveVictory('bot', isAr ? `أُغلقت اللعبة! فاز الخصم (${bs} مقابل ${ps}).` : 'Bot wins!');
            else resolveVictory('draw', isAr ? 'تعادل!' : 'Draw!');
          } else {
            setTurn('player');
            setStatus(isAr ? 'تخطى الخصم دوره — العب الآن!' : 'Bot passed — your turn!');
          }
          return;
        }
      }
    }, 650);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn, winner]);

  const playerHasMove = board.length === 0 || playerHand.some((t) => canPlayLeft(t, board) || canPlayRight(t, board));

  return (
    <div className="space-y-4 max-w-4xl mx-auto pb-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-white">{isAr ? 'لعبة الدومينو' : 'Domino'}</h2>
          <p className="text-xs text-slate-400">{status}</p>
        </div>

        <button
          onClick={startRound}
          className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/12 px-4 text-xs font-bold text-[#FDE68A] hover:bg-[#D4AF37]/20"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {isAr ? 'جولة جديدة' : 'New Round'}
        </button>
      </div>

      {/* HUD */}
      <div className="grid grid-cols-3 gap-2.5 text-center">
        <div className="rounded-2xl border border-white/10 bg-[#120E09] p-3">
          <p className="text-[11px] text-slate-400">{isAr ? 'قطع الخصم' : 'Bot Tiles'}</p>
          <p className="font-mono text-lg font-extrabold text-white tabular-nums">{botHand.length}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#120E09] p-3">
          <p className="text-[11px] text-slate-400">{isAr ? 'البنك (السحب)' : 'Bank'}</p>
          <p className="font-mono text-lg font-extrabold text-[#FDE68A] tabular-nums">{boneyard.length}</p>
        </div>
        <div className="rounded-2xl border border-[#D4AF37]/30 bg-[#120E09] p-3">
          <p className="text-[11px] text-[#FDE68A] inline-flex items-center gap-1">
            <Trophy className="h-3 w-3" /> {isAr ? 'انتصاراتك' : 'Wins'}
          </p>
          <p className="font-mono text-lg font-extrabold text-[#FDE68A] tabular-nums">{wins}</p>
        </div>
      </div>

      {/* Domino Felt Table */}
      <div className="rounded-3xl border border-[#D4AF37]/30 bg-gradient-to-br from-[#23102F] via-[#170A22] to-[#0D1E19] p-5 min-h-[180px] flex flex-col justify-center gap-4">
        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span>{isAr ? `طرف اليسار: ${leftEnd ?? '—'}` : `Left: ${leftEnd ?? '—'}`}</span>
          <span>{isAr ? `طرف اليمين: ${rightEnd ?? '—'}` : `Right: ${rightEnd ?? '—'}`}</span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-1.5" dir="ltr">
          {board.length === 0 ? (
            <p className="text-xs text-slate-400 py-8">
              {isAr ? 'طاولة الدومينو جاهزة — ابدأ اللعب!' : 'Place the opening tile!'}
            </p>
          ) : (
            board.map((t, i) => (
              <div
                key={`${t.id}_${i}`}
                className="inline-flex items-center rounded-lg border border-[#D4AF37]/45 bg-[#FAF4E8] px-1 py-0.5 shadow-md"
              >
                <DominoFace value={t.a} compact />
                <span className="h-5 w-px bg-slate-400/70 mx-0.5" />
                <DominoFace value={t.b} compact />
              </div>
            ))
          )}
        </div>
      </div>

      {/* Dual-end placement picker */}
      {selectedBoth && (
        <div className="rounded-2xl border border-[#D4AF37] bg-[#1C122B] p-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-bold text-[#FDE68A]">
            {isAr ? `القطعة [${selectedBoth.a}|${selectedBoth.b}] تناسب الطرفين — أين تضعها؟` : 'Fits both ends — choose side:'}
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => executePlayerMove(selectedBoth, 'left')}
              className="min-h-[38px] rounded-xl bg-[#9A6B16] px-4 text-xs font-bold text-white"
            >
              {isAr ? `يسار (${leftEnd})` : `Left (${leftEnd})`}
            </button>
            <button
              onClick={() => executePlayerMove(selectedBoth, 'right')}
              className="min-h-[38px] rounded-xl bg-[#D4AF37] px-4 text-xs font-bold text-[#060504]"
            >
              {isAr ? `يمين (${rightEnd})` : `Right (${rightEnd})`}
            </button>
          </div>
        </div>
      )}

      {/* Player Hand */}
      <div className="rounded-3xl border border-white/10 bg-[#120E09] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-white">
            {isAr ? `قطعك (${playerHand.length})` : `Your Hand (${playerHand.length})`}
          </span>
          {turn === 'player' && !winner && !playerHasMove && (
            <button
              onClick={handleDraw}
              className="min-h-[38px] rounded-xl bg-[#D4AF37] px-4 text-xs font-extrabold text-[#060504]"
            >
              {boneyard.length > 0 ? (isAr ? 'اسحب من البنك' : 'Draw Tile') : (isAr ? 'تخطي الدور' : 'Pass')}
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2 justify-center" dir="ltr">
          {playerHand.map((t) => {
            const playable = turn === 'player' && !winner && (board.length === 0 || canPlayLeft(t, board) || canPlayRight(t, board));
            return (
              <button
                key={t.id}
                onClick={() => handlePlayerTile(t)}
                disabled={!playable}
                className={`flex flex-col items-center rounded-xl border-2 px-1.5 py-2 transition ${
                  playable
                    ? 'border-[#D4AF37] bg-[#FAF4E8] hover:-translate-y-1 shadow-[0_6px_16px_rgba(212,175,55,0.28)] cursor-pointer'
                    : 'border-white/10 bg-[#1C1427] opacity-45 cursor-not-allowed'
                }`}
              >
                <DominoFace value={t.a} dark={!playable} />
                <span className={`w-7 h-px my-1 ${playable ? 'bg-slate-400' : 'bg-white/20'}`} />
                <DominoFace value={t.b} dark={!playable} />
              </button>
            );
          })}
        </div>
      </div>

      {winner && (
        <div className="rounded-2xl border border-[#D4AF37] bg-[#1B122B] p-5 text-center space-y-3">
          <p className="text-lg font-extrabold text-[#FDE68A]">{status}</p>
          <button
            onClick={startRound}
            className="min-h-[44px] rounded-xl bg-gradient-to-l from-[#9A6B16] to-[#D4AF37] px-6 text-sm font-bold text-white"
          >
            {isAr ? 'جولة جديدة' : 'Play Again'}
          </button>
        </div>
      )}
    </div>
  );
};
