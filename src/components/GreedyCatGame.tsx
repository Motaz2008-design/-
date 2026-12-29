import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Edit3,
  HelpCircle,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BRAND_ASSETS, formatCompactCoins, GREEDY_CAT_CHIPS, GREEDY_CAT_ITEMS } from '../data/catalog';
import { sfx } from '../lib/sound';
import type {
  GreedyCatLiveState,
  GreedyCatPlayerResult,
  GreedyCatRoundResult,
  Language,
  UserProfile,
  WalletSummary,
} from '../types';

const PLAYER_NAME_KEY = 'tafran_greedy_player_name';
const DAILY_REV_KEY = 'tafran_greedy_daily_rev';
const TEN_MILLION_BIG = 10_000_000n;
const TEN_MILLION_TOAST_TEXT = 'عادك با تموت من القهر يا حسرتي عليك 🤣🤣🤣';
const TEN_MILLION_TOAST_KEY_PREFIX = 'tafran_greedy_10m_toast_fired_';
const GREEDY_SLOT_COUNT = GREEDY_CAT_ITEMS.length;

function parseBalanceBigInt(val: unknown): bigint {
  try {
    const cleaned = String(val ?? '0').replace(/[,\s_]/g, '').trim();
    if (!/^\d+$/.test(cleaned)) return 0n;
    return BigInt(cleaned);
  } catch {
    return 0n;
  }
}

const WEATHER_STATES = [
  { icon: '☀️', labelAr: 'صحو', labelEn: 'Sunny' },
  { icon: '🌤️', labelAr: 'معتدل', labelEn: 'Mild' },
  { icon: '⛅', labelAr: 'نسيم', labelEn: 'Breezy' },
];

const CHEST_MILESTONES = [
  { label: '1B', val: 1_000_000_000, icon: '👑' },
  { label: '500M', val: 500_000_000, icon: '🎁' },
  { label: '100M', val: 100_000_000, icon: '🧰' },
  { label: '50M', val: 50_000_000, icon: '💎' },
  { label: '20M', val: 20_000_000, icon: '📦' },
];

export interface GreedyCatGameProps {
  lang: Language;
  profile: UserProfile | null;
  wallet: WalletSummary | null;
  liveState: GreedyCatLiveState | null;
  clockOffsetMs: number;
  latestResult: GreedyCatRoundResult | null;
  roomId?: string;
  compactModal?: boolean;
  onClose?: () => void;
  onPlaceBet: (bets: Record<string, number>, playerName: string, roomId?: string) => Promise<{ ok?: boolean; error?: string }>;
  onClearBet: () => Promise<{ ok?: boolean; error?: string }>;
  onSavePlayerName: (playerName: string) => Promise<{ ok?: boolean; error?: string }>;
  onRequestSync: () => void;
  onSignIn: () => void;
}

const DiamondIcon: React.FC<{ className?: string }> = ({ className = 'w-3 h-3' }) => (
  <svg viewBox="0 0 24 24" className={`${className} shrink-0`} fill="none">
    <path d="M12 21L2 9.5L6 4H18L22 9.5L12 21Z" fill="#FACC15" stroke="#CA8A04" strokeWidth="1.2" />
    <path d="M2 9.5H22L12 21L2 9.5Z" fill="#EAB308" />
    <path d="M6 4L9 9.5L12 21L15 9.5L18 4H6Z" fill="#FEF08A" fillOpacity="0.6" />
  </svg>
);

export const GreedyCatGame: React.FC<GreedyCatGameProps> = ({
  lang,
  profile,
  wallet,
  liveState,
  clockOffsetMs,
  latestResult,
  roomId,
  onClose,
  onPlaceBet,
  onClearBet,
  onSavePlayerName,
  onRequestSync,
  onSignIn,
}) => {
  const isAr = lang === 'ar';

  const [playerName, setPlayerName] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(PLAYER_NAME_KEY);
      if (saved && saved.trim().length >= 2) return saved.trim();
    } catch {
      // ignore
    }
    return profile?.displayName || '';
  });
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(playerName);
  const [soundOn, setSoundOn] = useState(true);

  const [selectedChip, setSelectedChip] = useState<number>(10_000);
  const [showTenMillionToast, setShowTenMillionToast] = useState(false);
  const toastTimerRef = useRef<number | null>(null);
  const prevBalanceBigRef = useRef<bigint | null>(null);
  const lastTapAtRef = useRef<Record<string, number>>({});

  const [dailyRevenue, setDailyRevenue] = useState<number>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(DAILY_REV_KEY) || '{}');
      const today = new Date().toISOString().slice(0, 10);
      return saved.date === today ? Number(saved.amount) || 0 : 0;
    } catch {
      return 0;
    }
  });

  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [chasing, setChasing] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now() + clockOffsetMs);
  const [clearing, setClearing] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  // Compact bottom-sheet overlays matching reference images
  const [showRankSheet, setShowRankSheet] = useState(false);
  const [rankScope, setRankScope] = useState<'daily' | 'weekly'>('daily');
  const [rankDay, setRankDay] = useState<'today' | 'yesterday'>('today');
  const [showHelpSheet, setShowHelpSheet] = useState(false);
  const [showHistorySheet, setShowHistorySheet] = useState(false);

  // Instant 0ms optimistic bet state
  const [optimisticDeltas, setOptimisticDeltas] = useState<Record<string, number>>({});
  const queuedBetsRef = useRef<Record<string, number>>({});
  const flushTimerRef = useRef<number | null>(null);
  const flushingRef = useRef<boolean>(false);
  const effectiveNameRef = useRef<string>('');
  const roomIdRef = useRef<string | undefined>(roomId);
  useEffect(() => {
    roomIdRef.current = roomId;
  }, [roomId]);

  const [resultSheet, setResultSheet] = useState<{
    result: GreedyCatRoundResult;
    myOutcome: GreedyCatPlayerResult | null;
    hideAt: number;
  } | null>(null);
  const lastHandledRoundRef = useRef<number>(0);
  const chaseTimerRef = useRef<number | null>(null);
  const lastTickSecRef = useRef<number>(20);
  const activeIdxRef = useRef<number>(0);
  useEffect(() => {
    activeIdxRef.current = activeIdx;
  }, [activeIdx]);

  useEffect(() => {
    if (profile?.displayName && !playerName) {
      setPlayerName(profile.displayName);
      setNameDraft(profile.displayName);
      try {
        localStorage.setItem(PLAYER_NAME_KEY, profile.displayName);
      } catch {
        // ignore
      }
    }
  }, [profile?.displayName, playerName]);

  useEffect(() => {
    onRequestSync();
  }, [onRequestSync]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now() + clockOffsetMs);
    }, 150);
    return () => window.clearInterval(id);
  }, [clockOffsetMs]);

  useEffect(() => {
    return () => {
      if (chaseTimerRef.current) window.clearTimeout(chaseTimerRef.current);
      if (flushTimerRef.current) window.clearTimeout(flushTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Trigger non-blocking 5s prank toast once when player balance reaches >= 10,000,000 coins
  useEffect(() => {
    if (!wallet) return;
    const currBal = parseBalanceBigInt(wallet.balance);
    const prevBal = prevBalanceBigRef.current;
    prevBalanceBigRef.current = currBal;

    const storageKey = `${TEN_MILLION_TOAST_KEY_PREFIX}${profile?.uid || 'guest'}`;
    let alreadyFired = false;
    try {
      alreadyFired = localStorage.getItem(storageKey) === '1';
    } catch {
      // ignore storage errors
    }

    if (currBal < TEN_MILLION_BIG) {
      if (alreadyFired) {
        try {
          localStorage.removeItem(storageKey);
        } catch {
          // ignore
        }
      }
      return;
    }

    const crossedUpward = prevBal !== null && prevBal < TEN_MILLION_BIG && currBal >= TEN_MILLION_BIG;
    const initialHighUnshown = prevBal === null && !alreadyFired;

    if (crossedUpward || initialHighUnshown) {
      try {
        localStorage.setItem(storageKey, '1');
      } catch {
        // ignore
      }
      setShowTenMillionToast(true);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => {
        setShowTenMillionToast(false);
        toastTimerRef.current = null;
      }, 5_000);
    }
  }, [wallet?.balance, profile?.uid]);

  const phase = liveState?.phase || 'betting';
  const currentRound = liveState?.round || 1001;
  const endsAt = liveState?.endsAt || nowMs + 20_000;
  const remainingMs = Math.max(0, endsAt - nowMs);
  const remainingSec = Math.ceil(remainingMs / 1000);
  const weather = WEATHER_STATES[currentRound % WEATHER_STATES.length];

  const lastRoundSeenRef = useRef<number>(currentRound);
  useEffect(() => {
    if (currentRound !== lastRoundSeenRef.current) {
      lastRoundSeenRef.current = currentRound;
      queuedBetsRef.current = {};
      if (flushTimerRef.current) {
        window.clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
      setOptimisticDeltas({});
      setErrMsg(null);
    }
  }, [currentRound]);

  useEffect(() => {
    if (resultSheet && nowMs >= resultSheet.hideAt) {
      setResultSheet(null);
    }
  }, [nowMs, resultSheet]);

  useEffect(() => {
    if (soundOn && phase === 'betting' && remainingSec <= 5 && remainingSec > 0 && remainingSec !== lastTickSecRef.current) {
      lastTickSecRef.current = remainingSec;
      sfx.tick();
    } else if (remainingSec > 5) {
      lastTickSecRef.current = remainingSec;
    }
  }, [phase, remainingSec, soundOn]);

  const myUid = profile?.uid || '';
  const myActiveEntry = useMemo(
    () => liveState?.activePlayers.find((p) => p.uid === myUid) || null,
    [liveState?.activePlayers, myUid],
  );

  const serverBetsMap = useMemo(() => {
    const out: Record<string, number> = {};
    if (myActiveEntry) {
      for (const [k, v] of Object.entries(myActiveEntry.bets)) {
        out[k] = Number(v) || 0;
      }
    }
    return out;
  }, [myActiveEntry]);

  // Aggregate total table bets per wheel slot (shown inside each yellow pod arc)
  const slotPoolMap = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const pl of liveState?.activePlayers || []) {
      for (const [k, v] of Object.entries(pl.bets)) {
        totals[k] = (totals[k] || 0) + (Number(v) || 0);
      }
    }
    for (const [k, d] of Object.entries(optimisticDeltas)) {
      if (d > 0) totals[k] = (totals[k] || 0) + d;
    }
    return totals;
  }, [liveState?.activePlayers, optimisticDeltas]);

  const myBetsMap = useMemo(() => {
    const merged: Record<string, number> = { ...serverBetsMap };
    for (const [k, delta] of Object.entries(optimisticDeltas)) {
      if (delta > 0) merged[k] = (merged[k] || 0) + delta;
    }
    return merged;
  }, [serverBetsMap, optimisticDeltas]);

  const pendingTotal = useMemo(
    () => Object.values(optimisticDeltas).reduce((sum, v) => sum + (v > 0 ? v : 0), 0),
    [optimisticDeltas],
  );
  const myServerTotalBet = myActiveEntry ? Number(myActiveEntry.totalBet) || 0 : 0;
  const myTotalBet = myServerTotalBet + pendingTotal;

  const displayWalletBalance = useMemo(() => {
    if (!wallet) return '0';
    if (pendingTotal <= 0) return wallet.balance;
    try {
      const bal = BigInt(String(wallet.balance || '0'));
      const sub = BigInt(Math.floor(pendingTotal));
      return (bal > sub ? bal - sub : 0n).toString();
    } catch {
      return wallet.balance;
    }
  }, [wallet, pendingTotal]);

  const effectivePlayerName = playerName.trim() || profile?.displayName || (isAr ? 'لاعب طفران' : 'Tafran Player');
  useEffect(() => {
    effectiveNameRef.current = effectivePlayerName;
  }, [effectivePlayerName]);

  // Synchronized result chase + exact bottom-sheet result modal
  useEffect(() => {
    const incoming = latestResult || (phase === 'result' ? liveState?.lastResult : null);
    if (!incoming) return;
    if (incoming.round <= lastHandledRoundRef.current) return;
    lastHandledRoundRef.current = incoming.round;

    const myOutcome = myUid ? incoming.rankings.find((r) => r.uid === myUid) || null : null;

    if (chaseTimerRef.current) window.clearTimeout(chaseTimerRef.current);
    setChasing(true);
    const targetIdx = incoming.winningIndex >= 0 && incoming.winningIndex < GREEDY_SLOT_COUNT ? incoming.winningIndex : 0;
    const totalSteps = GREEDY_SLOT_COUNT + ((targetIdx - activeIdxRef.current + GREEDY_SLOT_COUNT) % GREEDY_SLOT_COUNT);
    let step = 0;

    const tickChase = () => {
      step += 1;
      setActiveIdx((prev) => (prev + 1) % GREEDY_SLOT_COUNT);
      if (soundOn) sfx.tick();
      if (step >= totalSteps) {
        setActiveIdx(targetIdx);
        setChasing(false);
        if (myOutcome?.won) {
          if (soundOn) {
            if (incoming.multiplier >= 15 || Number(myOutcome.totalWin) >= 1_000_000) sfx.bigWin();
            else sfx.win();
          }
          const gain = Number(myOutcome.totalWin) || 0;
          if (gain > 0) {
            setDailyRevenue((prev) => {
              const next = prev + gain;
              try {
                localStorage.setItem(DAILY_REV_KEY, JSON.stringify({ date: new Date().toISOString().slice(0, 10), amount: next }));
              } catch {
                // ignore
              }
              return next;
            });
          }
        }
        setResultSheet({
          result: incoming,
          myOutcome,
          hideAt: Date.now() + clockOffsetMs + 5_500,
        });
        return;
      }
      const rem = totalSteps - step;
      chaseTimerRef.current = window.setTimeout(tickChase, rem <= 3 ? 130 : 68);
    };

    tickChase();
  }, [latestResult, liveState?.lastResult, myUid, phase, soundOn, clockOffsetMs]);

  const flushQueuedBets = async () => {
    if (flushingRef.current) return;
    const batch = { ...queuedBetsRef.current };
    if (Object.keys(batch).length === 0) return;
    queuedBetsRef.current = {};
    flushingRef.current = true;
    try {
      const res = await onPlaceBet(batch, effectiveNameRef.current, roomIdRef.current);
      setOptimisticDeltas((prev) => {
        const next = { ...prev };
        for (const [k, amt] of Object.entries(batch)) {
          const rem = (next[k] || 0) - amt;
          if (rem > 0) next[k] = rem;
          else delete next[k];
        }
        return next;
      });
      if (res.error) setErrMsg(res.error);
    } finally {
      flushingRef.current = false;
      if (Object.keys(queuedBetsRef.current).length > 0) void flushQueuedBets();
    }
  };

  const enqueueInstantBets = (payload: Record<string, number>, tapKey?: string) => {
    if (phase !== 'betting' || remainingMs <= 0) {
      setErrMsg(isAr ? 'انتهى وقت الرهان! انتظر بدء الجولة القادمة.' : 'Round closed.');
      return;
    }
    if (!profile) {
      onSignIn();
      return;
    }

    // Prevent unintended double-click duplicate deductions
    if (tapKey) {
      const nowTap = Date.now();
      const prevTap = lastTapAtRef.current[tapKey] || 0;
      if (nowTap - prevTap < 140) return;
      lastTapAtRef.current[tapKey] = nowTap;
    }

    const deltaSum = Object.values(payload).reduce((s, v) => s + (v > 0 ? v : 0), 0);
    if (!Number.isFinite(deltaSum) || deltaSum < 1_000) {
      setErrMsg(isAr ? 'الحد الأدنى للرهان 1,000 كونز (1K).' : 'Min bet is 1,000 coins (1K).');
      return;
    }
    if (wallet) {
      try {
        if (parseBalanceBigInt(displayWalletBalance) < BigInt(Math.floor(deltaSum))) {
          setErrMsg(isAr ? 'رصيدك لا يكفي لهذا الرهان.' : 'Insufficient balance.');
          return;
        }
      } catch {
        // let server check
      }
    }
    if (soundOn) sfx.bet();
    setErrMsg(null);
    setOptimisticDeltas((prev) => {
      const next = { ...prev };
      for (const [k, amt] of Object.entries(payload)) {
        if (amt > 0) next[k] = (next[k] || 0) + amt;
      }
      return next;
    });
    for (const [k, amt] of Object.entries(payload)) {
      if (amt > 0) queuedBetsRef.current[k] = (queuedBetsRef.current[k] || 0) + amt;
    }
    if (flushTimerRef.current) window.clearTimeout(flushTimerRef.current);
    flushTimerRef.current = window.setTimeout(() => {
      flushTimerRef.current = null;
      void flushQueuedBets();
    }, 120);
  };

  // Single slot bet: exact selected preset chip (1K–10M) on any of the 8 items
  const handlePlaceItemBet = (itemId: string) => {
    enqueueInstantBets({ [itemId]: selectedChip }, `slot:${itemId}`);
  };

  const handleClear = async () => {
    if (!profile || phase !== 'betting' || myTotalBet <= 0 || clearing) return;
    setErrMsg(null);
    if (flushTimerRef.current) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    queuedBetsRef.current = {};
    setOptimisticDeltas({});
    setClearing(true);
    const res = await onClearBet();
    setClearing(false);
    if (res.error) setErrMsg(res.error);
  };

  const handleSaveName = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const clean = nameDraft.trim().slice(0, 60);
    if (clean.length < 2) return;
    setPlayerName(clean);
    try {
      localStorage.setItem(PLAYER_NAME_KEY, clean);
    } catch {
      // ignore
    }
    setEditingName(false);
    if (profile) await onSavePlayerName(clean);
  };

  const jackpotValue = 9_462_062_908 + currentRound * 12_450 + Number(liveState?.totalPool || 0);
  const leaderboard = liveState?.leaderboard || [];
  const topLeader = leaderboard[0] || null;
  const shownResultSec = resultSheet ? Math.max(0, Math.ceil((resultSheet.hideAt - nowMs) / 1000)) : 0;

  // Determine hot item (carrot by default or most frequent in recent history)
  const hotItemId = useMemo(() => {
    const hist = liveState?.history || [];
    if (hist.length < 3) return 'carrot';
    const counts: Record<string, number> = {};
    for (const h of hist.slice(0, 10)) {
      counts[h.winningItemId] = (counts[h.winningItemId] || 0) + 1;
    }
    let best = 'carrot';
    let bestCount = 0;
    for (const [id, c] of Object.entries(counts)) {
      if (c > bestCount) {
        best = id;
        bestCount = c;
      }
    }
    return best;
  }, [liveState?.history]);

  // Podium top 3 from round result (#3 left, #1 center elevated, #2 right)
  const resultPodium = useMemo(() => {
    const list = resultSheet?.result.rankings || [];
    return {
      first: list[0] || null,
      second: list[1] || null,
      third: list[2] || null,
    };
  }, [resultSheet]);

  // Reversed display chips for LTR row: 10M | 5M | 1M | 500K | 100K | 10K | 1K
  const chipButtonsLtr = useMemo(() => [...GREEDY_CAT_CHIPS].reverse(), []);

  return (
    <div
      className="relative mx-auto w-full max-w-[400px] overflow-hidden rounded-[22px] border border-white/25 bg-gradient-to-b from-[#237CE2] via-[#46A4F2] to-[#68BDFB] shadow-[0_18px_50px_rgba(0,0,0,0.55)] text-white select-none"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {/* Non-blocking 5-second floating toast when balance reaches >= 10,000,000 */}
      {showTenMillionToast && (
        <div
          className="pointer-events-none absolute top-11 inset-x-2.5 z-50 flex justify-center"
          role="status"
          aria-live="polite"
        >
          <div className="max-w-full rounded-2xl border-2 border-[#FEF08A] bg-gradient-to-r from-[#7C2D12]/95 via-[#B91C1C]/95 to-[#7C2D12]/95 px-3.5 py-2 text-center text-xs font-black text-[#FEF9C3] shadow-[0_10px_28px_rgba(0,0,0,0.55)] backdrop-blur-sm">
            {TEN_MILLION_TOAST_TEXT}
          </div>
        </div>
      )}
      {/* Subtle Sky Clouds Backdrop */}
      <svg
        className="pointer-events-none absolute inset-x-0 top-10 h-44 w-full opacity-25"
        viewBox="0 0 400 180"
        fill="none"
        preserveAspectRatio="none"
      >
        <ellipse cx="65" cy="110" rx="58" ry="20" fill="#FFFFFF" />
        <ellipse cx="105" cy="100" rx="34" ry="18" fill="#FFFFFF" />
        <ellipse cx="330" cy="90" rx="66" ry="22" fill="#FFFFFF" />
        <ellipse cx="290" cy="105" rx="36" ry="16" fill="#FFFFFF" />
        <ellipse cx="205" cy="155" rx="95" ry="24" fill="#FFFFFF" />
      </svg>

      {/* 1. Compact Top Utility Bar (matches screenshot exactly) */}
      <div className="relative z-20 flex items-center justify-between gap-2 px-2.5 pt-2 pb-1" dir="ltr">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (soundOn) sfx.tap();
              setShowHelpSheet(true);
            }}
            className="h-7 w-7 rounded-full border border-white/55 bg-white/15 backdrop-blur-sm flex items-center justify-center text-white hover:bg-white/25"
            aria-label={isAr ? 'شرح اللعبة' : 'Help'}
          >
            <HelpCircle className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setSoundOn((v) => !v)}
            className="h-7 w-7 rounded-full border border-white/55 bg-white/15 backdrop-blur-sm flex items-center justify-center text-white hover:bg-white/25"
            aria-label={soundOn ? 'Mute' : 'Unmute'}
          >
            {soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          </button>
          <span className="h-7 rounded-full bg-black/20 border border-white/30 px-2 inline-flex items-center gap-1 text-[10px] font-bold text-white backdrop-blur-sm">
            <span>{weather.icon}</span>
            <span>{isAr ? weather.labelAr : weather.labelEn}</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="h-7 rounded-full border border-white/55 bg-[#1E40AF]/45 px-2.5 flex flex-col items-center justify-center leading-none backdrop-blur-sm">
            <span className="text-[8px] font-bold text-white/90">{isAr ? 'دائري' : 'Round'}</span>
            <span className="font-mono text-[10px] font-black text-white tabular-nums">{currentRound}</span>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="h-7 w-7 rounded-full bg-black/20 border border-white/40 flex items-center justify-center text-white hover:bg-black/35"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* 2. Jackpot Pill + Trophy (Left) | Crowned Player Avatar (Right) */}
      <div className="relative z-20 flex items-center justify-between px-2.5 pt-0.5" dir="ltr">
        <div className="flex items-center gap-1.5">
          <div className="rounded-xl border border-[#FDE047]/80 bg-gradient-to-b from-[#9A3412] to-[#450A0A] px-2 py-0.5 shadow-md leading-tight">
            <p className="text-[8px] font-black tracking-wide text-[#FDE047] text-center">JACKPOT</p>
            <p className="font-mono text-[10px] font-black text-white tabular-nums">
              {jackpotValue.toLocaleString('en-US')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (soundOn) sfx.tap();
              setShowRankSheet(true);
            }}
            className="h-7 w-7 rounded-full border border-[#FDE047]/70 bg-[#1D4ED8]/55 flex items-center justify-center text-[#FDE047] shadow hover:brightness-110"
            title={isAr ? 'التصنيف' : 'Rankings'}
          >
            <Trophy className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setNameDraft(effectivePlayerName);
            setEditingName(true);
          }}
          className="relative h-10 w-10 rounded-full p-[2px] bg-gradient-to-tr from-[#F59E0B] via-[#FEF08A] to-[#B45309] shadow-lg"
          title={effectivePlayerName}
        >
          <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 text-xs leading-none">👑</span>
          <img
            src={topLeader?.avatarUrl || profile?.avatarUrl || BRAND_ASSETS.logo}
            alt={effectivePlayerName}
            referrerPolicy="no-referrer"
            className="h-full w-full rounded-full object-cover"
          />
        </button>
      </div>

      {/* Inline Tiny Name Editor */}
      {editingName && (
        <form onSubmit={handleSaveName} className="relative z-30 mx-3 mt-1.5 flex items-center gap-1 rounded-xl bg-black/55 border border-[#FDE047]/50 p-1.5">
          <input
            autoFocus
            value={nameDraft}
            maxLength={60}
            onChange={(e) => setNameDraft(e.target.value)}
            className="flex-1 min-w-0 bg-transparent px-2 text-xs font-bold text-white focus:outline-none"
            placeholder={isAr ? 'اسم اللاعب...' : 'Player name...'}
          />
          <button type="submit" className="h-6 rounded-lg bg-[#FACC15] px-2 text-[10px] font-black text-[#422006]">
            <Check className="h-3 w-3 inline" />
          </button>
          <button type="button" onClick={() => setEditingName(false)} className="h-6 rounded-lg bg-white/15 px-1.5 text-[10px]">
            <X className="h-3 w-3 inline" />
          </button>
        </form>
      )}

      {/* 3. Main Circular Ferris Wheel Stage — All 9 Items Permanently Open */}
      <div className="relative z-10 mt-0.5 px-2 pb-1">
        <div className="relative mx-auto h-[292px] w-[294px] min-[380px]:h-[310px] min-[380px]:w-[320px]">
          {/* Wooden Ferris Wheel Stand Legs */}
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox="0 0 320 305"
            fill="none"
          >
            {/* Support A-frame legs */}
            <path d="M126 155 L76 300 L106 300 L146 168 Z" fill="#A86130" stroke="#6E3818" strokeWidth="2" />
            <path d="M194 155 L244 300 L214 300 L174 168 Z" fill="#A86130" stroke="#6E3818" strokeWidth="2" />
            {/* Wooden Arch */}
            <path d="M116 292 C132 242 188 242 204 292" stroke="#6E3818" strokeWidth="6" fill="none" strokeLinecap="round" />
            {/* Outer Wooden Wheel Rim */}
            <circle cx="160" cy="142" r="108" stroke="#8C4E26" strokeWidth="10" />
            <circle cx="160" cy="142" r="108" stroke="#C57B43" strokeWidth="4" />
            {/* 9 Spokes (40deg each, clockwise from 12:00) */}
            {GREEDY_CAT_ITEMS.map((item, idx) => {
              const deg = idx * (360 / GREEDY_SLOT_COUNT) - 90;
              const rad = (deg * Math.PI) / 180;
              const x2 = 160 + 108 * Math.cos(rad);
              const y2 = 142 + 108 * Math.sin(rad);
              const bx = 160 + 66 * Math.cos(rad + Math.PI / GREEDY_SLOT_COUNT);
              const by = 142 + 66 * Math.sin(rad + Math.PI / GREEDY_SLOT_COUNT);
              return (
                <g key={item.id}>
                  <line x1="160" y1="142" x2={x2} y2={y2} stroke="#8C4E26" strokeWidth="5.5" strokeLinecap="round" />
                  <circle cx={bx} cy={by} r="2.8" fill="#FEF08A" />
                </g>
              );
            })}
          </svg>

          {/* 9 Radial Farm Food Pods (Clockwise from 12:00 — ALL 9 open for betting) */}
          {GREEDY_CAT_ITEMS.map((item, idx) => {
            const angleDeg = idx * (360 / GREEDY_SLOT_COUNT) - 90;
            const rad = (angleDeg * Math.PI) / 180;
            const rx = 40.5;
            const ry = 39.5;
            const leftPct = 50 + rx * Math.cos(rad);
            const topPct = 46.5 + ry * Math.sin(rad);

            const isWinningGlow = (chasing || phase === 'result') && activeIdx === idx;
            const myAmt = myBetsMap[item.id] || 0;
            const totalAmt = slotPoolMap[item.id] || 0;
            const isHot = item.id === hotItemId || item.id === 'sheep';
            const isSheep = item.id === 'sheep';
            const disabled = phase !== 'betting' || remainingMs <= 0;

            return (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                onClick={() => handlePlaceItemBet(item.id)}
                style={{ left: `${leftPct}%`, top: `${topPct}%`, transform: 'translate(-50%, -50%)' }}
                className={`absolute h-[52px] w-[52px] min-[380px]:h-[56px] min-[380px]:w-[56px] rounded-full p-[3px] transition-all duration-75 touch-manipulation ${
                  isWinningGlow
                    ? 'z-30 bg-[#EF4444] shadow-[0_0_20px_rgba(239,68,68,0.95)] scale-[1.09]'
                    : myAmt > 0
                      ? 'z-20 bg-[#16A34A] shadow-[0_0_12px_rgba(22,163,74,0.65)] active:scale-95'
                      : isSheep
                        ? 'z-15 bg-gradient-to-tr from-[#B45309] via-[#FDE047] to-[#D97706] shadow-[0_0_14px_rgba(250,204,21,0.75)] hover:scale-105 active:scale-95'
                        : 'z-10 bg-[#8C4E26] hover:scale-105 active:scale-95'
                }`}
                title={`${item.nameAr} (×${item.multiplier})`}
              >
                {/* Pod Interior: Cream top / Yellow lower half */}
                <div className={`relative h-full w-full rounded-full overflow-hidden flex flex-col justify-between ${isSheep ? 'bg-[#FFFBEB]' : 'bg-[#F7F1D5]'}`}>
                  <div className="pt-2 flex-1 flex flex-col items-center justify-center leading-none">
                    <span className={`text-[8.5px] font-black whitespace-nowrap ${isSheep ? 'text-[#B45309]' : 'text-[#431407]'}`}>
                      {isAr ? `${item.multiplier}×` : `×${item.multiplier}`}
                    </span>
                  </div>
                  <div
                    className={`h-[44%] w-full flex items-center justify-center gap-0.5 px-1 border-t border-[#8C4E26]/45 ${
                      isWinningGlow ? 'bg-[#FCA5A5]' : isSheep ? 'bg-[#FACC15]' : 'bg-[#FDE047]'
                    }`}
                  >
                    <DiamondIcon className="h-2.5 w-2.5" />
                    <span className="font-mono text-[8.5px] font-black text-[#431407] tabular-nums leading-none truncate">
                      {totalAmt > 0 ? formatCompactCoins(totalAmt) : myAmt > 0 ? formatCompactCoins(myAmt) : '0'}
                    </span>
                  </div>
                </div>

                {/* Floating Food Emoji on top rim */}
                <span className="pointer-events-none absolute -top-3.5 left-1/2 -translate-x-1/2 text-[20px] min-[380px]:text-[22px] leading-none drop-shadow-[0_2px_2px_rgba(0,0,0,0.35)]">
                  {item.emoji}
                </span>

                {/* Tiny My-Bet Badge */}
                {myAmt > 0 && (
                  <span className="pointer-events-none absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-full bg-[#15803D] border border-white/80 px-1.5 py-[1px] font-mono text-[7px] font-black text-white shadow">
                    {formatCompactCoins(myAmt)}
                  </span>
                )}

                {/* Tiny Hot / x100 Flag */}
                {isHot && (
                  <span
                    className={`pointer-events-none absolute -top-1 -right-2 rounded border border-white/80 px-1 py-[1px] text-[6.5px] font-black text-white shadow leading-none ${
                      isSheep ? 'bg-[#B45309]' : 'bg-[#EF4444]'
                    }`}
                  >
                    {isSheep ? 'x100' : 'Hot'}
                  </span>
                )}
              </button>
            );
          })}

          {/* Center Greedy Cat Mascot & Countdown Hub */}
          <div className="pointer-events-none absolute top-[46.5%] left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center">
            {/* Cute Cat Head Peeking Out */}
            <div className="relative -mb-2.5 h-9 w-9 rounded-full bg-white border-2 border-[#7C2D12] flex items-center justify-center shadow-md">
              <span className="text-lg leading-none">🐱</span>
              <span className="absolute -top-1 -right-1 text-[9px]">😎</span>
            </div>
            {/* Wooden Round Timer Dial */}
            <div className="h-[60px] w-[60px] min-[380px]:h-[64px] min-[380px]:w-[64px] rounded-full border-[3px] border-[#8C4E26] bg-gradient-to-b from-[#D97706] via-[#B45309] to-[#78350F] shadow-[0_4px_14px_rgba(0,0,0,0.45),inset_0_0_8px_rgba(254,240,138,0.4)] flex flex-col items-center justify-center text-center leading-tight">
              <span className="text-[7px] font-bold text-[#FEF3C7]">
                {phase === 'betting' ? (isAr ? 'حدد الوقت' : 'Time Left') : (isAr ? 'النتيجة قادمة' : 'Drawing')}
              </span>
              <span className={`font-mono text-sm min-[380px]:text-base font-black tabular-nums leading-none mt-0.5 ${phase === 'betting' && remainingSec <= 5 ? 'text-[#FECACA] animate-pulse' : 'text-[#FEF08A]'}`}>
                {phase === 'betting' ? `${remainingSec}s` : '0s'}
              </span>
            </div>
          </div>
        </div>

        {/* Concise rule hint */}
        <p className="text-center text-[9px] font-bold text-white/95 drop-shadow mt-1">
          {isAr
            ? '🐑 الخروف ×100 · جميع الخيارات الـ8 متاحة للمراهنة في كل جولة'
            : '🐑 Sheep ×100 · All 8 items are open for betting every round'}
        </p>

        {errMsg && (
          <div className="mt-1 rounded-lg bg-rose-600/90 border border-white/30 px-2 py-1 text-center text-[10px] font-bold text-white">
            {errMsg}
          </div>
        )}
      </div>

      {/* 4. Wooden Stake Section (7 preset chips ONLY: 1K → 10M, NO custom input, NO repeat) */}
      <div className="relative z-10 bg-gradient-to-b from-[#D49B59] to-[#B77D3E] border-t-2 border-[#8C5320] px-2 pt-1.5 pb-2 space-y-1.5">
        <div className="flex items-center justify-between gap-2 px-1">
          <span className="text-[9.5px] font-black text-[#3B180A] truncate">
            {isAr
              ? 'اختر قيمة الرهان (1K – 10M) ثم انقر على الخيار'
              : 'Select chip (1K – 10M) then tap an item'}
          </span>

          {myTotalBet > 0 && phase === 'betting' && (
            <button
              type="button"
              onClick={handleClear}
              disabled={clearing}
              className="shrink-0 rounded-md bg-[#7C2D12]/80 px-1.5 py-0.5 text-[9px] font-bold text-[#FEF3C7] hover:bg-[#7C2D12]"
            >
              <Trash2 className="h-2.5 w-2.5 inline me-0.5" />
              {isAr ? 'مسح' : 'Clear'}
            </button>
          )}
        </div>

        {/* Exact 7 Betting Chip Cards Row (LTR: 10M | 5M | 1M | 500K | 100K | 10K | 1K) */}
        <div className="grid grid-cols-7 gap-1" dir="ltr">
          {chipButtonsLtr.map((chip) => {
            const active = selectedChip === chip.value;
            return (
              <button
                key={chip.value}
                type="button"
                onClick={() => {
                  if (soundOn) sfx.tap();
                  setSelectedChip(chip.value);
                }}
                className={`rounded-lg py-1 px-0.5 flex flex-col items-center justify-center gap-0.5 shadow-sm transition active:scale-95 ${
                  active
                    ? 'border-2 border-[#22C55E] bg-[#FFFBEB] scale-[1.04] shadow-[0_0_8px_rgba(34,197,94,0.55)]'
                    : 'border border-[#A16207]/50 bg-[#FFFDF2] hover:bg-white'
                }`}
              >
                <DiamondIcon className={active ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
                <span className="w-full rounded bg-[#FEF9C3] border border-[#D97706]/35 text-center font-mono text-[8px] font-black text-[#431407] leading-tight py-[1px]">
                  {chip.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 5. Compact Red Console Footer (matching screenshot exactly) */}
      <div className="relative z-10 bg-gradient-to-b from-[#E53E3E] via-[#D62E2E] to-[#B91C1C] px-2 pt-2 pb-2 space-y-2 border-t border-[#991B1B]">
        {/* Row 1: Balance | History | Daily Revenue */}
        <div className="grid grid-cols-3 gap-1.5">
          <div className="rounded-full bg-[#FEFCE8] border border-[#B91C1C]/40 px-2 py-1 text-center leading-tight shadow-sm">
            <p className="text-[8px] font-bold text-[#7F1D1D]">{isAr ? 'ميزان ماسي' : 'Balance'}</p>
            <p className="inline-flex items-center justify-center gap-0.5 font-mono text-[9px] font-black text-[#431407]">
              <span>{wallet ? formatCompactCoins(displayWalletBalance) : '0'}</span>
              <DiamondIcon className="h-2.5 w-2.5" />
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (soundOn) sfx.tap();
              setShowHistorySheet(true);
            }}
            className="rounded-full bg-[#FEFCE8] border border-[#B91C1C]/40 px-2 py-1 text-[10px] font-black text-[#431407] shadow-sm hover:brightness-95"
          >
            {isAr ? 'تاريخي' : 'History'}
          </button>
          <div className="rounded-full bg-[#FEFCE8] border border-[#B91C1C]/40 px-2 py-1 text-center leading-tight shadow-sm">
            <p className="text-[8px] font-bold text-[#7F1D1D]">{isAr ? 'الإيرادات اليومية' : 'Daily Rev'}</p>
            <p className="inline-flex items-center justify-center gap-0.5 font-mono text-[9px] font-black text-[#431407]">
              <span>{formatCompactCoins(dailyRevenue)}</span>
              <DiamondIcon className="h-2.5 w-2.5" />
            </p>
          </div>
        </div>

        {/* Row 2: 5 Treasure Chests Progress */}
        <div className="relative pt-0.5">
          <div className="absolute top-[15px] inset-x-3 h-[3px] rounded-full bg-black/30 overflow-hidden">
            <div
              className="h-full bg-[#FDE047]"
              style={{ width: `${Math.min(100, (dailyRevenue / 1_000_000_000) * 100)}%` }}
            />
          </div>
          <div className="relative grid grid-cols-5 gap-1 text-center" dir="ltr">
            {CHEST_MILESTONES.map((m) => {
              const unlocked = dailyRevenue >= m.val;
              return (
                <div key={m.label} className={`flex flex-col items-center leading-none ${unlocked ? 'opacity-100' : 'opacity-90'}`}>
                  <span className="text-[20px] drop-shadow">{m.icon}</span>
                  <span className="mt-0.5 font-mono text-[9px] font-black text-white">{m.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Row 3: Recent Winning Results Strip */}
        <div className="rounded-xl bg-[#991B1B]/45 border border-white/15 px-2 py-1.5 flex items-center gap-1.5">
          <span className="text-[10px] font-black text-white shrink-0 border-e border-white/25 pe-1.5">
            {isAr ? 'نتائج' : 'Results'}
          </span>
          <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(liveState?.history || []).length === 0 ? (
              <span className="text-[9px] text-white/75">{isAr ? 'بانتظار النتيجة الأولى...' : 'Waiting...'}</span>
            ) : (
              liveState!.history.slice(0, 7).map((h, i) => (
                <div key={`${h.round}-${i}`} className="relative shrink-0 flex flex-col items-center">
                  <span className="h-7 w-7 rounded-full bg-[#FFFDF2] border border-[#EF4444]/60 flex items-center justify-center text-sm shadow-sm">
                    {h.emoji}
                  </span>
                  {i === 0 && (
                    <span className="absolute -bottom-1 rounded bg-[#FACC15] border border-[#7C2D12] px-1 text-[6px] font-black text-[#431407] whitespace-nowrap leading-tight">
                      {isAr ? 'مجموع الجديد' : 'NEW'}
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Row 4: Top #1 Mini Ranking Bar */}
        <button
          type="button"
          onClick={() => {
            if (soundOn) sfx.tap();
            setShowRankSheet(true);
          }}
          className="w-full rounded-xl bg-white/15 border border-white/15 px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs hover:bg-white/20 transition"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[10px] font-black text-white shrink-0 border-e border-white/25 pe-1.5">
              {isAr ? 'تصنيف' : 'Rank'}
            </span>
            <span className="font-mono text-[11px] font-black text-[#FEF08A]">1</span>
            <img
              src={topLeader?.avatarUrl || BRAND_ASSETS.logo}
              alt={topLeader?.displayName || 'طفران'}
              referrerPolicy="no-referrer"
              className="h-6 w-6 rounded-full object-cover border border-white/70 shrink-0"
            />
            <span className="text-[11px] font-bold text-white truncate">
              {topLeader?.displayName || (isAr ? 'طفران' : 'Tafran')}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 font-mono text-[10px] font-black text-[#FEF08A] shrink-0">
            <span>{topLeader ? formatCompactCoins(topLeader.totalReward) : '0'}</span>
            <DiamondIcon className="h-3 w-3" />
          </span>
        </button>

        {!profile && (
          <button
            type="button"
            onClick={onSignIn}
            className="w-full rounded-xl bg-[#FDE047] py-1.5 text-[11px] font-black text-[#431407] shadow"
          >
            {isAr ? 'سجّل الدخول للمشاركة باللعبة' : 'Sign In to Play'}
          </button>
        )}
      </div>

      {/* === POPUP 1: Exact Compact Ranking Bottom Sheet (matching Screenshot 2) === */}
      {showRankSheet && (
        <div
          className="absolute inset-0 z-40 flex flex-col justify-end bg-black/35 backdrop-blur-[1px]"
          onClick={() => setShowRankSheet(false)}
        >
          <div
            className="w-full max-h-[68%] rounded-t-[24px] bg-gradient-to-b from-[#4C6FFF] via-[#595DE8] to-[#5648D4] px-3 pt-2.5 pb-3 shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-2" dir="ltr">
              <button
                type="button"
                onClick={() => setShowRankSheet(false)}
                className="h-6 w-6 rounded-full flex items-center justify-center text-white hover:bg-white/15"
              >
                <X className="h-4 w-4" />
              </button>
              <div className="flex-1 flex items-center justify-center gap-2">
                <span className="h-[2px] w-10 rounded-full bg-white/75" />
                <span className="text-xs font-black text-white">{isAr ? 'تصنيف' : 'Rankings'}</span>
                <span className="h-[2px] w-10 rounded-full bg-white/75" />
              </div>
              <button
                type="button"
                onClick={() => setShowHelpSheet(true)}
                className="h-6 w-6 rounded-full border border-white/60 flex items-center justify-center text-white"
              >
                <HelpCircle className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* 2x2 Pill Filter Toggles */}
            <div className="grid grid-cols-2 gap-1.5 mb-2">
              <button
                type="button"
                onClick={() => setRankScope('daily')}
                className={`rounded-full py-1 text-[10px] font-black border transition ${
                  rankScope === 'daily'
                    ? 'bg-[#60A5FA]/80 border-white/75 text-white'
                    : 'bg-[#1E293B]/35 border-transparent text-white/75'
                }`}
              >
                {isAr ? 'التصنيف اليومي' : 'Daily'}
              </button>
              <button
                type="button"
                onClick={() => setRankScope('weekly')}
                className={`rounded-full py-1 text-[10px] font-black border transition ${
                  rankScope === 'weekly'
                    ? 'bg-[#60A5FA]/80 border-white/75 text-white'
                    : 'bg-[#1E293B]/35 border-transparent text-white/75'
                }`}
              >
                {isAr ? 'الترتيب الأسبوعي' : 'Weekly'}
              </button>
              <button
                type="button"
                onClick={() => setRankDay('today')}
                className={`rounded-full py-1 text-[10px] font-black border transition ${
                  rankDay === 'today'
                    ? 'bg-[#60A5FA]/80 border-white/75 text-white'
                    : 'bg-[#1E293B]/35 border-transparent text-white/75'
                }`}
              >
                {isAr ? 'اليوم' : 'Today'}
              </button>
              <button
                type="button"
                onClick={() => setRankDay('yesterday')}
                className={`rounded-full py-1 text-[10px] font-black border transition ${
                  rankDay === 'yesterday'
                    ? 'bg-[#60A5FA]/80 border-white/75 text-white'
                    : 'bg-[#1E293B]/35 border-transparent text-white/75'
                }`}
              >
                {isAr ? 'أمس' : 'Yesterday'}
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pe-0.5">
              {leaderboard.length === 0 ? (
                <p className="py-8 text-center text-[11px] text-white/80">
                  {isAr ? 'سيظهر التصنيف فور انتهاء أول جولة.' : 'Rankings appear after the first round.'}
                </p>
              ) : (
                leaderboard.slice(0, 12).map((entry, idx) => (
                  <div
                    key={entry.uid}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/10 px-2.5 py-1.5"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-xs font-black text-white w-4 text-center">{idx + 1}</span>
                      <img
                        src={entry.avatarUrl || BRAND_ASSETS.logo}
                        alt={entry.displayName}
                        referrerPolicy="no-referrer"
                        className="h-8 w-8 rounded-full object-cover border border-white/60 shrink-0"
                      />
                      <span className="text-[11px] font-bold text-white truncate">{entry.displayName}</span>
                    </div>
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] font-black text-[#FEF08A] shrink-0">
                      <span>{formatCompactCoins(entry.totalReward)}</span>
                      <DiamondIcon className="h-3 w-3" />
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* === POPUP 2: Exact Compact Round Result Bottom Sheet (matching Screenshots 1 & 4) === */}
      {resultSheet && (
        <div
          className="absolute inset-0 z-40 flex flex-col justify-end bg-black/20"
          onClick={() => setResultSheet(null)}
        >
          <div
            className="w-full rounded-t-[24px] bg-gradient-to-b from-[#4B74FF] via-[#5B5BE8] to-[#5645D2] px-3 pt-2 pb-3 shadow-[0_-10px_30px_rgba(0,0,0,0.4)]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header row: countdown + fork + winning emoji + knife */}
            <div className="relative flex items-center justify-center gap-2 pb-1">
              <span className="absolute left-0 top-0 font-mono text-xs font-black text-white">{shownResultSec}s</span>
              <span className="text-base">🍴</span>
              <span className="text-3xl leading-none drop-shadow">{resultSheet.result.emoji}</span>
              <span className="text-base">🔪</span>
            </div>
            <div className="mx-auto my-1 h-[2px] w-4/5 rounded-full bg-gradient-to-r from-transparent via-[#FDE047] to-transparent" />

            {/* Middle summary + mascot */}
            <div className="flex items-center justify-between gap-2 px-1 py-1">
              <div className="space-y-0.5 text-[11px] font-bold text-white">
                <p className="flex items-center gap-1.5">
                  <span>{isAr ? `نتيجة الجولة ${resultSheet.result.round}` : `Round #${resultSheet.result.round}`}</span>
                  <span className="text-base leading-none">{resultSheet.result.emoji}</span>
                </p>
                <p className="text-white/95">
                  {isAr ? 'رهانك في هذه الجولة: ' : 'Your Bet: '}
                  <span className="font-mono text-[#FEF08A]">
                    {resultSheet.myOutcome ? formatCompactCoins(resultSheet.myOutcome.totalBet) : '0'}
                  </span>
                </p>
                <p className="text-white/95">
                  {isAr ? 'فوزك في هذه الجولة: ' : 'Your Win: '}
                  <span className={`font-mono ${resultSheet.myOutcome?.won ? 'text-[#86EFAC]' : 'text-[#FEF08A]'}`}>
                    {resultSheet.myOutcome ? formatCompactCoins(resultSheet.myOutcome.totalWin) : '0'}
                  </span>
                </p>
              </div>
              <div className="h-14 w-16 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center text-3xl shrink-0">
                {resultSheet.myOutcome?.won ? '😻' : '😿'}
              </div>
            </div>

            {/* Section divider */}
            <div className="flex items-center justify-center gap-2 my-1">
              <span className="h-[2px] flex-1 rounded-full bg-gradient-to-r from-transparent to-[#FDE047]" />
              <span className="text-[10px] font-black text-[#FDE047]">
                {isAr ? 'الفائز الأكبر في هذه الجولة' : 'Top Winners'}
              </span>
              <span className="h-[2px] flex-1 rounded-full bg-gradient-to-l from-transparent to-[#FDE047]" />
            </div>

            {/* Exact 3-player Podium (#3 Bronze Left | #1 Gold Center Elevated | #2 Silver Right) */}
            <div className="grid grid-cols-3 items-end gap-1.5 pt-2" dir="ltr">
              {[
                { rank: 3, data: resultPodium.third, ring: 'border-[#D97706]', ribbon: 'bg-gradient-to-r from-[#EA580C] to-[#F59E0B]', badgeBg: 'bg-[#9A3412]', crown: '🥉', size: 'h-11 w-11' },
                { rank: 1, data: resultPodium.first, ring: 'border-[#FDE047]', ribbon: 'bg-gradient-to-r from-[#EAB308] to-[#FDE047]', badgeBg: 'bg-[#713F12]', crown: '👑', size: 'h-14 w-14' },
                { rank: 2, data: resultPodium.second, ring: 'border-[#CBD5E1]', ribbon: 'bg-gradient-to-r from-[#94A3B8] to-[#E2E8F0]', badgeBg: 'bg-[#334155]', crown: '🥈', size: 'h-11 w-11' },
              ].map((slot) => (
                <div key={slot.rank} className={`flex flex-col items-center ${slot.rank === 1 ? '-mt-2' : ''}`}>
                  <div className="relative">
                    <span className="absolute -top-2.5 -left-1 text-xs leading-none">{slot.crown}</span>
                    <img
                      src={slot.data?.avatarUrl || BRAND_ASSETS.logo}
                      alt={slot.data?.displayName || '—'}
                      referrerPolicy="no-referrer"
                      className={`${slot.size} rounded-full object-cover border-2 ${slot.ring} bg-[#1E1B4B]`}
                    />
                    <span className={`absolute -bottom-0.5 right-0 h-4 w-4 rounded-full ${slot.badgeBg} border border-white text-[9px] font-black text-white flex items-center justify-center`}>
                      {slot.rank}
                    </span>
                  </div>
                  <div className={`mt-1 w-full rounded ${slot.ribbon} px-1 py-0.5 text-center text-[9px] font-black text-[#1E1B4B] truncate`}>
                    {slot.data?.displayName || '—'}
                  </div>
                  <span className="mt-0.5 inline-flex items-center gap-0.5 font-mono text-[9px] font-black text-white">
                    <span>{slot.data ? formatCompactCoins(slot.data.totalWin) : '0'}</span>
                    <DiamondIcon className="h-2.5 w-2.5" />
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* === POPUP 3: Compact History Modal === */}
      {showHistorySheet && (
        <div className="absolute inset-0 z-40 flex flex-col justify-end bg-black/40" onClick={() => setShowHistorySheet(false)}>
          <div className="max-h-[60%] rounded-t-[24px] bg-gradient-to-b from-[#4C6FFF] to-[#5648D4] p-3 flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between pb-2 border-b border-white/20">
              <span className="text-xs font-black text-white">{isAr ? 'تاريخ النتائج الأخيرة' : 'Recent Results'}</span>
              <button onClick={() => setShowHistorySheet(false)} className="text-white"><X className="h-4 w-4" /></button>
            </div>
            <div className="flex-1 overflow-y-auto pt-2 space-y-1.5">
              {(liveState?.history || []).map((h) => (
                <div key={`${h.round}-${h.winningItemId}`} className="flex items-center justify-between rounded-xl bg-white/12 px-2.5 py-1.5 text-[11px]">
                  <span className="font-bold text-white flex items-center gap-1.5">
                    <span className="text-base">{h.emoji}</span>
                    <span>#{h.round} · {h.nameAr}</span>
                  </span>
                  <span className="font-mono font-black text-[#FEF08A]">×{h.multiplier}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* === POPUP 4: Help / Pizza & Salad Explanation Sheet === */}
      {showHelpSheet && (
        <div className="absolute inset-0 z-40 flex flex-col justify-end bg-black/45" onClick={() => setShowHelpSheet(false)}>
          <div className="rounded-t-[24px] bg-gradient-to-b from-[#4C6FFF] to-[#5648D4] p-4 space-y-2.5 text-white" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-white/20 pb-2">
              <span className="text-xs font-black">{isAr ? 'قواعد لعبة المزرعة (العجلة)' : 'Farm Wheel Rules'}</span>
              <button onClick={() => setShowHelpSheet(false)}><X className="h-4 w-4" /></button>
            </div>
            <div className="space-y-2 text-[11px] leading-relaxed">
              <div className="rounded-xl bg-white/15 p-2.5">
                <p className="font-black text-[#FEF08A]">🐑 {isAr ? 'جميع الخيارات الـ 8 متاحة' : 'All 8 Options Open'}</p>
                <p className="text-white/90">
                  {isAr
                    ? 'يمكنك المراهنة بحرية على جميع الخيارات الـ 8 في كل جولة: خروف ×100، سمك ×25، بقر ×15، جمبري ×10، طماطم ×5، فلفل أحمر ×5، جزر ×5، ذرة ×5.'
                    : 'All 8 options are open every round: Sheep ×100, Fish ×25, Cow ×15, Shrimp ×10, Tomato ×5, Red Pepper ×5, Carrot ×5, Corn ×5.'}
                </p>
              </div>
              <p className="text-[10px] text-white/85 text-center">
                {isAr
                  ? 'الشرائح المتاحة: 1K · 10K · 100K · 500K · 1M · 5M · 10M كونز.'
                  : 'Chips: 1K · 10K · 100K · 500K · 1M · 5M · 10M coins.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowHelpSheet(false)}
              className="w-full rounded-xl bg-[#FDE047] py-2 text-xs font-black text-[#431407]"
            >
              {isAr ? 'فهمت' : 'Got it'}
            </button>
          </div>
        </div>
      )}

      {/* Tiny edit name affordance */}
      {!editingName && (
        <button
          type="button"
          onClick={() => {
            setNameDraft(effectivePlayerName);
            setEditingName(true);
          }}
          className="sr-only"
          aria-label="Edit name"
        >
          <Edit3 className="h-3 w-3" />
        </button>
      )}
    </div>
  );
};
