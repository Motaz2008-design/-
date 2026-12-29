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

interface CarItemState {
  id: string;
  nameAr: string;
  nameEn: string;
  shortLabel: string;
  multiplier: number;
}

interface CarRoundResult {
  roundNumber: number;
  winningCarId: string;
  winningNameAr: string;
  winningNameEn: string;
  shortLabel: string;
  multiplier: number;
  settledAt: string;
  winnersCount: number;
  totalPayout: string;
  topWinners: Array<{ uid: string; displayName: string; payout: string }>;
  rankings?: UnifiedRoundRankEntry[];
}

interface CarsServerState {
  roundNumber: number;
  phase: 'betting' | 'result';
  endsAt: number;
  serverNow: number;
  items: CarItemState[];
  carTotals: Record<string, string>;
  playersCount: number;
  myBets: Record<string, string>;
  myTotalStake: string;
  lastResult: CarRoundResult | null;
  myLastOutcome: {
    roundNumber: number;
    won: boolean;
    payout: string;
    stake: string;
    loss: string;
    netProfit: string;
    winningCarId: string;
    winningNameAr: string;
    winningNameEn: string;
    multiplier: number;
  } | null;
  topOne?: UnifiedTopOneData;
  myStats?: UnifiedPlayerStats | null;
  history: Array<{
    roundNumber: number;
    carId: string;
    nameAr: string;
    nameEn: string;
    shortLabel: string;
    multiplier: number;
  }>;
}

interface CarsGameProps {
  lang: Language;
  profile: UserProfile | null;
  wallet: WalletSummary | null;
  compactModal?: boolean;
  authedFetch?: (url: string, init?: RequestInit) => Promise<Response>;
  onWalletUpdated?: (wallet: WalletSummary) => void;
  onClose?: () => void;
  onSignIn: () => void;
}

const SUPERCAR_ART = '/assets/aistudio/IMG-20261225-WA0292_5bd574a9.jpg';

const DEFAULT_CARS: CarItemState[] = [
  { id: 'mercedes', nameAr: 'مرسيدس', nameEn: 'Mercedes-Benz', shortLabel: 'MB', multiplier: 2 },
  { id: 'bmw', nameAr: 'بي إم دبليو', nameEn: 'BMW', shortLabel: 'BMW', multiplier: 5 },
  { id: 'bugatti', nameAr: 'بوغاتي', nameEn: 'Bugatti', shortLabel: 'EB', multiplier: 8 },
  { id: 'lamborghini', nameAr: 'لامبورغيني', nameEn: 'Lamborghini', shortLabel: 'LMB', multiplier: 18 },
  { id: 'ferrari', nameAr: 'فيراري', nameEn: 'Ferrari', shortLabel: 'FER', multiplier: 66 },
  { id: 'porsche', nameAr: 'بورش', nameEn: 'Porsche', shortLabel: 'POR', multiplier: 50 },
  { id: 'rolls-royce', nameAr: 'رولز رويس', nameEn: 'Rolls-Royce', shortLabel: 'RR', multiplier: 100 },
  { id: 'bentley', nameAr: 'بنتلي', nameEn: 'Bentley', shortLabel: 'B', multiplier: 88 },
  { id: 'land-rover', nameAr: 'لاند روفر', nameEn: 'Land Rover', shortLabel: 'LR', multiplier: 30 },
  { id: 'maybach', nameAr: 'مايباخ', nameEn: 'Maybach', shortLabel: 'MM', multiplier: 20 },
];

const CAR_CHIPS = [
  { value: 1_000, label: '1,000' },
  { value: 10_000, label: '10,000' },
  { value: 100_000, label: '100,000' },
  { value: 1_000_000, label: '1M' },
  { value: 10_000_000, label: '10M' },
] as const;

const CarBrandBadge: React.FC<{ id: string; size?: 'sm' | 'md' | 'lg' }> = ({ id, size = 'md' }) => {
  const cls = size === 'lg' ? 'h-12 w-12' : size === 'sm' ? 'h-6 w-6' : 'h-8 w-8';

  switch (id) {
    case 'mercedes':
      return (
        <svg viewBox="0 0 48 48" className={cls} aria-label="Mercedes-Benz">
          <defs>
            <linearGradient id="mbG" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="50%" stopColor="#CBD5E1" />
              <stop offset="100%" stopColor="#64748B" />
            </linearGradient>
          </defs>
          <circle cx="24" cy="24" r="21" fill="#0F172A" stroke="url(#mbG)" strokeWidth="3" />
          <path d="M24 5 L26.6 22.2 L40.6 33.4 L24 26 L7.4 33.4 L21.4 22.2 Z" fill="url(#mbG)" />
        </svg>
      );
    case 'bmw':
      return (
        <svg viewBox="0 0 48 48" className={cls} aria-label="BMW">
          <circle cx="24" cy="24" r="21" fill="#111827" stroke="#E2E8F0" strokeWidth="2.5" />
          <circle cx="24" cy="24" r="14" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1" />
          <path d="M24 10 A14 14 0 0 0 10 24 L24 24 Z" fill="#0284C7" />
          <path d="M24 38 A14 14 0 0 0 38 24 L24 24 Z" fill="#0284C7" />
          <text x="24" y="8.2" textAnchor="middle" fontSize="5" fontWeight="900" fill="#FFFFFF" fontFamily="sans-serif">
            BMW
          </text>
        </svg>
      );
    case 'bugatti':
      return (
        <svg viewBox="0 0 48 48" className={cls} aria-label="Bugatti">
          <ellipse cx="24" cy="24" rx="22" ry="13.5" fill="#DC2626" stroke="#F8FAFC" strokeWidth="2.5" />
          <ellipse cx="24" cy="24" rx="18.5" ry="10.2" fill="none" stroke="#FDE68A" strokeWidth="0.9" strokeDasharray="2 1.8" />
          <text x="24" y="21.5" textAnchor="middle" fontSize="6" fontWeight="900" fill="#FFFFFF" fontFamily="serif">
            EB
          </text>
          <text x="24" y="29.5" textAnchor="middle" fontSize="5.4" fontWeight="900" fill="#FFFFFF" letterSpacing="0.8" fontFamily="sans-serif">
            BUGATTI
          </text>
        </svg>
      );
    case 'lamborghini':
      return (
        <svg viewBox="0 0 48 48" className={cls} aria-label="Lamborghini">
          <path d="M8 9 L40 9 L38 28 Q35 38 24 44 Q13 38 10 28 Z" fill="#0B0B0F" stroke="#F5C542" strokeWidth="2.5" />
          <text x="24" y="16" textAnchor="middle" fontSize="4.1" fontWeight="800" fill="#FDE047" fontFamily="sans-serif">
            LAMBO
          </text>
          <path d="M16 28 Q20 20 26 22 Q30 18 33 21 Q29 25 32 31 Q26 30 23 35 Q20 30 16 28 Z" fill="#F5C542" />
        </svg>
      );
    case 'ferrari':
      return (
        <svg viewBox="0 0 48 48" className={cls} aria-label="Ferrari">
          <path d="M10 6 L38 6 L37 26 Q34 38 24 44 Q14 38 11 26 Z" fill="#FACC15" stroke="#111827" strokeWidth="2.2" />
          <rect x="10" y="6" width="9.3" height="3.2" fill="#16A34A" />
          <rect x="19.3" y="6" width="9.4" height="3.2" fill="#FFFFFF" />
          <rect x="28.7" y="6" width="9.3" height="3.2" fill="#DC2626" />
          <path d="M27 17 C29 14, 31 18, 28 21 L30 29 L26 28 L25 34 L22 33 L23 26 L18 28 L17 24 L21 21 C18 19, 19 15, 22 16 C23 13, 26 14, 27 17 Z" fill="#09090B" />
          <text x="24" y="39" textAnchor="middle" fontSize="5" fontWeight="900" fill="#111827" fontFamily="sans-serif">
            S·F
          </text>
        </svg>
      );
    case 'porsche':
      return (
        <svg viewBox="0 0 48 48" className={cls} aria-label="Porsche">
          <path d="M9 8 L39 8 L37 28 Q34 39 24 44 Q14 39 11 28 Z" fill="#F5C542" stroke="#78350F" strokeWidth="2" />
          <rect x="11" y="13" width="13" height="10" fill="#F5C542" />
          <rect x="24" y="13" width="13" height="10" fill="#991B1B" />
          <rect x="11" y="23" width="13" height="12" fill="#111827" />
          <rect x="24" y="23" width="13" height="12" fill="#F5C542" />
          <rect x="19" y="18" width="10" height="12" rx="2" fill="#FDE047" stroke="#111827" strokeWidth="1" />
          <text x="24" y="11.7" textAnchor="middle" fontSize="3.8" fontWeight="900" fill="#111827" fontFamily="sans-serif">
            PORSCHE
          </text>
          <path d="M21 24 L24 20 L27 24 L24 28 Z" fill="#111827" />
        </svg>
      );
    case 'rolls-royce':
      return (
        <svg viewBox="0 0 48 48" className={cls} aria-label="Rolls-Royce">
          <rect x="11" y="5" width="26" height="38" rx="4" fill="#F8FAFC" stroke="#1E293B" strokeWidth="2.5" />
          <rect x="14" y="11" width="20" height="26" rx="1.5" fill="none" stroke="#334155" strokeWidth="1.2" />
          <text x="22" y="29" textAnchor="middle" fontSize="14" fontWeight="900" fill="#0F172A" fontFamily="serif">
            R
          </text>
          <text x="27" y="33" textAnchor="middle" fontSize="14" fontWeight="900" fill="#334155" fontFamily="serif">
            R
          </text>
        </svg>
      );
    case 'bentley':
      return (
        <svg viewBox="0 0 48 48" className={cls} aria-label="Bentley">
          <path d="M2 18 L18 20 L18 28 L4 24 Z" fill="#E2E8F0" stroke="#475569" strokeWidth="1" />
          <path d="M46 18 L30 20 L30 28 L44 24 Z" fill="#E2E8F0" stroke="#475569" strokeWidth="1" />
          <path d="M6 21 L18 22 M7 24 L18 24.5 M42 21 L30 22 M41 24 L30 24.5" stroke="#334155" strokeWidth="0.9" />
          <ellipse cx="24" cy="24" rx="8.5" ry="10.5" fill="#0F172A" stroke="#F8FAFC" strokeWidth="2.2" />
          <text x="24" y="29" textAnchor="middle" fontSize="13.5" fontWeight="900" fill="#FFFFFF" fontFamily="serif">
            B
          </text>
        </svg>
      );
    case 'land-rover':
      return (
        <svg viewBox="0 0 48 48" className={cls} aria-label="Land Rover">
          <ellipse cx="24" cy="24" rx="22" ry="13.5" fill="#065F46" stroke="#E2E8F0" strokeWidth="2.6" />
          <ellipse cx="24" cy="24" rx="18.8" ry="10.5" fill="none" stroke="#86EFAC" strokeWidth="0.8" />
          <text x="24" y="22" textAnchor="middle" fontSize="5.8" fontWeight="900" fill="#FFFFFF" letterSpacing="0.5" fontFamily="sans-serif">
            LAND
          </text>
          <text x="24" y="29.5" textAnchor="middle" fontSize="5.6" fontWeight="900" fill="#FDE68A" letterSpacing="0.5" fontFamily="sans-serif">
            ROVER
          </text>
        </svg>
      );
    case 'maybach':
    default:
      return (
        <svg viewBox="0 0 48 48" className={cls} aria-label="Maybach">
          <path d="M24 6 Q36 10 41 22 Q37 36 24 42 Q11 36 7 22 Q12 10 24 6 Z" fill="#0B0B10" stroke="#F5C542" strokeWidth="2.6" />
          <path d="M13 31 L18 16 L24 27 L30 16 L35 31" fill="none" stroke="#FFF3B8" strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M17 31 L24 15 L31 31" fill="none" stroke="#F5C542" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
  }
};

export const CarsGame: React.FC<CarsGameProps> = ({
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
  const [serverState, setServerState] = useState<CarsServerState | null>(null);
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
    window.setTimeout(() => setNotice((curr) => (curr?.text === text ? null : curr)), 3800);
  }, []);

  const fetchState = useCallback(async () => {
    try {
      const resp = authedFetch
        ? await authedFetch('/api/games/cars/state')
        : await fetch('/api/games/cars/state');
      if (!resp.ok) return;
      const data = (await resp.json()) as { ok?: boolean; state?: CarsServerState; wallet?: WalletSummary };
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
      // ignore transient network error
    }
  }, [authedFetch, onWalletUpdated]);

  useEffect(() => {
    void fetchState();
    const id = window.setInterval(() => void fetchState(), 1400);
    return () => window.clearInterval(id);
  }, [fetchState]);

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 100);
    return () => {
      window.clearInterval(t);
      if (flushTimerRef.current) window.clearTimeout(flushTimerRef.current);
    };
  }, []);

  const items = serverState?.items?.length ? serverState.items : DEFAULT_CARS;
  const phase = serverState?.phase || 'betting';
  const roundNumber = serverState?.roundNumber || 1;
  const timeLeftMs = serverState ? Math.max(0, serverState.endsAt - (nowMs + clockOffsetMs)) : 15000;
  const timeLeftSec = Math.ceil(timeLeftMs / 1000);

  // Smooth circular spin around the 10 car slots during result phase
  useEffect(() => {
    if (phase !== 'result' || !serverState?.lastResult) return;
    const winId = serverState.lastResult.winningCarId;
    const targetIdx = Math.max(0, items.findIndex((c) => c.id === winId));
    const elapsedMs = Math.max(0, 5000 - timeLeftMs);

    if (elapsedMs < 2500) {
      const step = Math.floor(elapsedMs / 95) % items.length;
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
                ? `🏁 فوز! ${serverState.lastResult.winningNameAr} (X${serverState.lastResult.multiplier}) | الرهان: ${formatCompactCoins(stakeBig)} | الربح: ${formatCompactCoins(payoutBig)} | الخسارة: ${formatCompactCoins(lossBig)}`
                : `🏁 WON! ${serverState.lastResult.winningNameEn} (X${serverState.lastResult.multiplier}) | Bet ${formatCompactCoins(stakeBig)} | Win ${formatCompactCoins(payoutBig)} | Loss ${formatCompactCoins(lossBig)}`,
            );
          } else {
            showNotice(
              'err',
              isAr
                ? `النتيجة: ${serverState.lastResult.winningNameAr} (X${serverState.lastResult.multiplier}) | الرهان: ${formatCompactCoins(stakeBig)} | الربح: 0 | الخسارة: ${formatCompactCoins(lossBig)}`
                : `Result: ${serverState.lastResult.winningNameEn} (X${serverState.lastResult.multiplier}) | Bet ${formatCompactCoins(stakeBig)} | Win 0 | Loss ${formatCompactCoins(lossBig)}`,
            );
          }
        }
      }
    }
  }, [isAr, items, phase, serverState, showNotice, timeLeftMs]);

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
        ? await authedFetch('/api/games/cars/bet', {
            method: 'POST',
            body: JSON.stringify({ bets: batch }),
          })
        : await fetch('/api/games/cars/bet', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ bets: batch }),
          });
      const data = (await resp.json()) as { ok?: boolean; error?: string; wallet?: WalletSummary; state?: CarsServerState };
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

  const handleTapCar = (carId: string) => {
    if (phase !== 'betting' || timeLeftMs <= 0) {
      showNotice('err', isAr ? 'انتظر بداية الجولة القادمة للمراهنة.' : 'Wait for the next round.');
      return;
    }
    if (!profile) {
      onSignIn();
      return;
    }
    const nowTap = Date.now();
    if (nowTap - (lastTapAtRef.current[carId] || 0) < 120) return;
    lastTapAtRef.current[carId] = nowTap;

    if (BigInt(displayWalletBal) < BigInt(selectedChip)) {
      showNotice('err', isAr ? 'رصيد الكونز غير كافٍ لهذا الرهان.' : 'Insufficient coins.');
      return;
    }

    sfx.bet();
    setOptimisticDeltas((prev) => ({
      ...prev,
      [carId]: (prev[carId] || 0) + selectedChip,
    }));
    queuedBetsRef.current[carId] = (queuedBetsRef.current[carId] || 0) + selectedChip;
    if (flushTimerRef.current) window.clearTimeout(flushTimerRef.current);
    flushTimerRef.current = window.setTimeout(() => {
      flushTimerRef.current = null;
      void flushQueuedBets();
    }, 100);
  };

  const isSpinningReveal = phase === 'result' && Math.max(0, 5000 - timeLeftMs) < 2500;
  const activeWinnerId = phase === 'result' && !isSpinningReveal ? serverState?.lastResult?.winningCarId : null;
  const highlightedCar = phase === 'result' ? items[highlightIdx] : null;

  const outcomeSummary = useMemo(() => {
    const out = serverState?.myLastOutcome;
    if (!out) return null;
    const stakeBig = BigInt(out.stake || '0');
    const payoutBig = BigInt(out.payout || '0');
    const lossBig = out.loss !== undefined ? BigInt(out.loss) : stakeBig > payoutBig ? stakeBig - payoutBig : 0n;
    const netBig = out.netProfit !== undefined ? BigInt(out.netProfit) : payoutBig > stakeBig ? payoutBig - stakeBig : 0n;
    const isCurrentReveal = phase === 'result' && !isSpinningReveal && serverState?.lastResult?.roundNumber === out.roundNumber;
    return {
      ...out,
      stake: stakeBig.toString(),
      payout: payoutBig.toString(),
      loss: lossBig.toString(),
      netProfit: netBig.toString(),
      isCurrentReveal,
    };
  }, [isSpinningReveal, phase, serverState]);

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className={`relative mx-auto w-full ${compactModal ? 'max-w-[420px]' : 'max-w-[450px]'} rounded-[30px] border-[3px] border-[#F5C542] bg-gradient-to-b from-[#042111] via-[#063219] to-[#02140A] shadow-[0_18px_52px_rgba(0,0,0,0.65),0_0_28px_rgba(225,29,72,0.35)] overflow-hidden text-white`}
    >
      {/* Top Red & Gold Racing Header */}
      <div className="relative px-4 pt-3 pb-2.5 bg-gradient-to-b from-[#7F1D1D]/90 via-[#450A0A]/85 to-[#063219]/90 border-b-2 border-[#F5C542]/70">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="absolute top-3 end-3 h-8 w-8 rounded-full border border-[#FFE28A]/70 bg-black/45 text-[#FFE28A] hover:bg-black/70 flex items-center justify-center transition z-10"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        <div className="flex items-center justify-center gap-3">
          <img
            src={SUPERCAR_ART}
            alt="CARS"
            className="h-12 w-12 rounded-2xl object-cover border-2 border-[#FFE28A] shadow-[0_0_18px_rgba(245,197,66,0.6)] bg-black shrink-0"
          />
          <div className="text-center">
            <h1 className="text-[22px] sm:text-[25px] font-black leading-none tracking-wide bg-gradient-to-b from-[#FFF3B8] via-[#F5C542] to-[#C8860A] bg-clip-text text-transparent drop-shadow-[0_2px_8px_rgba(225,29,72,0.8)]">
              {isAr ? 'السيارات · CARS' : 'CARS · SUPERCAR'}
            </h1>
            <p className="mt-1 text-[10.5px] font-bold text-amber-100/90">
              {isAr ? '10 شعارات فاخرة · مضاعفات حتى X100' : '10 Luxury Cars · Up to X100'}
            </p>
          </div>
        </div>

        {/* Balance | Round | Timer */}
        <div className="mt-2.5 grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-[#F5C542]/60 bg-black/50 px-2 py-1.5 text-center">
            <div className="flex items-center justify-center gap-1 text-[9px] font-bold text-amber-200">
              <Coins className="h-3 w-3 text-[#FFE28A]" />
              <span>{isAr ? 'رصيدك' : 'Coins'}</span>
            </div>
            <div className="font-mono text-[11px] font-black text-[#FFE28A] truncate">
              {wallet ? formatCompactCoins(displayWalletBal) : '0'}
            </div>
          </div>

          <div className="rounded-xl border border-rose-400/55 bg-black/50 px-2 py-1.5 text-center">
            <div className="flex items-center justify-center gap-1 text-[9px] font-bold text-rose-200">
              <Trophy className="h-3 w-3 text-[#FFE28A]" />
              <span>{isAr ? 'الجولة' : 'Round'}</span>
            </div>
            <div className="font-mono text-[11px] font-black text-white">#{roundNumber}</div>
          </div>

          <div
            className={`rounded-xl border px-2 py-1.5 text-center transition ${
              phase === 'result'
                ? 'border-emerald-300 bg-emerald-950/75'
                : timeLeftSec <= 4
                  ? 'border-rose-400 bg-rose-950/85'
                  : 'border-[#F5C542]/60 bg-black/50'
            }`}
          >
            <div className="flex items-center justify-center gap-1 text-[9px] font-bold text-amber-100">
              <Timer className="h-3 w-3 text-[#FFE28A]" />
              <span>{phase === 'result' ? (isAr ? 'النتيجة' : 'Result') : isAr ? 'الوقت' : 'Timer'}</span>
            </div>
            <div className={`font-mono text-[12px] font-black ${timeLeftSec <= 4 && phase === 'betting' ? 'text-rose-300 animate-pulse' : 'text-[#FFE28A]'}`}>
              {phase === 'result' ? (isSpinningReveal ? '🏎️' : `${timeLeftSec}s`) : `${timeLeftSec}s`}
            </div>
          </div>
        </div>
      </div>

      {/* Live Notice Banner */}
      {notice && (
        <div
          className={`mx-3 mt-2 rounded-xl border px-3 py-1.5 text-center text-[10.5px] font-black shadow-md ${
            notice.type === 'win'
              ? 'border-[#FFE28A] bg-gradient-to-l from-amber-600/95 to-emerald-700/95 text-[#FFFBEB]'
              : notice.type === 'err'
                ? 'border-rose-400/85 bg-rose-950/95 text-rose-100'
                : 'border-emerald-400/75 bg-emerald-950/90 text-emerald-100'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Circular Green Felt Table with Glowing Red & Gold Perimeter Ring */}
      <div className="px-3 pt-3 pb-2">
        <div className="relative mx-auto w-[332px] h-[332px] sm:w-[356px] sm:h-[356px] select-none">
          {/* Outer Glowing Red & Gold Ring */}
          <div className="absolute inset-0 rounded-full bg-[conic-gradient(from_0deg,#DC2626,#F5C542,#B91C1C,#FDE047,#DC2626,#F5C542,#B91C1C,#FDE047,#DC2626)] p-[5px] shadow-[0_0_28px_rgba(220,38,38,0.8),0_0_46px_rgba(245,197,66,0.45)]">
            {/* Inner Emerald Green Casino Table Felt */}
            <div className="relative h-full w-full rounded-full bg-[radial-gradient(circle_at_center,#188B47_0%,#0E5C2E_52%,#06351A_86%,#031F0F_100%)] border-[3px] border-[#FFE28A]/90 shadow-[inset_0_0_44px_rgba(0,0,0,0.65)] overflow-hidden">
              {/* Subtle Gold Radial Spokes */}
              <svg viewBox="0 0 360 360" className="pointer-events-none absolute inset-0 h-full w-full opacity-35">
                {items.map((item, idx) => {
                  const angleDeg = idx * 36 - 90 + 18;
                  const rad = (angleDeg * Math.PI) / 180;
                  const x2 = 180 + Math.cos(rad) * 176;
                  const y2 = 180 + Math.sin(rad) * 176;
                  return <line key={item.id} x1="180" y1="180" x2={x2} y2={y2} stroke="#FFE28A" strokeWidth="1.2" />;
                })}
                <circle cx="180" cy="180" r="102" fill="none" stroke="#F5C542" strokeWidth="1.4" strokeDasharray="5 4" />
                <circle cx="180" cy="180" r="64" fill="none" stroke="#EF4444" strokeWidth="2.2" />
              </svg>

              {/* Glowing Perimeter Marquee Bulbs */}
              {Array.from({ length: 20 }).map((_, i) => {
                const rad = ((i * 18 - 90) * Math.PI) / 180;
                const leftPct = 50 + Math.cos(rad) * 48.2;
                const topPct = 50 + Math.sin(rad) * 48.2;
                const isRed = i % 2 === 0;
                return (
                  <span
                    key={i}
                    style={{ left: `${leftPct}%`, top: `${topPct}%`, animationDelay: `${i * 70}ms` }}
                    className={`pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full animate-pulse ${
                      isRed ? 'bg-rose-400 shadow-[0_0_8px_#FB7185]' : 'bg-[#FFE28A] shadow-[0_0_8px_#FDE047]'
                    }`}
                  />
                );
              })}

              {/* 10 Inner Ring Multiplier Labels (Facing Center of Table) */}
              {items.map((car, idx) => {
                const rad = ((idx * 36 - 90) * Math.PI) / 180;
                const leftPct = 50 + Math.cos(rad) * 24.5;
                const topPct = 50 + Math.sin(rad) * 24.5;
                const isHot = activeWinnerId === car.id || (highlightedCar?.id === car.id && phase === 'result');
                return (
                  <span
                    key={`m-${car.id}`}
                    style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                    className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full px-1 py-0.5 font-mono text-[8.5px] font-black leading-none transition-all ${
                      isHot
                        ? 'bg-[#FFE28A] text-[#7F1D1D] shadow-[0_0_10px_#FDE047] scale-110'
                        : 'bg-black/60 text-[#FFE28A] border border-[#F5C542]/45'
                    }`}
                  >
                    X{car.multiplier}
                  </span>
                );
              })}

              {/* 10 Luxury Car Brand Slots Around the Circular Table */}
              {items.map((car, idx) => {
                const rad = ((idx * 36 - 90) * Math.PI) / 180;
                const leftPct = 50 + Math.cos(rad) * 38.6;
                const topPct = 50 + Math.sin(rad) * 38.6;
                const pendingAmt = optimisticDeltas[car.id] || 0;
                const confirmedAmt = Number(myConfirmedBets[car.id] || '0');
                const totalMyAmt = confirmedAmt + pendingAmt;
                const isWinner = activeWinnerId === car.id;
                const isHighlighted = phase === 'result' && highlightedCar?.id === car.id;
                const hasStake = totalMyAmt > 0;

                return (
                  <button
                    key={car.id}
                    type="button"
                    onClick={() => handleTapCar(car.id)}
                    style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                    title={`${car.nameAr} (${car.nameEn}) X${car.multiplier}`}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 h-[54px] w-[54px] sm:h-[58px] sm:w-[58px] rounded-full flex flex-col items-center justify-center transition-all duration-150 active:scale-90 ${
                      isWinner
                        ? 'z-20 border-[3px] border-[#FFF3B8] bg-gradient-to-b from-[#DC2626] via-[#B45309] to-[#78350F] shadow-[0_0_24px_#FDE047,0_0_32px_#EF4444] scale-[1.18]'
                        : isHighlighted
                          ? 'z-20 border-[3px] border-[#FFE28A] bg-gradient-to-b from-[#EF4444] to-[#7F1D1D] shadow-[0_0_20px_#FFE28A] scale-[1.12]'
                          : hasStake
                            ? 'z-10 border-[2.5px] border-[#34D399] bg-gradient-to-b from-[#064E3B] to-[#022C22] shadow-[0_0_16px_rgba(52,211,153,0.75)]'
                            : 'border-2 border-[#F5C542]/80 bg-gradient-to-b from-[#132A1E]/95 to-[#06140C]/95 hover:border-[#FFE28A] hover:scale-105 shadow-[0_4px_12px_rgba(0,0,0,0.5)]'
                    }`}
                  >
                    <CarBrandBadge id={car.id} size="md" />
                    <span className="text-[7px] font-black text-amber-100 leading-none mt-0.5 truncate max-w-[46px]">
                      {car.nameAr}
                    </span>
                    {totalMyAmt > 0 && (
                      <span className="absolute -bottom-1.5 rounded-full bg-emerald-500 px-1.5 py-0 text-[7.5px] font-mono font-black leading-tight text-white shadow">
                        ✓{formatCompactCoins(totalMyAmt)}
                      </span>
                    )}
                  </button>
                );
              })}

              {/* Center Glowing Hub: Live Countdown / Spin / Winner */}
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[108px] w-[108px] sm:h-[114px] sm:w-[114px] rounded-full border-[3px] border-[#FFE28A] bg-[radial-gradient(circle_at_35%_30%,#991B1B_0%,#450A0A_55%,#0F172A_100%)] shadow-[0_0_26px_rgba(245,197,66,0.6),inset_0_0_18px_rgba(0,0,0,0.7)] flex flex-col items-center justify-center text-center p-1.5 z-10">
                {phase === 'result' && serverState?.lastResult && !isSpinningReveal ? (
                  <>
                    <span className="text-[8.5px] font-black text-[#FFE28A] leading-none mb-0.5">
                      {isAr ? 'الفائز!' : 'WINNER!'}
                    </span>
                    <CarBrandBadge id={serverState.lastResult.winningCarId} size="lg" />
                    <span className="text-[9.5px] font-black text-white leading-tight truncate max-w-[92px] mt-0.5">
                      {isAr ? serverState.lastResult.winningNameAr : serverState.lastResult.winningNameEn}
                    </span>
                    <span className="font-mono text-[10px] font-black text-[#FFE28A] leading-none">
                      X{serverState.lastResult.multiplier}
                    </span>
                  </>
                ) : isSpinningReveal && highlightedCar ? (
                  <>
                    <Sparkles className="h-3.5 w-3.5 text-[#FFE28A] animate-spin mb-0.5" />
                    <CarBrandBadge id={highlightedCar.id} size="md" />
                    <span className="mt-0.5 font-mono text-[11px] font-black text-[#FFE28A]">
                      X{highlightedCar.multiplier}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-[8.5px] font-black text-amber-200 leading-none">
                      {isAr ? 'اختر سيارتك' : 'Pick Car'}
                    </span>
                    <span className="font-mono text-[30px] font-black leading-none text-[#FFE28A] my-0.5 tabular-nums drop-shadow">
                      {timeLeftSec}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-[8.5px] font-bold text-rose-200">
                      <Users className="h-2.5 w-2.5" />
                      {serverState?.playersCount || 0} {isAr ? 'لاعب' : 'P'}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Chips Tray Only — Betting Exclusively Inside the Circular Table (Auto-Bet on Tap) */}
      <div className="px-3 pb-3 space-y-2.5">
        {/* 5 Exact Bet Chips */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-0.5 text-[10px] font-bold text-amber-100">
            <span>{isAr ? 'اختر المبلغ واضغط على السيارة داخل الدائرة:' : 'Pick chip & tap any car inside the circle:'}</span>
            {confirmedTotal + pendingTotal > 0 && (
              <span className="font-mono font-black text-[#FFE28A]">
                {isAr ? `رهانك: ${formatCoins(confirmedTotal + pendingTotal)}` : `Bet: ${formatCoins(confirmedTotal + pendingTotal)}`}
              </span>
            )}
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {CAR_CHIPS.map((chip) => {
              const active = selectedChip === chip.value;
              return (
                <button
                  key={chip.value}
                  type="button"
                  onClick={() => {
                    sfx.tap();
                    setSelectedChip(chip.value);
                  }}
                  className={`min-h-[38px] rounded-xl border font-mono text-[10px] font-black transition active:scale-95 ${
                    active
                      ? 'border-[#FFF3B8] bg-gradient-to-b from-[#FFE68C] via-[#F5C542] to-[#B7791F] text-[#450A0A] shadow-[0_4px_14px_rgba(245,197,66,0.55)] -translate-y-0.5'
                      : 'border-[#F5C542]/45 bg-[#0A2D18] text-amber-100 hover:border-[#FFE28A]'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>

        {!profile && (
          <button
            type="button"
            onClick={onSignIn}
            className="w-full min-h-[42px] rounded-2xl border-2 border-[#FFE28A]/85 bg-gradient-to-b from-[#FFE68C] via-[#F5C542] to-[#B7791F] px-4 text-xs font-black text-[#450A0A] shadow-md hover:brightness-105 active:scale-[0.98] transition"
          >
            {isAr ? 'سجّل الدخول للمشاركة التلقائية' : 'Sign In to Play'}
          </button>
        )}

        {/* Unified Action Bar: Results (1st/2nd/3rd) / Top One / My History */}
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

        {/* Round Result Summary Card: Bet / Profit / Loss */}
        {outcomeSummary && (
          <div
            className={`rounded-2xl border-2 p-2.5 shadow-lg ${
              outcomeSummary.isCurrentReveal
                ? outcomeSummary.won
                  ? 'border-[#FFE28A] bg-gradient-to-l from-[#14532D]/95 via-[#064E3B]/95 to-[#78350F]/95 shadow-[0_0_18px_rgba(253,224,71,0.45)]'
                  : 'border-rose-400/90 bg-gradient-to-l from-[#4C0519]/95 via-[#450A0A]/95 to-[#063219]/95'
                : 'border-[#F5C542]/45 bg-black/55'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <CarBrandBadge id={outcomeSummary.winningCarId} size="sm" />
                <span className="text-[11px] font-black text-[#FFE28A] truncate">
                  {outcomeSummary.isCurrentReveal
                    ? outcomeSummary.won
                      ? (isAr ? `نتيجة الجولة #${outcomeSummary.roundNumber} · مبروك!` : `Round #${outcomeSummary.roundNumber} · WON!`)
                      : (isAr ? `نتيجة الجولة #${outcomeSummary.roundNumber} · خسارة` : `Round #${outcomeSummary.roundNumber} · LOST`)
                    : (isAr ? `آخر نتيجة لك (#${outcomeSummary.roundNumber})` : `Your Last Round (#${outcomeSummary.roundNumber})`)}
                </span>
              </div>
              <span className="shrink-0 rounded-full bg-[#FFE28A] px-2 py-0.5 text-[9.5px] font-black text-[#450A0A]">
                {isAr ? outcomeSummary.winningNameAr : outcomeSummary.winningNameEn} X{outcomeSummary.multiplier}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-center">
              <div className="rounded-xl border border-amber-300/40 bg-black/40 px-1.5 py-1.5">
                <div className="text-[9px] font-bold text-[#FDE68A]">{isAr ? 'المراهنة' : 'Bet'}</div>
                <div className="font-mono text-[11px] font-black text-white tabular-nums truncate">
                  {formatCoins(outcomeSummary.stake)}
                </div>
              </div>
              <div className="rounded-xl border border-emerald-400/50 bg-emerald-950/60 px-1.5 py-1.5">
                <div className="text-[9px] font-bold text-emerald-300">{isAr ? 'الربح' : 'Profit'}</div>
                <div className="font-mono text-[11px] font-black text-emerald-200 tabular-nums truncate">
                  {BigInt(outcomeSummary.payout) > 0n ? `+${formatCoins(outcomeSummary.payout)}` : '0'}
                </div>
                {BigInt(outcomeSummary.netProfit) > 0n && outcomeSummary.netProfit !== outcomeSummary.payout && (
                  <div className="font-mono text-[8px] font-bold text-emerald-300/90 truncate">
                    {isAr ? `صافي: +${formatCompactCoins(outcomeSummary.netProfit)}` : `Net: +${formatCompactCoins(outcomeSummary.netProfit)}`}
                  </div>
                )}
              </div>
              <div className="rounded-xl border border-rose-400/50 bg-rose-950/60 px-1.5 py-1.5">
                <div className="text-[9px] font-bold text-rose-300">{isAr ? 'الخسارة' : 'Loss'}</div>
                <div className="font-mono text-[11px] font-black text-rose-200 tabular-nums truncate">
                  {BigInt(outcomeSummary.loss) > 0n ? `-${formatCoins(outcomeSummary.loss)}` : '0'}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Recent History Strip */}
        <div className="rounded-2xl border border-[#F5C542]/40 bg-black/50 px-2.5 py-2 flex items-center gap-2 overflow-hidden">
          <span className="shrink-0 text-[10px] font-black text-[#FFE28A]">
            {isAr ? 'آخر النتائج:' : 'History:'}
          </span>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar flex-1">
            {(serverState?.history || []).length === 0 ? (
              <span className="text-[10px] text-amber-100/70">
                {isAr ? 'في انتظار نتيجة أول جولة...' : 'Waiting for first round...'}
              </span>
            ) : (
              (serverState?.history || []).map((h) => (
                <span
                  key={h.roundNumber}
                  title={`#${h.roundNumber} ${h.nameAr} X${h.multiplier}`}
                  className="shrink-0 inline-flex items-center gap-1 rounded-full border border-[#F5C542]/50 bg-[#0A2D18] px-1.5 py-0.5 text-[9px] font-mono font-black text-[#FFE28A]"
                >
                  <CarBrandBadge id={h.carId} size="sm" />
                  <span>X{h.multiplier}</span>
                </span>
              ))
            )}
          </div>
        </div>
      </div>

      {activeModal === 'results' && serverState?.lastResult && (
        <UnifiedRoundResultsModal
          isAr={isAr}
          gameTitle={isAr ? 'السيارات (CARS)' : 'CARS'}
          roundNumber={serverState.lastResult.roundNumber}
          winningLabel={`🚘 ${isAr ? serverState.lastResult.winningNameAr : serverState.lastResult.winningNameEn}`}
          multiplier={serverState.lastResult.multiplier}
          rankings={serverState.lastResult.rankings || []}
          myUid={profile?.uid}
          onClose={() => setActiveModal(null)}
        />
      )}
      {activeModal === 'topOne' && (
        <UnifiedTopOneModal
          isAr={isAr}
          gameTitle={isAr ? 'السيارات (CARS)' : 'CARS'}
          topOne={serverState?.topOne || null}
          onClose={() => setActiveModal(null)}
        />
      )}
      {activeModal === 'history' && (
        <UnifiedPlayerHistoryModal
          isAr={isAr}
          gameTitle={isAr ? 'السيارات (CARS)' : 'CARS'}
          stats={serverState?.myStats || null}
          onClose={() => setActiveModal(null)}
        />
      )}
    </div>
  );
};
