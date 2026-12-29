import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Coins,
  Crown,
  History,
  Play,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { formatCoins } from '../../data/catalog';
import { sfx } from '../../lib/sound';
import type { Language, UserProfile, WalletSummary } from '../../types';

export interface MiniGameConfig {
  id: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  enabled: boolean;
  minBet: string;
  maxBet: string;
  accentHex: string;
  badge: string;
}

export interface MiniGameHistoryEntry {
  id: string;
  gameId: string;
  uid: string;
  displayName: string;
  avatarUrl: string;
  bet: string;
  win: string;
  multiplier: number;
  outcomeLabel: string;
  outcomeSymbol: string;
  won: boolean;
  rank: number;
  createdAt: string;
}

export interface MiniGameLeaderEntry {
  uid: string;
  displayName: string;
  avatarUrl: string;
  wins: number;
  rounds: number;
  totalWon: string;
  bestWin: string;
}

export interface MiniGamesServerState {
  jackpotPool: string;
  gameConfigs: MiniGameConfig[];
  history: Record<string, MiniGameHistoryEntry[]>;
  leaderboards: Record<string, MiniGameLeaderEntry[]>;
}

const STAKE_PRESETS = [1_000, 5_000, 10_000, 50_000, 100_000, 500_000, 1_000_000, 5_000_000];

const GAME_META: Record<
  string,
  {
    icon: string;
    subtitleAr: string;
    subtitleEn: string;
    gradient: string;
    options?: Array<{ id: string; label: string; symbol: string; mult: string }>;
    actionLabel: string;
  }
> = {
  supercar: {
    icon: '🏎️',
    subtitleAr: 'سباق السيارات الفاخرة — 9 مضاعفات: 2, 5, 8, 10, 20, 30, 50, 88, 100!',
    subtitleEn: 'Luxury car racing — 9 multipliers: 2, 5, 8, 10, 20, 30, 50, 88, 100!',
    gradient: 'from-[#072B20] via-[#1C150C] to-[#08040E]',
    options: [
      { id: 'any', label: 'الكل', symbol: '🏁', mult: 'متعدد' },
      { id: 'car_2', label: 'BMW', symbol: '🚙', mult: '×2' },
      { id: 'car_5', label: 'Mercedes', symbol: '🚘', mult: '×5' },
      { id: 'car_8', label: 'Land Rover', symbol: '🚐', mult: '×8' },
      { id: 'car_10', label: 'Audi R8', symbol: '🚗', mult: '×10' },
      { id: 'car_20', label: 'Bentley', symbol: '🚕', mult: '×20' },
      { id: 'car_30', label: 'Porsche', symbol: '🏎️', mult: '×30' },
      { id: 'car_50', label: 'Ferrari', symbol: '🔥', mult: '×50' },
      { id: 'car_88', label: 'Lamborghini', symbol: '⚡', mult: '×88' },
      { id: 'car_100', label: 'Bugatti', symbol: '💎', mult: '×100' },
    ],
    actionLabel: 'ابدأ سباق السيارات',
  },
  box: {
    icon: '📦',
    subtitleAr: 'اختر صندوقاً غامضاً من الستة واكشف جائزتك الفورية بالكونز',
    subtitleEn: 'Pick one of 6 mystery chests for instant COINS',
    gradient: 'from-[#2A114B] via-[#190B31] to-[#0B0615]',
    actionLabel: 'افتح الصندوق السري',
  },
  fruit: {
    icon: '🍒',
    subtitleAr: 'عجلة الفواكه 3×3 — 8 فواكه بمضاعفات حتى ×40!',
    subtitleEn: '3×3 Fruit Wheel — 8 fruits up to ×40',
    gradient: 'from-[#36115B] via-[#1C0F38] to-[#0B0615]',
    options: [
      { id: 'tomato', label: 'طماطم', symbol: '🍅', mult: '×5' },
      { id: 'kiwi', label: 'كيوي', symbol: '🥝', mult: '×5' },
      { id: 'orange', label: 'برتقال', symbol: '🍊', mult: '×5' },
      { id: 'lemon', label: 'ليمون', symbol: '🍋', mult: '×5' },
      { id: 'cherry', label: 'كرز', symbol: '🍒', mult: '×10' },
      { id: 'strawberry', label: 'فراولة', symbol: '🍓', mult: '×15' },
      { id: 'grapes', label: 'عنب', symbol: '🍇', mult: '×25' },
      { id: 'watermelon', label: 'بطيخ', symbol: '🍉', mult: '×40' },
    ],
    actionLabel: 'تدوير عجلة الفواكه',
  },
  delicious: {
    icon: '🥩',
    subtitleAr: 'عجلة ديليشوس — اختر لحمة أو خضروات أو طبقك المفضل حتى ×45!',
    subtitleEn: 'Delicious food wheel — Meat / Veg or pick a dish up to ×45',
    gradient: 'from-[#5A0E1B] via-[#2B0914] to-[#0E050A]',
    options: [
      { id: 'tomato', label: 'طماطم', symbol: '🍅', mult: '×5' },
      { id: 'lettuce', label: 'خس', symbol: '🥬', mult: '×5' },
      { id: 'corn', label: 'ذرة', symbol: '🌽', mult: '×5' },
      { id: 'carrot', label: 'جزر', symbol: '🥕', mult: '×5' },
      { id: 'hotdog', label: 'هوت دوج', symbol: '🌭', mult: '×10' },
      { id: 'kebab', label: 'مشويات', symbol: '🍢', mult: '×15' },
      { id: 'chicken', label: 'دجاج', symbol: '🍗', mult: '×25' },
      { id: 'steak', label: 'ستيك', symbol: '🥩', mult: '×45' },
    ],
    actionLabel: 'تشغيل عجلة ديليشوس',
  },
  'lucky-777': {
    icon: '7️⃣',
    subtitleAr: 'ماكينة لاكي 777 الكلاسيكية — جائزة ×77 الكبرى عند تطابق 7-7-7',
    subtitleEn: 'Classic Lucky 777 Slot — hit ×77 on triple 7s',
    gradient: 'from-[#3B2608] via-[#221030] to-[#0B0615]',
    actionLabel: 'اسحب رافعة 777',
  },
  olympus: {
    icon: '⚡',
    subtitleAr: 'صواعق أولمبوس الأسطورية — مضاعفات سريعة تصل إلى ×50',
    subtitleEn: 'Olympus lightning multipliers up to ×50',
    gradient: 'from-[#0C2545] via-[#1A1038] to-[#090612]',
    actionLabel: 'أطلق صاعقة أولمبوس',
  },
  'lucky-box': {
    icon: '🎁',
    subtitleAr: 'صندوق الحظ البرونزي والفضي والذهبي والملكي بمكافآت فورية حتى ×30',
    subtitleEn: 'Bronze, Silver, Gold & Royal Lucky Boxes up to ×30',
    gradient: 'from-[#3D1236] via-[#1D0D30] to-[#090612]',
    actionLabel: 'افتح صندوق الحظ',
  },
  jackpot: {
    icon: '🏆',
    subtitleAr: 'وعاء الجاكبوت التراكمي المشترك — يزيد مع كل جولة لجميع اللاعبين!',
    subtitleEn: 'Shared progressive Jackpot pool growing with every play!',
    gradient: 'from-[#422E06] via-[#240F3B] to-[#090612]',
    actionLabel: 'دوّر عجلة الجاكبوت',
  },
  'group-lucky': {
    icon: '🎡',
    subtitleAr: 'لعبة الحظ الجماعية — انضم لفريقك المفضل وانتظر نتيجة العجلة',
    subtitleEn: 'Group Lucky wheel — pick your team and win together',
    gradient: 'from-[#28124D] via-[#140B29] to-[#090612]',
    options: [
      { id: 'gold', label: 'فريق الذهب', symbol: '🟡', mult: '×3' },
      { id: 'purple', label: 'فريق البنفسجي', symbol: '🟣', mult: '×3' },
      { id: 'emerald', label: 'فريق الزمرد', symbol: '🟢', mult: '×4' },
      { id: 'ruby', label: 'فريق الياقوت', symbol: '🔴', mult: '×12' },
    ],
    actionLabel: 'أدر عجلة الجماعة',
  },
  'fox-wolf': {
    icon: '🦊',
    subtitleAr: 'مواجهة الثعلب ضد الذئب — اختر طرفك واربح مضاعفات فورية حتى ×25',
    subtitleEn: 'Fox vs Wolf duel — pick your side up to ×25',
    gradient: 'from-[#334155] via-[#1E293B] to-[#0B0F1A]',
    options: [
      { id: 'fox', label: 'ثعلب', symbol: '🦊', mult: '×2' },
      { id: 'wolf', label: 'ذئب', symbol: '🐺', mult: '×2' },
      { id: 'draw', label: 'تعادل', symbol: '⚔️', mult: '×25' },
    ],
    actionLabel: 'ابدأ المواجهة',
  },
  foodie: {
    icon: '🍗',
    subtitleAr: 'الوجبات اللذيذة — اختر طبقك الساخن بمضاعفات حتى ×45',
    subtitleEn: 'Foodie wheel — pick a dish up to ×45',
    gradient: 'from-[#7C2D12] via-[#431407] to-[#120604]',
    options: [
      { id: 'burger', label: 'برجر', symbol: '🍔', mult: '×5' },
      { id: 'fries', label: 'بطاطس', symbol: '🍟', mult: '×5' },
      { id: 'pizza', label: 'بيتزا', symbol: '🍕', mult: '×10' },
      { id: 'chicken', label: 'دجاج', symbol: '🍗', mult: '×25' },
      { id: 'steak', label: 'ستيك', symbol: '🥩', mult: '×45' },
    ],
    actionLabel: 'تدوير الطعام',
  },
  candy: {
    icon: '🍬',
    subtitleAr: 'عالم الكاندي السريع — جوائز ملونة تصل إلى ×30',
    subtitleEn: 'Candy spin — sweet wins up to ×30',
    gradient: 'from-[#831843] via-[#581C87] to-[#14071F]',
    actionLabel: 'دوّر الكاندي',
  },
  'sphinx-jackpot': {
    icon: '🏺',
    subtitleAr: 'جاكبوت أبو الهول — كنوز الفراعنة ومضاعفات الجائزة الكبرى',
    subtitleEn: 'Sphinx Jackpot — pharaoh treasures & jackpot wins',
    gradient: 'from-[#713F12] via-[#451A03] to-[#120902]',
    actionLabel: 'افتح كنز أبو الهول',
  },
  slot: {
    icon: '🪔',
    subtitleAr: 'سلوت المصباح السحري — مضاعفات ذهبية تصل إلى ×50',
    subtitleEn: 'Genie Lamp Slot — multipliers up to ×50',
    gradient: 'from-[#581C87] via-[#3B0764] to-[#0D0518]',
    actionLabel: 'افرك المصباح',
  },
  'fruit-77': {
    icon: '🍇',
    subtitleAr: 'فواكه 77 الكلاسيكية — دورات سريعة ومضاعفات حتى ×77',
    subtitleEn: 'Classic Fruit 77 — fast spins up to ×77',
    gradient: 'from-[#6B21A8] via-[#4C1D95] to-[#120721]',
    actionLabel: 'شغّل فواكه 77',
  },
  fishing: {
    icon: '🦈',
    subtitleAr: 'صيد الذهب — اصطد الأسماك والكنوز الذهبية حتى ×35',
    subtitleEn: 'Golds Fishing — catch treasures up to ×35',
    gradient: 'from-[#0C4A6E] via-[#075985] to-[#041D2D]',
    actionLabel: 'ارمِ الشبكة',
  },
  sphinx: {
    icon: '🗿',
    subtitleAr: 'فتحة أبو الهول — رموز ذهبية ومضاعفات حتى ×40',
    subtitleEn: 'Sphinx slot — golden relics up to ×40',
    gradient: 'from-[#78350F] via-[#451A03] to-[#140903]',
    actionLabel: 'أدر الفتحة',
  },
  'teen-patti': {
    icon: '🃏',
    subtitleAr: 'تين باتي — أوراق سريعة ومضاعفات تصل إلى ×12',
    subtitleEn: 'TeenPatti cards — fast wins up to ×12',
    gradient: 'from-[#7F1D1D] via-[#450A0A] to-[#120404]',
    actionLabel: 'اسحب الورقة',
  },
  'euro-cup': {
    icon: '🏆',
    subtitleAr: 'كأس الاتحاد الأوروبي — توقع الكأس الذهبية حتى ×25',
    subtitleEn: 'Euro Cup — pick your winner up to ×25',
    gradient: 'from-[#713F12] via-[#1E3A8A] to-[#090F24]',
    actionLabel: 'اركل الكرة',
  },
  'gold-game': {
    icon: '🎮',
    subtitleAr: 'لعبة الذهب — جوائز وسبائك فورية حتى ×50',
    subtitleEn: 'Gold Game — instant bullion wins up to ×50',
    gradient: 'from-[#854D0E] via-[#422006] to-[#140A02]',
    actionLabel: 'العب الآن',
  },
};

export interface MiniGameArenaProps {
  gameId: string;
  lang: Language;
  profile: UserProfile | null;
  wallet: WalletSummary | null;
  serverState: MiniGamesServerState | null;
  compactModal?: boolean;
  onExit: () => void;
  onPlay: (gameId: string, bet: string, choice?: string) => Promise<{
    ok?: boolean;
    error?: string;
    result?: MiniGameHistoryEntry & { outcomeId?: string; rawLabel?: string; reels?: string[] };
  }>;
  onSignIn: () => void;
  onRefreshState: () => void;
}

export const MiniGameArena: React.FC<MiniGameArenaProps> = ({
  gameId,
  lang,
  profile,
  wallet,
  serverState,
  compactModal = false,
  onExit,
  onPlay,
  onSignIn,
  onRefreshState,
}) => {
  const isAr = lang === 'ar';
  const config = useMemo(
    () => serverState?.gameConfigs.find((g) => g.id === gameId),
    [serverState?.gameConfigs, gameId],
  );
  const meta = GAME_META[gameId] || {
    icon: '🎡',
    subtitleAr: config?.descriptionAr || 'عجلة الحظ الحصرية — مضاعفات ×2 و ×5 و ×15 و ×50!',
    subtitleEn: 'Exclusive Wheel — ×2, ×5, ×15, ×50 multipliers!',
    gradient: 'from-[#2E1F0B] via-[#1B0E33] to-[#090612]',
    actionLabel: config?.nameAr ? `تشغيل ${config.nameAr}` : 'تدوير العجلة',
  };
  const history = serverState?.history?.[gameId] || [];
  const leaderboard = serverState?.leaderboards?.[gameId] || [];

  const [stake, setStake] = useState<number>(10_000);
  const [selectedChoice, setSelectedChoice] = useState<string>(meta.options?.[0]?.id || '');
  const [selectedBoxIdx, setSelectedBoxIdx] = useState<number>(0);
  const [spinning, setSpinning] = useState(false);
  const [reelSymbols, setReelSymbols] = useState<string[]>(
    gameId === 'fruit' ? ['🍒', '🍋', '🍉'] : gameId === 'lucky-777' ? ['7️⃣', '7️⃣', '7️⃣'] : ['⚡', '👑', '🔮'],
  );
  const [reelSpinning, setReelSpinning] = useState<[boolean, boolean, boolean]>([false, false, false]);
  const [activeRaceIdx, setActiveRaceIdx] = useState<number>(-1);
  const [winningCarId, setWinningCarId] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<MiniGameHistoryEntry | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [tab, setTab] = useState<'history' | 'winners'>('winners');
  const [showRules, setShowRules] = useState(false);

  useEffect(() => {
    onRefreshState();
    setSelectedChoice(meta.options?.[0]?.id || '');
    setLastResult(null);
    setWinningCarId(null);
    setActiveRaceIdx(-1);
    setReelSpinning([false, false, false]);
    setErrMsg(null);
  }, [gameId]);

  const handlePlay = async (overrideBoxIdx?: number) => {
    if (!profile) {
      onSignIn();
      return;
    }
    if (config && !config.enabled) {
      setErrMsg('هذه اللعبة مغلقة مؤقتاً من الإدارة.');
      return;
    }
    if (spinning) return;
    setErrMsg(null);
    setSpinning(true);
    if (overrideBoxIdx !== undefined) setSelectedBoxIdx(overrideBoxIdx);
    sfx.tap();

    const poolSymbols =
      gameId === 'fruit'
        ? ['🍒', '🍋', '🍉', '🍇', '🍊']
        : gameId === 'lucky-777'
        ? ['7️⃣', '💎', '👑', '🔔', '🍒', '⭐']
        : gameId === 'olympus'
        ? ['⚡', '👑', '🔮', '✨', '🌩️']
        : ['🏆', '💰', '🎁', '💎', '🪙'];

    setWinningCarId(null);
    if (gameId === 'lucky-777') {
      setReelSpinning([true, true, true]);
    }

    let raceCursor = 0;
    const animId = window.setInterval(() => {
      if (gameId === 'supercar') {
        raceCursor = (raceCursor + 1) % 9;
        setActiveRaceIdx(raceCursor);
      } else {
        setReelSymbols([
          poolSymbols[Math.floor(Math.random() * poolSymbols.length)],
          poolSymbols[Math.floor(Math.random() * poolSymbols.length)],
          poolSymbols[Math.floor(Math.random() * poolSymbols.length)],
        ]);
      }
    }, gameId === 'supercar' ? 95 : 75);

    const [resp] = await Promise.all([
      onPlay(gameId, String(stake), selectedChoice || undefined),
      new Promise((r) => window.setTimeout(r, gameId === 'supercar' ? 1150 : 950)),
    ]);

    window.clearInterval(animId);

    if (resp.error || !resp.result) {
      setSpinning(false);
      setReelSpinning([false, false, false]);
      setActiveRaceIdx(-1);
      setErrMsg(resp.error || 'تعذر تنفيذ الجولة الآن.');
      return;
    }

    const r = resp.result;

    if (gameId === 'lucky-777') {
      const targetReels: [string, string, string] =
        Array.isArray(r.reels) && r.reels.length === 3
          ? [String(r.reels[0]), String(r.reels[1]), String(r.reels[2])]
          : r.won
            ? [r.outcomeSymbol, r.outcomeSymbol, r.outcomeSymbol]
            : [r.outcomeSymbol, '🍒', '🔔'];

      // Staggered 3-reel stops for authentic slot machine drama
      setReelSymbols((prev) => [targetReels[0], prev[1], prev[2]]);
      setReelSpinning([false, true, true]);
      sfx.tick();
      await new Promise((res) => window.setTimeout(res, 240));
      setReelSymbols((prev) => [targetReels[0], targetReels[1], prev[2]]);
      setReelSpinning([false, false, true]);
      sfx.tick();
      await new Promise((res) => window.setTimeout(res, 260));
      setReelSymbols(targetReels);
      setReelSpinning([false, false, false]);
      setSpinning(false);
      setLastResult(r);
      if (r.won) sfx.win();
      else sfx.tick();
      return;
    }

    setSpinning(false);
    setActiveRaceIdx(-1);
    setLastResult(r);
    if (gameId === 'supercar' && r.outcomeId) {
      setWinningCarId(r.outcomeId);
    }
    if (r.won) {
      setReelSymbols([r.outcomeSymbol, r.outcomeSymbol, r.outcomeSymbol]);
      sfx.win();
    } else {
      setReelSymbols([r.outcomeSymbol, '🎯', poolSymbols[Math.floor(Math.random() * poolSymbols.length)]]);
      sfx.tick();
    }
  };

  return (
    <div
      className={`rounded-3xl border border-[#D4AF37]/40 bg-gradient-to-b ${meta.gradient} p-4 sm:p-5 text-white shadow-[0_20px_60px_rgba(0,0,0,0.65)] ${
        compactModal ? 'max-h-[88vh] overflow-y-auto' : ''
      }`}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#D4AF37]/30 to-[#9A6B16]/40 border border-[#D4AF37]/50 flex items-center justify-center text-2xl shrink-0">
            {meta.icon}
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-black text-[#FDE68A] truncate">
              {config?.nameAr || gameId}
            </h2>
            <p className="text-[11px] text-slate-300 truncate">{isAr ? meta.subtitleAr : meta.subtitleEn}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onExit}
          className="min-h-[40px] px-3 rounded-xl border border-white/15 bg-black/35 text-xs font-bold text-slate-200 hover:bg-white/10 flex items-center gap-1.5 shrink-0"
        >
          {compactModal ? <X className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          {isAr ? 'خروج' : 'Exit'}
        </button>
      </div>

      {/* Player & Balance Strip */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-black/30 px-3 py-2">
        <div className="flex items-center gap-2 min-w-0">
          {profile?.avatarUrl ? (
            <img src={profile.avatarUrl} alt={profile.displayName} className="w-8 h-8 rounded-full object-cover border border-[#D4AF37]/60" />
          ) : (
            <div className="w-8 h-8 rounded-full bg-purple-700/60 border border-[#D4AF37]/60 flex items-center justify-center text-xs font-black">
              {(profile?.displayName || 'ط').slice(0, 1)}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs font-black text-white truncate">{profile?.displayName || (isAr ? 'زائر طفران' : 'Guest')}</p>
            <p className="text-[10px] text-[#D4AF37]">
              {config ? `الحد: ${formatCoins(config.minBet)} – ${formatCoins(config.maxBet)}` : 'كونز ترفيهية افتراضية'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 px-3 py-1.5">
          <Coins className="w-4 h-4 text-[#FDE68A]" />
          <span className="text-xs font-black text-[#FDE68A] tabular-nums" dir="ltr">
            {formatCoins(wallet?.balance || '0')}
          </span>
        </div>
      </div>

      {/* Progressive Jackpot Pool Banner */}
      {gameId === 'jackpot' && (
        <div className="mt-3 rounded-2xl border border-[#FDE68A]/50 bg-gradient-to-r from-[#5B3E07]/80 via-[#381259]/80 to-[#5B3E07]/80 p-3 text-center shadow-[0_0_25px_rgba(212,175,55,0.3)]">
          <p className="text-[11px] font-bold text-[#FDE68A] flex items-center justify-center gap-1">
            <Sparkles className="w-3.5 h-3.5" /> وعاء الجاكبوت التراكمي المشترك
          </p>
          <p className="text-2xl font-black text-white tabular-nums mt-0.5" dir="ltr">
            {formatCoins(serverState?.jackpotPool || '50000000')}
          </p>
          <p className="text-[10px] text-amber-200/80">يزيد تلقائياً مع كل جولة للاعبين · كونز ترفيهية افتراضية</p>
        </div>
      )}

      {/* Bespoke Game Stage */}
      <div className="mt-4 rounded-2xl border border-[#D4AF37]/30 bg-black/40 p-4">
        {(gameId === 'box' || gameId === 'lucky-box') ? (
          <div className="grid grid-cols-3 gap-2.5">
            {[0, 1, 2, 3, 4, 5].map((idx) => {
              const active = selectedBoxIdx === idx && (spinning || lastResult !== null);
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={spinning}
                  onClick={() => handlePlay(idx)}
                  className={`aspect-square rounded-2xl border-2 flex flex-col items-center justify-center gap-1 transition-all active:scale-95 ${
                    active
                      ? 'border-[#FDE68A] bg-gradient-to-b from-[#D4AF37]/30 to-[#9A6B16]/40 shadow-[0_0_22px_rgba(253,230,138,0.45)]'
                      : 'border-white/15 bg-white/5 hover:border-[#D4AF37]/60'
                  }`}
                >
                  <span className={`text-3xl ${active && spinning ? 'animate-bounce' : ''}`}>
                    {active && lastResult && !spinning ? lastResult.outcomeSymbol : gameId === 'lucky-box' ? '🎁' : '📦'}
                  </span>
                  <span className="text-[10px] font-bold text-slate-200">
                    {active && lastResult && !spinning ? (lastResult.won ? `×${lastResult.multiplier}` : 'فارغ') : `صندوق ${idx + 1}`}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (gameId === 'fruit' || gameId === 'delicious') && meta.options ? (
          <div className="space-y-3">
            {/* Round Header + Rules Mini Button */}
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="rounded-lg bg-black/35 border border-[#D4AF37]/30 px-2.5 py-1 font-mono font-black text-[#FDE68A]">
                {isAr ? `الجولة #${1000 + history.length + 1}` : `Round #${1000 + history.length + 1}`}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowRules((v) => !v)}
                  className="h-7 w-7 rounded-full border border-white/20 bg-black/35 text-[11px] font-black text-white hover:bg-white/15"
                  title={isAr ? 'قوانين اللعبة' : 'Rules'}
                >
                  i
                </button>
                <button
                  type="button"
                  onClick={() => setTab('history')}
                  className="h-7 rounded-full border border-white/20 bg-black/35 px-2.5 text-[10px] font-bold text-slate-200 hover:bg-white/15"
                >
                  {isAr ? 'السجل' : 'History'}
                </button>
              </div>
            </div>

            {showRules && (
              <div className="rounded-xl border border-[#D4AF37]/35 bg-black/45 px-3 py-2 text-[11px] text-amber-100 leading-relaxed">
                {gameId === 'fruit'
                  ? (isAr ? 'اختر الفاكهة وقيمة الكونز ثم اضغط تشغيل. عند مطابقة الفاكهة الفائزة تُضرب الجائزة حتى ×40.' : 'Pick a fruit and play for up to ×40.')
                  : (isAr ? 'اختر صنفاً أو اختر لحمة (×3) / خضروات (×2) لربح مضاعف فوري.' : 'Pick an item or meat/veg category.')}
              </div>
            )}

            {/* Recent Winning Symbols Strip with NEW Badge */}
            {history.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto rounded-xl bg-black/30 border border-white/10 px-2.5 py-1.5">
                <span className="text-[10px] font-bold text-slate-300 shrink-0">{isAr ? 'الأخيرة:' : 'Last:'}</span>
                {history.slice(0, 8).map((h, i) => (
                  <span key={h.id} className="relative h-7 w-7 rounded-lg bg-white/8 flex items-center justify-center text-sm shrink-0">
                    {h.outcomeSymbol}
                    {i === 0 && (
                      <span className="absolute -top-1.5 -end-1 rounded bg-rose-500 px-1 text-[7px] font-black text-white">
                        NEW
                      </span>
                    )}
                  </span>
                ))}
              </div>
            )}

            {/* 3x3 Outer Wheel Grid with Center LED Hub */}
            <div className="grid grid-cols-3 gap-2">
              {[0, 1, 2, 3, -1, 4, 5, 6, 7].map((optIdx, cellIdx) => {
                if (optIdx === -1) {
                  return (
                    <div
                      key={cellIdx}
                      className={`rounded-2xl border-2 border-[#FDE68A] flex flex-col items-center justify-center p-2 text-center shadow-[0_0_20px_rgba(253,230,138,0.3)] ${
                        gameId === 'delicious' ? 'bg-gradient-to-b from-[#991B1B] to-[#450A0A]' : 'bg-gradient-to-b from-[#5C3B08] to-[#1E1038]'
                      }`}
                    >
                      <span className="text-[10px] font-black text-[#FDE68A]">
                        {gameId === 'delicious' ? 'Delicious' : 'FRUIT'}
                      </span>
                      <span className={`font-mono text-2xl font-black text-white ${spinning ? 'animate-pulse' : ''}`}>
                        {spinning ? '••' : lastResult ? `${lastResult.outcomeSymbol}` : '20s'}
                      </span>
                      <span className="text-[9px] text-amber-200/90 font-bold">
                        {lastResult ? (lastResult.won ? `×${lastResult.multiplier}` : 'حاول مجدداً') : 'اختر رمزك'}
                      </span>
                    </div>
                  );
                }
                const opt = meta.options![optIdx];
                const isSelected = selectedChoice === opt.id;
                const isWinner = lastResult && !spinning && lastResult.outcomeSymbol === opt.symbol;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={spinning}
                    onClick={() => setSelectedChoice(opt.id)}
                    className={`rounded-2xl border-2 p-2.5 flex flex-col items-center justify-center gap-0.5 transition-all ${
                      isWinner
                        ? 'border-emerald-400 bg-emerald-500/25 scale-105 shadow-[0_0_20px_rgba(52,211,153,0.45)]'
                        : isSelected
                        ? 'border-[#FDE68A] bg-[#D4AF37]/25'
                        : 'border-white/15 bg-black/30 hover:border-[#D4AF37]/60'
                    }`}
                  >
                    <span className="text-2xl">{opt.symbol}</span>
                    <span className="text-[10px] font-bold text-white truncate">{opt.label}</span>
                    <span className="text-[10px] font-mono font-black text-[#FDE68A]">{opt.mult}</span>
                  </button>
                );
              })}
            </div>

            {gameId === 'delicious' && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedChoice('meat')}
                  className={`min-h-[40px] rounded-xl border text-xs font-black transition ${
                    selectedChoice === 'meat'
                      ? 'border-[#FDE68A] bg-gradient-to-l from-[#DC2626] to-[#991B1B] text-white'
                      : 'border-white/15 bg-black/30 text-amber-100'
                  }`}
                >
                  🥩 لحمة (×3)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedChoice('veg')}
                  className={`min-h-[40px] rounded-xl border text-xs font-black transition ${
                    selectedChoice === 'veg'
                      ? 'border-[#FDE68A] bg-gradient-to-l from-[#16A34A] to-[#166534] text-white'
                      : 'border-white/15 bg-black/30 text-emerald-100'
                  }`}
                >
                  🥬 خضروات (×2)
                </button>
              </div>
            )}

            {/* Top 3 Winners Podium Strip */}
            {leaderboard.length > 0 && (
              <div className="rounded-2xl border border-[#D4AF37]/30 bg-black/30 p-2.5 grid grid-cols-3 gap-2 text-center">
                {leaderboard.slice(0, 3).map((w, idx) => (
                  <div key={w.uid} className="rounded-xl bg-white/5 px-1.5 py-2">
                    <div className="text-xs font-black text-[#FDE68A]">#{idx + 1} {idx === 0 ? '👑' : ''}</div>
                    <div className="text-[10px] font-bold text-white truncate">{w.displayName}</div>
                    <div className="text-[9px] font-mono text-emerald-300">{formatCoins(w.totalWon)}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : gameId === 'supercar' && meta.options ? (
          <div className="space-y-3">
            {/* All-cars toggle button */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={spinning}
                onClick={() => setSelectedChoice('any')}
                className={`rounded-xl border px-3 py-1.5 text-[11px] font-black transition ${
                  selectedChoice === 'any'
                    ? 'border-[#FDE68A] bg-gradient-to-l from-[#D4AF37] to-[#B45309] text-[#060504]'
                    : 'border-white/15 bg-white/5 text-slate-200 hover:border-[#D4AF37]/50'
                }`}
              >
                🏁 {isAr ? 'اختر سيارة أو العب على الكل' : 'Play All Cars'}
              </button>
              <span className="rounded-lg border border-emerald-400/35 bg-emerald-950/60 px-2 py-1 font-mono text-[10px] font-black text-emerald-300">
                9 {isAr ? 'مضاعفات' : 'Tiers'}
              </span>
            </div>

            {/* 9 Exact Luxury Multipliers Grid: 2, 5, 8, 10, 20, 30, 50, 88, 100 */}
            <div className="grid grid-cols-3 gap-2">
              {meta.options
                .filter((opt) => opt.id !== 'any')
                .map((opt, idx) => {
                  const isSweep = spinning && activeRaceIdx === idx;
                  const isWin = !spinning && winningCarId === opt.id;
                  const isPicked = selectedChoice === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={spinning}
                      onClick={() => setSelectedChoice(opt.id)}
                      className={`relative overflow-hidden rounded-2xl border-2 px-2 py-2.5 text-center transition-all duration-150 ${
                        isWin
                          ? 'border-[#FDE68A] bg-gradient-to-b from-[#D4AF37]/40 to-[#065F46]/60 scale-[1.04] shadow-[0_0_24px_rgba(253,230,138,0.65)]'
                          : isSweep
                          ? 'border-amber-300 bg-amber-500/30 scale-[1.03] shadow-[0_0_18px_rgba(251,191,36,0.55)]'
                          : isPicked
                          ? 'border-[#FDE68A] bg-[#D4AF37]/20 text-white'
                          : 'border-emerald-500/25 bg-[#092019] hover:border-[#FDE68A]/55'
                      }`}
                    >
                      {isWin && (
                        <span className="absolute top-1 end-1 rounded bg-[#FDE68A] px-1 text-[8px] font-black text-[#060504]">
                          WIN
                        </span>
                      )}
                      <div className="text-2xl leading-none mb-1">{opt.symbol}</div>
                      <div className="text-[10px] font-extrabold text-white truncate">{opt.label}</div>
                      <div className="font-mono text-xs font-black text-[#FDE68A]">{opt.mult}</div>
                    </button>
                  );
                })}
            </div>
          </div>
        ) : gameId === 'lucky-777' ? (
          <div className="space-y-3">
            {/* Luxury Neon-Gold Slot Machine Cabinet */}
            <div
              className={`relative overflow-hidden rounded-3xl border-2 p-4 transition-all ${
                lastResult?.won && !spinning
                  ? 'border-[#FDE68A] bg-gradient-to-b from-[#5C3B08] via-[#2D0E4E] to-[#12061E] shadow-[0_0_38px_rgba(253,230,138,0.55)]'
                  : 'border-[#D4AF37]/65 bg-gradient-to-b from-[#2C1A07] via-[#1B0D2C] to-[#0B0514] shadow-[inset_0_0_30px_rgba(212,175,55,0.2)]'
              }`}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="rounded-full border border-[#FDE68A]/50 bg-[#D4AF37]/20 px-2.5 py-0.5 text-[10px] font-black text-[#FDE68A]">
                  👑 ROYAL SLOTS 777
                </span>
                <span className="text-[10px] font-bold text-amber-200">
                  {spinning ? (isAr ? 'تدور البكرات...' : 'Spinning...') : (isAr ? 'أقصى جائزة ×77' : 'Max ×77')}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 rounded-2xl border border-[#D4AF37]/40 bg-black/65 p-3">
                {reelSymbols.map((sym, i) => (
                  <div
                    key={i}
                    className={`relative h-22 sm:h-24 rounded-2xl border-2 flex items-center justify-center text-4xl sm:text-5xl transition-all duration-200 ${
                      lastResult?.won && !spinning
                        ? 'border-[#FDE68A] bg-gradient-to-b from-[#5B3E07] to-[#23103D] shadow-[0_0_20px_rgba(253,230,138,0.45)]'
                        : reelSpinning[i]
                        ? 'border-[#D4AF37] bg-gradient-to-b from-[#281B09] to-[#0B0614] scale-95 blur-[0.4px]'
                        : 'border-[#D4AF37]/45 bg-gradient-to-b from-[#24133D] to-[#0C0618]'
                    }`}
                  >
                    <span className={reelSpinning[i] ? 'animate-bounce' : ''}>{sym}</span>
                  </div>
                ))}
              </div>

              {/* Paytable Chips */}
              <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                {[
                  { s: '7️⃣', m: '×77' },
                  { s: '💎', m: '×20' },
                  { s: '👑', m: '×12' },
                  { s: '🔔', m: '×6' },
                  { s: '🍒', m: '×3' },
                  { s: '⭐', m: '×2' },
                ].map((pt) => (
                  <span
                    key={pt.m}
                    className="inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/30 bg-black/45 px-2 py-0.5 text-[10px] font-bold text-[#FDE68A]"
                  >
                    <span>{pt.s}</span>
                    <span className="font-mono">{pt.m}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <div className="flex items-center justify-center gap-2.5 w-full">
              {reelSymbols.map((sym, i) => (
                <div
                  key={i}
                  className={`w-20 h-20 sm:w-24 sm:h-24 rounded-2xl border-2 border-[#D4AF37]/50 bg-gradient-to-b from-[#23103D] to-[#0D061A] flex items-center justify-center text-4xl sm:text-5xl shadow-inner ${
                    spinning ? 'animate-pulse scale-95' : ''
                  }`}
                >
                  {sym}
                </div>
              ))}
            </div>
            {meta.options && (
              <div className="grid gap-2 w-full mt-1 grid-cols-2 sm:grid-cols-5">
                {meta.options.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={spinning}
                    onClick={() => setSelectedChoice(opt.id)}
                    className={`rounded-xl border px-2 py-2 text-center transition-all ${
                      selectedChoice === opt.id
                        ? 'border-[#FDE68A] bg-[#D4AF37]/25 text-[#FDE68A]'
                        : 'border-white/10 bg-white/5 text-slate-200 hover:border-white/25'
                    }`}
                  >
                    <div className="text-lg">{opt.symbol}</div>
                    <div className="text-[10px] font-bold truncate">{opt.label}</div>
                    <div className="text-[9px] text-amber-300 font-black">{opt.mult}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Stake Picker */}
        <div className="mt-4">
          <p className="text-[11px] font-bold text-slate-300 mb-2">اختر قيمة اللعب بالكونز:</p>
          <div className="grid grid-cols-4 gap-1.5">
            {STAKE_PRESETS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setStake(amt)}
                className={`min-h-[38px] rounded-xl border text-[11px] font-black transition-all ${
                  stake === amt
                    ? 'border-[#FDE68A] bg-gradient-to-r from-[#D4AF37] to-[#F59E0B] text-[#060504]'
                    : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
              >
                {amt >= 1_000_000 ? `${amt / 1_000_000}M` : `${amt / 1000}K`}
              </button>
            ))}
          </div>
        </div>

        {/* Play Button */}
        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            disabled={spinning || (config ? !config.enabled : false)}
            onClick={() => handlePlay()}
            className="flex-1 min-h-[48px] rounded-2xl bg-gradient-to-r from-[#D4AF37] via-[#FDE68A] to-[#B45309] text-[#060504] font-black text-sm flex items-center justify-center gap-2 shadow-[0_10px_28px_rgba(212,175,55,0.4)] active:scale-[0.98] disabled:opacity-50"
          >
            <Play className="w-4 h-4 fill-current" />
            {spinning ? 'جاري السحب...' : `${meta.actionLabel} (${formatCoins(String(stake))})`}
          </button>
        </div>

        {errMsg && (
          <div className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200 font-bold text-center">
            {errMsg}
          </div>
        )}

        {/* Live Result Card */}
        {lastResult && (
          <div
            className={`mt-3 rounded-2xl border p-3 text-center ${
              lastResult.won
                ? 'border-emerald-400/50 bg-emerald-500/15'
                : 'border-rose-400/40 bg-rose-500/15'
            }`}
          >
            <div className="text-3xl mb-1">{lastResult.outcomeSymbol}</div>
            <p className={`text-sm font-black ${lastResult.won ? 'text-emerald-200' : 'text-rose-200'}`}>
              {lastResult.won ? `🎉 مبروك ${lastResult.displayName}!` : 'حظ أوفر، حاول من جديد'}
            </p>
            <p className="text-xs text-white/90 mt-0.5">{lastResult.outcomeLabel}</p>
            {lastResult.won && (
              <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs font-black">
                <span className="rounded-lg bg-amber-400/20 border border-amber-300/40 px-2.5 py-1 text-[#FDE68A]">
                  +{formatCoins(lastResult.win)} كونز
                </span>
                <span className="rounded-lg bg-purple-500/25 border border-purple-300/40 px-2.5 py-1 text-[#FDE68A]">
                  الترتيب #{lastResult.rank}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Winners Leaderboard & History */}
      <div className="mt-4 rounded-2xl border border-white/10 bg-black/30 p-3">
        <div className="flex gap-2 mb-3">
          <button
            type="button"
            onClick={() => setTab('winners')}
            className={`flex-1 min-h-[36px] rounded-xl text-xs font-black flex items-center justify-center gap-1.5 ${
              tab === 'winners' ? 'bg-[#D4AF37] text-[#060504]' : 'bg-white/5 text-slate-300'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" /> ترتيب الفائزين ({leaderboard.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`flex-1 min-h-[36px] rounded-xl text-xs font-black flex items-center justify-center gap-1.5 ${
              tab === 'history' ? 'bg-[#9A6B16] text-white' : 'bg-white/5 text-slate-300'
            }`}
          >
            <History className="w-3.5 h-3.5" /> سجل النتائج ({history.length})
          </button>
        </div>

        {tab === 'winners' ? (
          leaderboard.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-4 flex items-center justify-center gap-1.5">
              <Users className="w-4 h-4" /> كن أول فائز في لوحة الصدارة لهذه اللعبة!
            </p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {leaderboard.map((entry, idx) => (
                <div key={entry.uid} className="flex items-center justify-between gap-2 rounded-xl bg-white/5 border border-white/10 px-3 py-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-black shrink-0 ${
                      idx === 0 ? 'bg-[#FDE68A] text-[#060504]' : 'bg-purple-800/70 text-white'
                    }`}>
                      {idx === 0 ? <Crown className="w-3.5 h-3.5" /> : idx + 1}
                    </span>
                    {entry.avatarUrl ? (
                      <img src={entry.avatarUrl} alt={entry.displayName} className="w-7 h-7 rounded-full object-cover border border-white/20" />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-purple-700/70 flex items-center justify-center text-[10px] font-black">
                        {entry.displayName.slice(0, 1)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">{entry.displayName}</p>
                      <p className="text-[10px] text-slate-400">{entry.wins} فوز / {entry.rounds} جولة</p>
                    </div>
                  </div>
                  <span className="text-xs font-black text-[#FDE68A] tabular-nums shrink-0" dir="ltr">
                    +{formatCoins(entry.totalWon)}
                  </span>
                </div>
              ))}
            </div>
          )
        ) : history.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-4">لا توجد جولات مسجلة بعد.</p>
        ) : (
          <div className="space-y-1.5 max-h-56 overflow-y-auto">
            {history.map((h) => (
              <div key={h.id} className="flex items-center justify-between gap-2 rounded-xl bg-white/5 border border-white/10 px-3 py-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-lg shrink-0">{h.outcomeSymbol}</span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{h.displayName}</p>
                    <p className="text-[10px] text-slate-400 truncate">{h.outcomeLabel}</p>
                  </div>
                </div>
                <span className={`text-xs font-black tabular-nums shrink-0 ${h.won ? 'text-emerald-300' : 'text-rose-300'}`} dir="ltr">
                  {h.won ? `+${formatCoins(h.win)}` : `-${formatCoins(h.bet)}`}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Mandatory Entertainment Virtual Currency Notice */}
      <p className="mt-3 text-[10px] text-slate-400 text-center">
        جميع ألعاب الحظ في طفران شات للترفيه والتسلية فقط وتستخدم عملات افتراضية (COINS) غير قابلة للسحب النقدي.
      </p>
    </div>
  );
};
