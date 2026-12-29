import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Coins, Sparkles, Timer, Trophy, Users, X } from 'lucide-react';
import { formatCoins, formatCompactCoins } from '../../data/catalog';
import { sfx } from '../../lib/sound';
import {
  UnifiedGameActionBar,
  UnifiedPlayerHistoryModal,
  UnifiedRoundResultsModal,
  UnifiedTopOneModal,
  type UnifiedPlayerStats,
  type UnifiedRoundRankEntry,
  type UnifiedTopOneData,
} from './UnifiedGameModals';
import type { Language, UserProfile, WalletSummary } from '../../types';

interface FruitItemState {
  id: string;
  nameAr: string;
  nameEn: string;
  emoji: string;
  multiplier: number;
}

interface FruitRoundResult {
  roundNumber: number;
  winningFruitId: string;
  winningEmoji: string;
  winningNameAr: string;
  winningNameEn: string;
  multiplier: number;
  settledAt: string;
  winnersCount: number;
  totalPayout: string;
  topWinners: Array<{ uid: string; displayName: string; payout: string }>;
  rankings?: UnifiedRoundRankEntry[];
}

interface FruitServerState {
  roundNumber: number;
  phase: 'betting' | 'result';
  endsAt: number;
  serverNow: number;
  items: FruitItemState[];
  fruitTotals: Record<string, string>;
  playersCount: number;
  myBets: Record<string, string>;
  myTotalStake: string;
  lastResult: FruitRoundResult | null;
  myLastOutcome: {
    roundNumber: number;
    won: boolean;
    payout: string;
    stake: string;
    loss?: string;
    netProfit?: string;
    winningEmoji?: string;
    winningNameAr?: string;
    winningNameEn?: string;
    multiplier?: number;
  } | null;
  topOne?: UnifiedTopOneData;
  myStats?: UnifiedPlayerStats | null;
  history: Array<{ roundNumber: number; fruitId: string; emoji: string; nameAr: string; multiplier: number }>;
}

interface FruitGameProps {
  lang: Language;
  profile: UserProfile | null;
  wallet: WalletSummary | null;
  compactModal?: boolean;
  authedFetch?: (url: string, init?: RequestInit) => Promise<Response>;
  onWalletUpdated?: (wallet: WalletSummary) => void;
  onClose?: () => void;
  onSignIn: () => void;
}

const FRUIT_ART = '/assets/aistudio/IMG-20261225-WA9787_25532c85.jpg';

const DEFAULT_FRUITS: FruitItemState[] = [
  { id: 'apple', nameAr: 'التفاح', nameEn: 'Apple', emoji: '🍎', multiplier: 5 },
  { id: 'pear', nameAr: 'الكمثرى', nameEn: 'Pear', emoji: '🍐', multiplier: 5 },
  { id: 'watermelon', nameAr: 'البطيخ', nameEn: 'Watermelon', emoji: '🍉', multiplier: 10 },
  { id: 'lemon', nameAr: 'الليمون', nameEn: 'Lemon', emoji: '🍋', multiplier: 5 },
  { id: 'grapes', nameAr: 'العنب', nameEn: 'Grapes', emoji: '🍇', multiplier: 15 },
  { id: 'strawberry', nameAr: 'الفراولة', nameEn: 'Strawberry', emoji: '🍓', multiplier: 25 },
  { id: 'kiwi', nameAr: 'الكيوي', nameEn: 'Kiwi', emoji: '🥝', multiplier: 10 },
  { id: 'cherry', nameAr: 'الكرز', nameEn: 'Cherry', emoji: '🍒', multiplier: 45 },
];

// Clockwise ring order around the 3x3 grid (center cell is Result/Spin)
const RING_ORDER = ['apple', 'pear', 'watermelon', 'lemon', 'grapes', 'strawberry', 'kiwi', 'cherry'];

const GRID_SLOTS: Array<string | 'CENTER'> = [
  'apple', 'pear', 'watermelon',
  'cherry', 'CENTER', 'lemon',
  'kiwi', 'strawberry', 'grapes',
];

const FRUIT_CHIPS = [
  { value: 1_000, label: '1,000', short: '1K' },
  { value: 10_000, label: '10,000', short: '10K' },
  { value: 100_000, label: '100,000', short: '100K' },
  { value: 1_000_000, label: '1M', short: '1M' },
  { value: 10_000_000, label: '10M', short: '10M' },
] as const;

export const FruitGame: React.FC<FruitGameProps> = ({
  lang,
  profile,
  wallet,
  compactModal = false,
  authedFetch,
  onWalletUpdated,
  onClose,
  onSignIn,
}) => {
  const isAr = lang === 'ar';
  const [serverState, setServerState] = useState<FruitServerState | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [nowMs, setNowMs] = useState(Date.now());
  const [selectedChip, setSelectedChip] = useState<number>(1_000);
  const [optimisticDeltas, setOptimisticDeltas] = useState<Record<string, number>>({});
  const [notice, setNotice] = useState<{ type: 'ok' | 'err' | 'win'; text: string } | null>(null);
  const [highlightIdx, setHighlightIdx] = useState<number>(0);
  const [activeModal, setActiveModal] = useState<null | 'results' | 'topOne' | 'history'>(null);
  const lastCelebratedRoundRef = useRef<number>(0);
  const lastRoundRef = useRef<number>(0);
  const queuedBetsRef = useRef<Record<string, number>>({});
  const flushTimerRef = useRef<number | null>(null);
  const flushingRef = useRef<boolean>(false);
  const lastTapAtRef = useRef<Record<string, number>>({});

  const showNotice = useCallback((type: 'ok' | 'err' | 'win', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => setNotice((curr) => (curr?.text === text ? null : curr)), 3600);
  }, []);

  const fetchState = useCallback(async () => {
    try {
      const resp = authedFetch
        ? await authedFetch('/api/games/fruit/state')
        : await fetch('/api/games/fruit/state');
      if (!resp.ok) return;
      const data = (await resp.json()) as { ok?: boolean; state?: FruitServerState; wallet?: WalletSummary };
      if (data.state) {
        setServerState(data.state);
        setClockOffsetMs(data.state.serverNow - Date.now());
        if (lastRoundRef.current && data.state.roundNumber !== lastRoundRef.current) {
          queuedBetsRef.current = {};
          if (flushTimerRef.current) {
            window.clearTimeout(flushTimerRef.current);
            flushTimerRef.current = null;
          }
          setOptimisticDeltas({});
        }
        lastRoundRef.current = data.state.roundNumber;
      }
      if (data.wallet && onWalletUpdated) {
        onWalletUpdated(data.wallet);
      }
    } catch {
      // ignore transient poll failure
    }
  }, [authedFetch, onWalletUpdated]);

  useEffect(() => {
    void fetchState();
    const id = window.setInterval(() => void fetchState(), 1400);
    return () => window.clearInterval(id);
  }, [fetchState]);

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 120);
    return () => {
      window.clearInterval(t);
      if (flushTimerRef.current) window.clearTimeout(flushTimerRef.current);
    };
  }, []);

  const items = serverState?.items?.length ? serverState.items : DEFAULT_FRUITS;
  const itemsById = useMemo(() => {
    const m = new Map<string, FruitItemState>();
    for (const f of items) m.set(f.id, f);
    return m;
  }, [items]);

  const phase = serverState?.phase || 'betting';
  const roundNumber = serverState?.roundNumber || 1;
  const timeLeftMs = serverState ? Math.max(0, serverState.endsAt - (nowMs + clockOffsetMs)) : 15000;
  const timeLeftSec = Math.ceil(timeLeftMs / 1000);

  // Smooth jumping marquee highlight during result phase
  useEffect(() => {
    if (phase !== 'result' || !serverState?.lastResult) return;
    const winId = serverState.lastResult.winningFruitId;
    const targetIdx = Math.max(0, RING_ORDER.indexOf(winId));

    // Rapid spin for first 2.4s then lock onto winner
    const elapsedMs = Math.max(0, 5000 - timeLeftMs);
    if (elapsedMs < 2400) {
      const step = Math.floor(elapsedMs / 110) % RING_ORDER.length;
      setHighlightIdx(step);
    } else {
      setHighlightIdx(targetIdx);
      if (lastCelebratedRoundRef.current !== serverState.lastResult.roundNumber) {
        lastCelebratedRoundRef.current = serverState.lastResult.roundNumber;
        const myOut = serverState.myLastOutcome;
        if (myOut && myOut.roundNumber === serverState.lastResult.roundNumber) {
          setActiveModal((curr) => curr || 'results');
          const stakeBig = BigInt(myOut.stake || '0');
          const payoutBig = BigInt(myOut.payout || '0');
          const lossBig = stakeBig > payoutBig ? stakeBig - payoutBig : 0n;
          if (myOut.won) {
            sfx.bigWin();
            showNotice(
              'win',
              isAr
                ? `🎉 فوز! ${serverState.lastResult.winningEmoji} ${serverState.lastResult.winningNameAr} | الرهان: ${formatCompactCoins(stakeBig)} | الربح: ${formatCompactCoins(payoutBig)} | الخسارة: ${formatCompactCoins(lossBig)}`
                : `🎉 Won! Bet ${formatCompactCoins(stakeBig)} | Win ${formatCompactCoins(payoutBig)} | Loss ${formatCompactCoins(lossBig)}`,
            );
          } else {
            showNotice(
              'err',
              isAr
                ? `النتيجة: ${serverState.lastResult.winningEmoji} ${serverState.lastResult.winningNameAr} (×${serverState.lastResult.multiplier}) | الرهان: ${formatCompactCoins(stakeBig)} | الربح: 0 | الخسارة: ${formatCompactCoins(lossBig)}`
                : `Result: ${serverState.lastResult.winningEmoji} ×${serverState.lastResult.multiplier} | Bet ${formatCompactCoins(stakeBig)} | Win 0 | Loss ${formatCompactCoins(lossBig)}`,
            );
          }
        }
      }
    }
  }, [isAr, phase, serverState, showNotice, timeLeftMs]);

  const pendingTotal = useMemo(
    () => Object.values(optimisticDeltas).reduce((sum, v) => sum + (v > 0 ? v : 0), 0),
    [optimisticDeltas],
  );
  const confirmedTotal = Number(serverState?.myTotalStake || '0');
  const myConfirmedBets = serverState?.myBets || {};
  const displayWalletBal = useMemo(() => {
    const raw = BigInt(String(wallet?.balance || '0'));
    const sub = BigInt(Math.floor(pendingTotal));
    return (raw > sub ? raw - sub : 0n).toString();
  }, [wallet?.balance, pendingTotal]);

  const flushQueuedBets = useCallback(async () => {
    if (flushingRef.current) return;
    const batch = { ...queuedBetsRef.current };
    if (Object.keys(batch).length === 0) return;
    queuedBetsRef.current = {};
    flushingRef.current = true;
    try {
      const resp = authedFetch
        ? await authedFetch('/api/games/fruit/bet', {
            method: 'POST',
            body: JSON.stringify({ bets: batch }),
          })
        : await fetch('/api/games/fruit/bet', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ bets: batch }),
          });
      const data = (await resp.json()) as { ok?: boolean; error?: string; wallet?: WalletSummary; state?: FruitServerState };
      setOptimisticDeltas((prev) => {
        const next = { ...prev };
        for (const [k, amt] of Object.entries(batch)) {
          const rem = (next[k] || 0) - amt;
          if (rem > 0) next[k] = rem;
          else delete next[k];
        }
        return next;
      });
      if (!resp.ok) {
        showNotice('err', data.error || (isAr ? 'تعذر تسجيل الرهان.' : 'Failed to place bet.'));
        return;
      }
      if (data.wallet && onWalletUpdated) onWalletUpdated(data.wallet);
      if (data.state) {
        setServerState(data.state);
        setClockOffsetMs(data.state.serverNow - Date.now());
      }
    } catch {
      setOptimisticDeltas((prev) => {
        const next = { ...prev };
        for (const [k, amt] of Object.entries(batch)) {
          const rem = (next[k] || 0) - amt;
          if (rem > 0) next[k] = rem;
          else delete next[k];
        }
        return next;
      });
      showNotice('err', isAr ? 'حدث خطأ في الاتصال. حاول مرة أخرى.' : 'Network error.');
    } finally {
      flushingRef.current = false;
      if (Object.keys(queuedBetsRef.current).length > 0) void flushQueuedBets();
    }
  }, [authedFetch, isAr, onWalletUpdated, showNotice]);

  const handleTapFruit = (fruitId: string) => {
    if (phase !== 'betting' || timeLeftMs <= 0) {
      showNotice('err', isAr ? 'انتظر بداية الجولة القادمة للمراهنة.' : 'Wait for the next round.');
      return;
    }
    if (!profile) {
      onSignIn();
      return;
    }
    const nowTap = Date.now();
    if (nowTap - (lastTapAtRef.current[fruitId] || 0) < 120) return;
    lastTapAtRef.current[fruitId] = nowTap;

    if (BigInt(displayWalletBal) < BigInt(selectedChip)) {
      showNotice('err', isAr ? 'رصيدك من الكونز غير كافٍ لهذا الرهان.' : 'Insufficient coins balance.');
      return;
    }

    sfx.bet();
    setOptimisticDeltas((prev) => ({
      ...prev,
      [fruitId]: (prev[fruitId] || 0) + selectedChip,
    }));
    queuedBetsRef.current[fruitId] = (queuedBetsRef.current[fruitId] || 0) + selectedChip;
    if (flushTimerRef.current) window.clearTimeout(flushTimerRef.current);
    flushTimerRef.current = window.setTimeout(() => {
      flushTimerRef.current = null;
      void flushQueuedBets();
    }, 100);
  };

  const isSpinningReveal = phase === 'result' && Math.max(0, 5000 - timeLeftMs) < 2400;
  const activeWinnerId = phase === 'result' && !isSpinningReveal ? serverState?.lastResult?.winningFruitId : null;
  const highlightedFruitId = phase === 'result' ? RING_ORDER[highlightIdx] : null;

  const outcomeSummary = useMemo(() => {
    const out = serverState?.myLastOutcome;
    if (!out) return null;
    const stakeBig = BigInt(out.stake || '0');
    const payoutBig = BigInt(out.payout || '0');
    const lossBig = out.loss !== undefined ? BigInt(out.loss) : stakeBig > payoutBig ? stakeBig - payoutBig : 0n;
    const netBig = out.netProfit !== undefined ? BigInt(out.netProfit) : payoutBig > stakeBig ? payoutBig - stakeBig : 0n;
    const isCurrentReveal = phase === 'result' && !isSpinningReveal && serverState?.lastResult?.roundNumber === out.roundNumber;
    return {
      roundNumber: out.roundNumber,
      won: out.won,
      stake: stakeBig.toString(),
      payout: payoutBig.toString(),
      loss: lossBig.toString(),
      netProfit: netBig.toString(),
      winningEmoji: out.winningEmoji || (serverState?.lastResult?.roundNumber === out.roundNumber ? serverState.lastResult.winningEmoji : '🍓'),
      winningNameAr: out.winningNameAr || (serverState?.lastResult?.roundNumber === out.roundNumber ? serverState.lastResult.winningNameAr : ''),
      winningNameEn: out.winningNameEn || (serverState?.lastResult?.roundNumber === out.roundNumber ? serverState.lastResult.winningNameEn : ''),
      multiplier: out.multiplier || (serverState?.lastResult?.roundNumber === out.roundNumber ? serverState.lastResult.multiplier : 0),
      isCurrentReveal,
    };
  }, [isSpinningReveal, phase, serverState]);

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className={`relative mx-auto w-full ${compactModal ? 'max-w-[410px]' : 'max-w-[430px]'} rounded-[30px] border-[3px] border-[#F5C542] bg-gradient-to-b from-[#2E0A52] via-[#1E0639] to-[#120325] shadow-[0_18px_50px_rgba(59,7,100,0.6),0_0_26px_rgba(245,197,66,0.35)] overflow-hidden text-white`}
    >
      {/* Decorative Golden Marquee Lights Top Strip */}
      <div className="pointer-events-none flex items-center justify-around px-3 py-1 bg-gradient-to-r from-[#B7791F] via-[#FDE047] to-[#B7791F]">
        {Array.from({ length: 12 }).map((_, i) => (
          <span
            key={i}
            className="h-2 w-2 rounded-full bg-white shadow-[0_0_8px_#FFF] animate-pulse"
            style={{ animationDelay: `${i * 90}ms` }}
          />
        ))}
      </div>

      {/* Arched Purple & Gold Header: Fruit Name, Close, Emblem */}
      <div className="relative px-4 pt-3 pb-2.5 bg-[radial-gradient(ellipse_at_top,rgba(192,132,252,0.45),transparent_70%)] border-b border-[#F5C542]/45">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="absolute top-3 end-3 h-8 w-8 rounded-full border border-[#FFE28A]/65 bg-black/35 text-[#FFE28A] hover:bg-black/60 flex items-center justify-center transition"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        <div className="flex items-center justify-center gap-3">
          <img
            src={FRUIT_ART}
            alt="Fruit"
            className="h-12 w-12 rounded-2xl object-cover border-2 border-[#FFE28A] shadow-[0_0_16px_rgba(245,197,66,0.55)] bg-black shrink-0"
          />
          <div className="text-center">
            <h1 className="text-[28px] font-black leading-none tracking-wide bg-gradient-to-b from-[#FFF3B8] via-[#F5C542] to-[#C8860A] bg-clip-text text-transparent drop-shadow-[0_2px_8px_rgba(147,51,234,0.9)]">
              Fruit
            </h1>
            <p className="mt-0.5 text-[10.5px] font-bold text-[#E9D5FF]">
              {isAr ? 'لعبة الفواكه الملكية · 9 خانات' : 'Royal Fruit Arcade · 9 Cells'}
            </p>
          </div>
        </div>

        {/* Top Stats Bar: Coins Balance | Round # | Countdown Timer */}
        <div className="mt-3 grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-[#F5C542]/55 bg-[#120325]/85 px-2 py-1.5 text-center">
            <div className="flex items-center justify-center gap-1 text-[9px] font-bold text-[#E9D5FF]">
              <Coins className="h-3 w-3 text-[#FFE28A]" />
              <span>{isAr ? 'رصيدك' : 'Coins'}</span>
            </div>
            <div className="font-mono text-[11px] font-black text-[#FFE28A] truncate">
              {wallet ? formatCompactCoins(displayWalletBal) : '0'}
            </div>
          </div>

          <div className="rounded-xl border border-[#C084FC]/50 bg-[#120325]/85 px-2 py-1.5 text-center">
            <div className="flex items-center justify-center gap-1 text-[9px] font-bold text-[#E9D5FF]">
              <Trophy className="h-3 w-3 text-[#D8B4FE]" />
              <span>{isAr ? 'الجولة' : 'Round'}</span>
            </div>
            <div className="font-mono text-[11px] font-black text-white">
              #{roundNumber}
            </div>
          </div>

          <div
            className={`rounded-xl border px-2 py-1.5 text-center transition ${
              phase === 'result'
                ? 'border-emerald-300 bg-emerald-950/75'
                : timeLeftSec <= 4
                  ? 'border-rose-400 bg-rose-950/80'
                  : 'border-[#F5C542]/55 bg-[#120325]/85'
            }`}
          >
            <div className="flex items-center justify-center gap-1 text-[9px] font-bold text-[#E9D5FF]">
              <Timer className="h-3 w-3 text-[#FFE28A]" />
              <span>{phase === 'result' ? (isAr ? 'النتيجة' : 'Result') : isAr ? 'العد التنازلي' : 'Timer'}</span>
            </div>
            <div className={`font-mono text-[12px] font-black ${timeLeftSec <= 4 && phase === 'betting' ? 'text-rose-300 animate-pulse' : 'text-[#FFE28A]'}`}>
              {phase === 'result' ? (isSpinningReveal ? '🎰' : `${timeLeftSec}s`) : `${timeLeftSec}s`}
            </div>
          </div>
        </div>
      </div>

      {/* Live Notice Banner */}
      {notice && (
        <div
          className={`mx-3 mt-2 rounded-xl border px-3 py-1.5 text-center text-[11px] font-black shadow-md ${
            notice.type === 'win'
              ? 'border-[#FFE28A] bg-gradient-to-l from-amber-600/90 to-purple-700/90 text-[#FFFBEB]'
              : notice.type === 'err'
                ? 'border-rose-400/80 bg-rose-950/90 text-rose-100'
                : 'border-emerald-400/70 bg-emerald-950/85 text-emerald-100'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* 9-Cell Fruit Grid (8 Fruits + Center Result Tile) */}
      <div className="p-3">
        <div className="grid grid-cols-3 gap-2.5">
          {GRID_SLOTS.map((slot) => {
            if (slot === 'CENTER') {
              const lastWin = serverState?.lastResult;
              return (
                <div
                  key="CENTER"
                  className="relative min-h-[96px] rounded-[20px] border-2 border-[#FFE28A] bg-gradient-to-b from-[#6B21A8] via-[#4C1D95] to-[#2E0A52] shadow-[inset_0_0_20px_rgba(245,197,66,0.45),0_0_18px_rgba(168,85,247,0.6)] flex flex-col items-center justify-center p-1.5 text-center"
                >
                  {phase === 'result' && lastWin && !isSpinningReveal ? (
                    <>
                      <span className="text-[9px] font-black text-[#FFE28A]">
                        {isAr ? 'الفائز!' : 'WINNER!'}
                      </span>
                      <span className="text-[36px] leading-none drop-shadow-[0_4px_10px_rgba(245,197,66,0.85)] animate-bounce">
                        {lastWin.winningEmoji}
                      </span>
                      <span className="text-[10px] font-black text-white leading-tight truncate max-w-full">
                        {isAr ? lastWin.winningNameAr : lastWin.winningNameEn} ×{lastWin.multiplier}
                      </span>
                    </>
                  ) : isSpinningReveal ? (
                    <>
                      <Sparkles className="h-5 w-5 text-[#FFE28A] animate-spin" />
                      <span className="mt-1 text-[10px] font-black text-[#FFE28A]">
                        {isAr ? 'جاري السحب...' : 'Spinning...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-[10px] font-black text-[#F3E8FF]">
                        {isAr ? 'اختر الفاكهة' : 'Pick Fruit'}
                      </span>
                      <span className="font-mono text-[26px] font-black leading-none text-[#FFE28A] my-0.5 tabular-nums">
                        {timeLeftSec}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[9px] font-bold text-[#D8B4FE]">
                        <Users className="h-2.5 w-2.5" />
                        {serverState?.playersCount || 0} {isAr ? 'لاعب' : 'players'}
                      </span>
                    </>
                  )}
                </div>
              );
            }

            const f = itemsById.get(slot) || DEFAULT_FRUITS[0];
            const pendingAmt = optimisticDeltas[f.id] || 0;
            const confirmedAmt = Number(myConfirmedBets[f.id] || '0');
            const totalMyAmt = confirmedAmt + pendingAmt;
            const poolAmt = Number(serverState?.fruitTotals?.[f.id] || '0') + pendingAmt;
            const isHighlighted = highlightedFruitId === f.id;
            const isWinner = activeWinnerId === f.id;
            const hasSelection = totalMyAmt > 0;

            return (
              <button
                key={f.id}
                type="button"
                onClick={() => handleTapFruit(f.id)}
                className={`relative min-h-[96px] rounded-[20px] p-1.5 flex flex-col items-center justify-between transition-all duration-150 active:scale-95 overflow-hidden ${
                  isWinner
                    ? 'border-[3px] border-[#FDE047] bg-gradient-to-b from-[#9333EA] via-[#D97706] to-[#78350F] shadow-[0_0_24px_rgba(253,224,71,0.95)] scale-[1.03]'
                    : isHighlighted
                      ? 'border-[3px] border-[#FFE28A] bg-gradient-to-b from-[#A855F7] to-[#6B21A8] shadow-[0_0_20px_rgba(255,226,138,0.85)] scale-[1.02]'
                      : hasSelection
                        ? 'border-2 border-[#34D399] bg-gradient-to-b from-[#581C87] via-[#3B0764] to-[#240440] shadow-[0_0_16px_rgba(52,211,153,0.4)]'
                        : 'border-2 border-[#F5C542]/55 bg-gradient-to-b from-[#4A1775] via-[#2F0D4D] to-[#1D0731] hover:border-[#FFE28A]'
                }`}
              >
                {/* Top Multiplier Badge */}
                <div className="w-full flex items-center justify-between gap-1 px-0.5">
                  <span className="rounded-full bg-gradient-to-b from-[#FFE68C] to-[#C8860A] px-1.5 py-0.5 text-[9px] font-black text-[#3B0764] leading-none shadow">
                    ×{f.multiplier}
                  </span>
                  {poolAmt > 0 && (
                    <span className="font-mono text-[8.5px] font-bold text-[#F3E8FF]/85 truncate">
                      {formatCompactCoins(poolAmt)}
                    </span>
                  )}
                </div>

                {/* High-Clarity Fruit Emoji */}
                <span className="text-[36px] leading-none drop-shadow-[0_4px_8px_rgba(0,0,0,0.45)] my-0.5">
                  {f.emoji}
                </span>

                {/* Name + Selection Amount */}
                <div className="w-full text-center space-y-0.5">
                  <div className="text-[11px] font-black text-[#FFF7E2] leading-none truncate">
                    {isAr ? f.nameAr : f.nameEn}
                  </div>
                  {totalMyAmt > 0 && (
                    <div className="flex items-center justify-center gap-0.5">
                      <span className="rounded bg-emerald-500/90 px-1.5 py-0 text-[8.5px] font-mono font-black text-white leading-tight">
                        ✓{formatCompactCoins(totalMyAmt)}
                      </span>
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Bet Amount Chips (EXACT 5: 1K, 10K, 100K, 1M, 10M) — Auto-Bet Immediately on Tap */}
        <div className="mt-3 space-y-2">
          <div className="flex items-center justify-between px-0.5 text-[10px] font-bold text-[#E9D5FF]">
            <span>{isAr ? 'اختر المبلغ واضغط على الفاكهة للرهان التلقائي:' : 'Pick chip & tap fruit to bet instantly:'}</span>
            {confirmedTotal + pendingTotal > 0 && (
              <span className="font-mono font-black text-[#FFE28A]">
                {isAr ? `رهانك: ${formatCoins(confirmedTotal + pendingTotal)}` : `Bet: ${formatCoins(confirmedTotal + pendingTotal)}`}
              </span>
            )}
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {FRUIT_CHIPS.map((chip) => {
              const active = selectedChip === chip.value;
              return (
                <button
                  key={chip.value}
                  type="button"
                  onClick={() => {
                    sfx.tap();
                    setSelectedChip(chip.value);
                  }}
                  className={`min-h-[40px] rounded-xl border font-mono text-[10.5px] font-black transition active:scale-95 ${
                    active
                      ? 'border-[#FFF3B8] bg-gradient-to-b from-[#FFE68C] via-[#F5C542] to-[#B7791F] text-[#3B0764] shadow-[0_4px_14px_rgba(245,197,66,0.55)] -translate-y-0.5'
                      : 'border-[#C084FC]/45 bg-[#2A0B49] text-[#F3E8FF] hover:border-[#F5C542]'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          {!profile && (
            <button
              type="button"
              onClick={onSignIn}
              className="w-full min-h-[42px] rounded-2xl border-2 border-[#FFE28A]/80 bg-gradient-to-b from-[#FFE68C] via-[#F5C542] to-[#B7791F] px-4 text-xs font-black text-[#3B0764] shadow-md hover:brightness-105 active:scale-[0.98] transition"
            >
              {isAr ? 'سجّل الدخول للمشاركة التلقائية' : 'Sign In to Play'}
            </button>
          )}
        </div>

        {/* Unified Action Bar: Results (1st/2nd/3rd) / Top One / My History */}
        <div className="mt-3">
          <UnifiedGameActionBar
            isAr={isAr}
            hasLastResult={Boolean(serverState?.lastResult)}
            onOpenResults={() => {
              sfx.tap();
              setActiveModal('results');
            }}
            onOpenTopOne={() => {
              sfx.tap();
              setActiveModal('topOne');
            }}
            onOpenHistory={() => {
              sfx.tap();
              setActiveModal('history');
            }}
          />
        </div>

        {/* Round Result Summary Card: Exact Bet / Profit / Loss Breakdown */}
        {outcomeSummary && (
          <div
            className={`mt-3 rounded-2xl border-2 p-2.5 shadow-lg transition-all ${
              outcomeSummary.isCurrentReveal
                ? outcomeSummary.won
                  ? 'border-[#FFE28A] bg-gradient-to-l from-[#14532D]/95 via-[#3B0764]/95 to-[#78350F]/95 shadow-[0_0_20px_rgba(253,224,71,0.45)]'
                  : 'border-rose-400/90 bg-gradient-to-l from-[#4C0519]/95 via-[#2E0A52]/95 to-[#1E0639]/95 shadow-[0_0_16px_rgba(251,113,133,0.3)]'
                : 'border-[#F5C542]/45 bg-[#120325]/90'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-base leading-none">{outcomeSummary.winningEmoji}</span>
                <span className="text-[11px] font-black text-[#FFE28A] truncate">
                  {outcomeSummary.isCurrentReveal
                    ? outcomeSummary.won
                      ? (isAr ? `نتيجة الجولة #${outcomeSummary.roundNumber} · مبروك الفوز!` : `Round #${outcomeSummary.roundNumber} · WON!`)
                      : (isAr ? `نتيجة الجولة #${outcomeSummary.roundNumber} · خسارة` : `Round #${outcomeSummary.roundNumber} · LOST`)
                    : (isAr ? `آخر نتيجة لك (#${outcomeSummary.roundNumber})` : `Your Last Round (#${outcomeSummary.roundNumber})`)}
                </span>
              </div>
              {outcomeSummary.multiplier ? (
                <span className="shrink-0 rounded-full bg-[#FFE28A] px-2 py-0.5 text-[9.5px] font-black text-[#3B0764]">
                  {isAr ? outcomeSummary.winningNameAr : outcomeSummary.winningNameEn} ×{outcomeSummary.multiplier}
                </span>
              ) : null}
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-center">
              <div className="rounded-xl border border-amber-300/40 bg-black/35 px-1.5 py-1.5">
                <div className="text-[9.5px] font-bold text-[#FDE68A]">
                  {isAr ? 'المراهنة' : 'Bet'}
                </div>
                <div className="font-mono text-[11px] font-black text-white tabular-nums truncate">
                  {formatCoins(outcomeSummary.stake)}
                </div>
              </div>

              <div className="rounded-xl border border-emerald-400/50 bg-emerald-950/55 px-1.5 py-1.5">
                <div className="text-[9.5px] font-bold text-emerald-300">
                  {isAr ? 'الربح' : 'Profit'}
                </div>
                <div className="font-mono text-[11px] font-black text-emerald-200 tabular-nums truncate">
                  {BigInt(outcomeSummary.payout) > 0n ? `+${formatCoins(outcomeSummary.payout)}` : '0'}
                </div>
                {BigInt(outcomeSummary.netProfit) > 0n && outcomeSummary.netProfit !== outcomeSummary.payout && (
                  <div className="font-mono text-[8.5px] font-bold text-emerald-300/85 truncate">
                    {isAr ? `صافي: +${formatCompactCoins(outcomeSummary.netProfit)}` : `Net: +${formatCompactCoins(outcomeSummary.netProfit)}`}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-rose-400/50 bg-rose-950/55 px-1.5 py-1.5">
                <div className="text-[9.5px] font-bold text-rose-300">
                  {isAr ? 'الخسارة' : 'Loss'}
                </div>
                <div className="font-mono text-[11px] font-black text-rose-200 tabular-nums truncate">
                  {BigInt(outcomeSummary.loss) > 0n ? `-${formatCoins(outcomeSummary.loss)}` : '0'}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Recent Results History Strip */}
        <div className="mt-3 rounded-2xl border border-[#F5C542]/35 bg-[#120325]/85 px-2.5 py-2 flex items-center gap-2 overflow-hidden">
          <span className="shrink-0 text-[10px] font-black text-[#FFE28A]">
            {isAr ? 'آخر النتائج:' : 'History:'}
          </span>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar flex-1">
            {(serverState?.history || []).length === 0 ? (
              <span className="text-[10px] text-[#D8B4FE]/75">
                {isAr ? 'في انتظار نتيجة أول جولة...' : 'Waiting for first round...'}
              </span>
            ) : (
              (serverState?.history || []).map((h) => (
                <span
                  key={h.roundNumber}
                  title={`#${h.roundNumber} ${h.nameAr} ×${h.multiplier}`}
                  className="shrink-0 inline-flex items-center gap-0.5 rounded-full border border-[#F5C542]/45 bg-[#2E0A52] px-1.5 py-0.5 text-sm leading-none"
                >
                  {h.emoji}
                </span>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Decorative Golden Marquee Lights Bottom Strip */}
      <div className="pointer-events-none flex items-center justify-around px-3 py-1 bg-gradient-to-r from-[#B7791F] via-[#FDE047] to-[#B7791F]">
        {Array.from({ length: 12 }).map((_, i) => (
          <span
            key={i}
            className="h-2 w-2 rounded-full bg-white shadow-[0_0_8px_#FFF] animate-pulse"
            style={{ animationDelay: `${(11 - i) * 90}ms` }}
          />
        ))}
      </div>

      {activeModal === 'results' && serverState?.lastResult && (
        <UnifiedRoundResultsModal
          isAr={isAr}
          gameTitle="Fruit"
          roundNumber={serverState.lastResult.roundNumber}
          winningLabel={`${serverState.lastResult.winningEmoji} ${isAr ? serverState.lastResult.winningNameAr : serverState.lastResult.winningNameEn}`}
          multiplier={serverState.lastResult.multiplier}
          rankings={serverState.lastResult.rankings || []}
          myUid={profile?.uid}
          onClose={() => setActiveModal(null)}
        />
      )}
      {activeModal === 'topOne' && (
        <UnifiedTopOneModal
          isAr={isAr}
          gameTitle="Fruit"
          topOne={serverState?.topOne || null}
          onClose={() => setActiveModal(null)}
        />
      )}
      {activeModal === 'history' && (
        <UnifiedPlayerHistoryModal
          isAr={isAr}
          gameTitle="Fruit"
          stats={serverState?.myStats || null}
          onClose={() => setActiveModal(null)}
        />
      )}
    </div>
  );
};
