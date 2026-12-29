import React, { useState } from 'react';
import { ArrowRight, Coins, Gamepad2, Gift, Trophy } from 'lucide-react';
import { BRAND_ASSETS, FIND_FRIENDS_PLAYERS, formatCompactCoins } from '../data/catalog';
import { sfx } from '../lib/sound';
import { GreedyCatGame } from './GreedyCatGame';
import { MiniGameArena, type MiniGameHistoryEntry, type MiniGamesServerState } from './games/MiniGameArena';
import { CarromGame } from './games/CarromGame';
import { FruitGame } from './games/FruitGame';
import { CarsGame } from './games/CarsGame';
import type {
  CarromRoomMatch,
  GreedyCatLiveState,
  GreedyCatRoundResult,
  Language,
  NavTab,
  SubView,
  UserProfile,
  WalletSummary,
} from '../types';

export type SelectedGameId =
  | null
  | 'greedy-cat'
  | 'fruit'
  | 'cars'
  | 'lucky-box'
  | 'carrom';

interface GamesHubViewProps {
  lang: Language;
  profile: UserProfile | null;
  wallet: WalletSummary | null;
  liveState: GreedyCatLiveState | null;
  miniGamesState: MiniGamesServerState | null;
  clockOffsetMs: number;
  latestResult: GreedyCatRoundResult | null;
  onPlaceBet: (bets: Record<string, number>, playerName: string) => Promise<{ ok?: boolean; error?: string }>;
  onClearBet: () => Promise<{ ok?: boolean; error?: string }>;
  onSavePlayerName: (playerName: string) => Promise<{ ok?: boolean; error?: string }>;
  onRequestSync: () => void;
  onPlayMiniGame: (gameId: string, bet: string, choice?: string) => Promise<{
    ok?: boolean;
    error?: string;
    result?: MiniGameHistoryEntry & { outcomeId?: string; rawLabel?: string };
  }>;
  onRefreshMiniGames: () => void;
  onSignIn: () => void;
  onOpenSubView?: (view: SubView) => void;
  onNavigateTab?: (tab: NavTab) => void;
  roomId?: string;
  carromMatch?: CarromRoomMatch | null;
  onCarromAction?: (payload: Record<string, unknown>) => void;
  authedFetch?: (url: string, init?: RequestInit) => Promise<Response>;
  onWalletUpdated?: (wallet: WalletSummary) => void;
}

const MINI_GAME_IDS = new Set(['lucky-box']);

export const GamesHubView: React.FC<GamesHubViewProps> = ({
  lang,
  profile,
  wallet,
  liveState,
  miniGamesState,
  clockOffsetMs,
  latestResult,
  onPlaceBet,
  onClearBet,
  onSavePlayerName,
  onRequestSync,
  onPlayMiniGame,
  onRefreshMiniGames,
  onSignIn,
  onOpenSubView,
  onNavigateTab,
  roomId,
  carromMatch,
  onCarromAction,
  authedFetch,
  onWalletUpdated,
}) => {
  const isAr = lang === 'ar';
  const [selected, setSelected] = useState<SelectedGameId>(null);

  if (selected) {
    return (
      <div className="space-y-4">
        <button
          onClick={() => {
            sfx.tap();
            setSelected(null);
          }}
          className="min-h-[40px] inline-flex items-center gap-2 rounded-xl border border-[#6E142C]/20 bg-[#FDF4F6] px-4 text-xs font-extrabold text-[#6E142C] hover:bg-[#F7E5EA] transition"
        >
          <ArrowRight className={`h-4 w-4 ${isAr ? '' : 'rotate-180'}`} />
          {isAr ? 'العودة إلى قائمة الألعاب' : 'Back to Games'}
        </button>

        {selected === 'greedy-cat' && (
          <div className="mx-auto w-full max-w-[400px]">
            <GreedyCatGame
              lang={lang}
              profile={profile}
              wallet={wallet}
              liveState={liveState}
              clockOffsetMs={clockOffsetMs}
              latestResult={latestResult}
              onClose={() => setSelected(null)}
              onPlaceBet={onPlaceBet}
              onClearBet={onClearBet}
              onSavePlayerName={onSavePlayerName}
              onRequestSync={onRequestSync}
              onSignIn={onSignIn}
            />
          </div>
        )}

        {selected === 'fruit' && (
          <div className="mx-auto w-full max-w-[420px]">
            <FruitGame
              lang={lang}
              profile={profile}
              wallet={wallet}
              authedFetch={authedFetch}
              onWalletUpdated={onWalletUpdated}
              onClose={() => setSelected(null)}
              onSignIn={onSignIn}
            />
          </div>
        )}

        {selected === 'cars' && (
          <div className="mx-auto w-full max-w-[450px]">
            <CarsGame
              lang={lang}
              profile={profile}
              wallet={wallet}
              authedFetch={authedFetch}
              onWalletUpdated={onWalletUpdated}
              onClose={() => setSelected(null)}
              onSignIn={onSignIn}
            />
          </div>
        )}

        {MINI_GAME_IDS.has(selected) && (
          <MiniGameArena
            gameId={selected}
            lang={lang}
            profile={profile}
            wallet={wallet}
            serverState={miniGamesState}
            onExit={() => setSelected(null)}
            onPlay={onPlayMiniGame}
            onSignIn={onSignIn}
            onRefreshState={onRefreshMiniGames}
          />
        )}

        {selected === 'carrom' && (
          <CarromGame
            lang={lang}
            roomId={roomId}
            currentUid={profile?.uid}
            activeMatch={carromMatch}
            onCarromAction={onCarromAction}
          />
        )}
      </div>
    );
  }

  const boardGames: Array<{
    id: 'greedy-cat' | 'fruit' | 'cars' | 'carrom';
    titleAr: string;
    titleEn: string;
    modeAr: string;
    modeEn: string;
    descAr: string;
    descEn: string;
    image: string;
    playersOnline: string;
    featured?: boolean;
  }> = [
    {
      id: 'cars',
      titleAr: 'السيارات (CARS)',
      titleEn: 'CARS (SUPERCAR)',
      modeAr: 'طاولة دائرية خضراء · 10 سيارات حتى X100',
      modeEn: 'Circular Table · 10 Cars up to X100',
      descAr: 'مرسيدس X2، BMW X5، بوغاتي X8، لامبورغيني X18، فيراري X66، بورش X50، رولز رويس X100، بنتلي X88، لاند روفر X30، مايباخ X20.',
      descEn: 'Mercedes X2, BMW X5, Bugatti X8, Lamborghini X18, Ferrari X66, Porsche X50, Rolls-Royce X100, Bentley X88, Land Rover X30 & Maybach X20.',
      image: '/assets/aistudio/IMG-20261225-WA0292_5bd574a9.jpg',
      playersOnline: '83,410',
      featured: true,
    },
    {
      id: 'fruit',
      titleAr: 'Fruit — لعبة الفواكه',
      titleEn: 'Fruit Arcade',
      modeAr: 'شرائح 1K–10M · 8 فواكه + نتيجة',
      modeEn: '1K–10M · 8 Fruits + Result',
      descAr: '🍎 التفاح، 🍐 الكمثرى، 🍉 البطيخ، 🍋 الليمون، 🍇 العنب، 🍓 الفراولة، 🥝 الكيوي، 🍒 الكرز حتى ×45 مع خصم بعد التأكيد فقط.',
      descEn: 'Apple, Pear, Watermelon, Lemon, Grapes, Strawberry, Kiwi & Cherry up to ×45 — deducted only on confirm.',
      image: '/assets/aistudio/IMG-20261225-WA9787_25532c85.jpg',
      playersOnline: '64,920',
      featured: true,
    },
    {
      id: 'greedy-cat',
      titleAr: 'القط الجشع (8 خيارات)',
      titleEn: 'Greedy Cat (8 Items)',
      modeAr: 'شرائح 1K–10M · كل الخيارات متاحة',
      modeEn: '1K–10M · All 8 open',
      descAr: 'خروف ×100، سمك ×25، بقر ×15، جمبري ×10 والخضروات ×5 — جميعها متاحة في كل جولة.',
      descEn: 'Sheep ×100, Fish ×25, Cow ×15, Shrimp ×10 & veggies ×5 — all open every round.',
      image: BRAND_ASSETS.gameGreedyCat,
      playersOnline: '71,286',
      featured: true,
    },
    {
      id: 'carrom',
      titleAr: 'الكيرم الجماعي (2 / 4 لاعبين)',
      titleEn: 'Multiplayer Carrom (2 / 4P)',
      modeAr: 'جماعي داخل الغرف أو ضد الذكاء',
      modeEn: 'Room 2P/4P or vs Bot',
      descAr: 'طاولة كيرم خشبية بفيزياء واقعية ولعب مباشر مع 2 أو 4 لاعبين داخل الغرفة.',
      descEn: 'Physics Carrom board supporting 2 or 4 players inside live rooms.',
      image: BRAND_ASSETS.gameCarrom,
      playersOnline: '24,812',
    },
  ];

  const miniGamesCards: Array<{
    id: 'lucky-box';
    titleAr: string;
    emoji: string;
    badge: string;
    grad: string;
  }> = [
    { id: 'lucky-box', titleAr: 'صندوق الحظ', emoji: '🎁', badge: '×30', grad: 'from-[#6E142C] to-[#9D2459]' },
  ];

  const lastWinnerName = liveState?.lastResult?.rankings?.[0]?.displayName || 'طفران';
  const lastWinnerEmoji = liveState?.lastResult?.emoji || '🏆';

  return (
    <div className="space-y-6 pb-8">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={() => onNavigateTab?.('activities')}
            className="min-h-[42px] inline-flex items-center gap-2 rounded-2xl border border-[#6E142C]/25 bg-[#FDF4F6] px-3.5 text-xs font-extrabold text-[#6E142C] hover:bg-[#F7E5EA] transition shrink-0"
          >
            <Gift className="h-4 w-4 text-[#8A5B09]" />
            {isAr ? 'المهام' : 'Tasks'}
          </button>

          <div className="rounded-full border border-[#EADFE2] bg-[#FBF8F9] px-3.5 py-2 flex items-center gap-2 text-xs min-w-0">
            <Trophy className="h-3.5 w-3.5 text-[#C89222] shrink-0" />
            <span className="text-[#1E1115] font-bold truncate">
              {isAr ? `فاز ${lastWinnerName} ${lastWinnerEmoji}` : `${lastWinnerName} won ${lastWinnerEmoji}`}
            </span>
          </div>
        </div>

        <button
          onClick={() => onOpenSubView?.('wallet')}
          className="min-h-[40px] inline-flex items-center gap-2 rounded-full border border-[#C89222]/45 bg-[#FFF7E2] px-4 text-xs font-mono font-extrabold text-[#8A5B09] hover:brightness-98 transition"
        >
          <Coins className="h-4 w-4 text-[#C89222]" />
          {wallet ? formatCompactCoins(wallet.balance) : '0'}
          <span className="h-5 w-5 rounded-full bg-[#6E142C] text-[#FFE28A] flex items-center justify-center text-xs font-black">+</span>
        </button>
      </div>

      {/* Heading */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-[#6E142C] text-[#FFE28A] flex items-center justify-center shrink-0 shadow-sm">
            <Gamepad2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-[#1E1115]">
              {isAr ? 'مركز ألعاب طفران شات' : 'Tafran Games Hub'}
            </h1>
            <p className="text-[11px] sm:text-xs text-[#6A4F58]">
              {isAr
                ? 'ألعاب مباشرة: السيارات (CARS)، Fruit، القط الجشع (20ث)، الكيرم الجماعي، وصندوق الحظ'
                : 'Live games: CARS, Fruit, Greedy Cat (20s), Carrom, and Lucky Box'}
            </p>
          </div>
        </div>
        {miniGamesState?.jackpotPool && (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#C89222]/45 bg-[#6E142C] px-3.5 py-1.5 text-[11px] font-mono font-black text-[#FFE28A] shadow-sm">
            🏆 JACKPOT {formatCompactCoins(miniGamesState.jackpotPool)}
          </div>
        )}
      </div>

      {/* Top Flagship Arcade Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {[
          {
            id: 'cars' as const,
            titleAr: 'السيارات CARS',
            subAr: '10 شعارات · حتى X100',
            count: '83,410',
            emoji: '🚘',
            thumb: '/assets/aistudio/IMG-20261225-WA0292_5bd574a9.jpg',
            bg: 'from-[#0E5C2E] via-[#7F1D1D] to-[#042111]',
          },
          {
            id: 'fruit' as const,
            titleAr: 'Fruit',
            subAr: '8 فواكه · حتى ×45',
            count: '64,920',
            emoji: '🍓',
            thumb: '/assets/aistudio/IMG-20261225-WA9787_25532c85.jpg',
            bg: 'from-[#9333EA] via-[#6B21A8] to-[#3B0764]',
          },
          {
            id: 'greedy-cat' as const,
            titleAr: 'القط الجشع (8 خيارات)',
            subAr: 'خروف ×100 · شرائح 1K–10M',
            count: '71,286',
            emoji: '🐱',
            bg: 'from-[#2580E4] via-[#46A4F2] to-[#1D4ED8]',
          },
          {
            id: 'carrom' as const,
            titleAr: 'الكيرم الجماعي',
            subAr: '2 أو 4 لاعبين بالغرفة',
            count: '24,812',
            emoji: '🎯',
            bg: 'from-[#B45309] via-[#D97706] to-[#78350F]',
          },
          {
            id: 'lucky-box' as const,
            titleAr: 'صندوق الحظ',
            subAr: 'مضاعفات فورية ×30',
            count: '48,302',
            emoji: '🎁',
            bg: 'from-[#7A1832] via-[#9D2459] to-[#4A0B1C]',
          },
        ].map((hero) => (
          <button
            key={hero.id}
            onClick={() => {
              sfx.tap();
              setSelected(hero.id);
            }}
            className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${hero.bg} p-3 text-start flex items-center justify-between gap-2 min-h-[82px] border border-[#FFE28A]/35 hover:brightness-110 active:scale-[0.98] transition shadow-md`}
          >
            <div className="space-y-0.5 min-w-0 z-10">
              <p className="text-sm sm:text-base font-black text-white truncate">{hero.titleAr}</p>
              <p className="text-[10px] font-bold text-white/90 truncate">{hero.subAr}</p>
              <p className="font-mono text-[10px] font-black text-[#FFE28A]">🎮 {hero.count}</p>
            </div>
            {hero.thumb ? (
              <img
                src={hero.thumb}
                alt={hero.titleAr}
                className="h-12 w-12 rounded-xl object-cover border border-[#FFE28A]/70 shadow-md shrink-0"
              />
            ) : (
              <span className="text-3xl sm:text-4xl drop-shadow-lg shrink-0">{hero.emoji}</span>
            )}
          </button>
        ))}
      </div>

      {/* Vibrant Instant COINS & Jackpot Arcade Grid */}
      <div className="space-y-2.5">
        <h2 className="text-sm font-extrabold text-[#6E142C]">
          {isAr ? 'ألعاب الكونز والجوائز الفورية' : 'Instant COINS & Jackpot Games'}
        </h2>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
          {miniGamesCards.map((mg) => {
            const cfg = miniGamesState?.gameConfigs?.find((c) => c.id === mg.id);
            const disabled = cfg ? !cfg.enabled : false;
            return (
              <button
                key={mg.id}
                onClick={() => {
                  sfx.tap();
                  setSelected(mg.id);
                }}
                className={`group rounded-3xl border border-[#C89222]/35 bg-gradient-to-br ${mg.grad} p-3.5 text-center space-y-1.5 hover:brightness-110 hover:-translate-y-0.5 active:scale-[0.97] transition shadow-sm ${
                  disabled ? 'opacity-50' : ''
                }`}
              >
                <div className="flex items-center justify-between text-[9px] font-black">
                  <span className="text-[#FFE28A]">{mg.badge}</span>
                  <span className={disabled ? 'text-rose-200' : 'text-emerald-200'}>
                    {disabled ? 'مغلقة' : 'مباشر'}
                  </span>
                </div>
                <div className="text-3xl sm:text-4xl transition-transform group-hover:scale-110">{mg.emoji}</div>
                <p className="text-xs sm:text-sm font-extrabold text-white truncate">{cfg?.nameAr || mg.titleAr}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Featured Live & Board Games */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {boardGames.map((g) => (
          <button
            key={g.id}
            onClick={() => {
              sfx.tap();
              setSelected(g.id);
            }}
            className={`group overflow-hidden rounded-3xl border bg-white text-start transition hover:-translate-y-0.5 shadow-[0_4px_18px_rgba(110,20,44,0.08)] ${
              g.featured ? 'border-[#6E142C]/35 hover:border-[#6E142C]' : 'border-[#EADFE2] hover:border-[#6E142C]/45'
            }`}
          >
            <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#FDF4F6]">
              <img
                src={g.image}
                alt={isAr ? g.titleAr : g.titleEn}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#3A0816]/85 via-transparent to-transparent" />
              <div className="absolute top-3 end-3 rounded-full bg-[#3A0816]/75 backdrop-blur px-2.5 py-1 text-[11px] font-mono font-bold text-white">
                🎮 {g.playersOnline}
              </div>
              <div className="absolute bottom-3 inset-x-4 text-xs text-[#FFE28A] font-bold">
                {isAr ? g.modeAr : g.modeEn}
              </div>
            </div>

            <div className="p-5 space-y-2">
              <h2 className="text-lg font-extrabold text-[#1E1115]">
                {isAr ? g.titleAr : g.titleEn}
              </h2>
              <p className="text-xs text-[#6A4F58] leading-relaxed">
                {isAr ? g.descAr : g.descEn}
              </p>
              <div className="pt-3 border-t border-[#F0E8EB] flex items-center justify-between text-xs">
                <span className="text-[#6A4F58] font-semibold">{isAr ? 'جاهزة للعب الآن' : 'Ready to play'}</span>
                <span className="font-black text-[#6E142C] group-hover:text-[#9D2459] transition">
                  {isAr ? 'العب الآن' : 'Play Now'}
                </span>
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Virtual Entertainment Currency Notice */}
      <div className="rounded-2xl border border-[#EADFE2] bg-[#FBF8F9] px-4 py-3 text-center text-[11px] font-semibold text-[#5E464E]">
        جميع الألعاب في طفران شات Tafran Chat مخصصة للترفيه والتسلية فقط وتستخدم عملات كونز افتراضية غير قابلة للسحب النقدي — بدون أي نظام تارجت.
      </div>

      {/* Find Friends */}
      <div className="space-y-3">
        <h2 className="text-base font-extrabold text-[#1E1115]">
          {isAr ? 'البحث عن أصدقاء للعب' : 'Find Friends to Play'}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {FIND_FRIENDS_PLAYERS.map((pl) => (
            <div
              key={pl.id}
              className="rounded-2xl border border-[#EADFE2] bg-white p-3.5 flex items-center justify-between gap-3 shadow-xs"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-12 w-12 rounded-full bg-[#FDF4F6] ring-2 ring-[#6E142C]/25 flex items-center justify-center text-2xl shrink-0">
                  {pl.avatarEmoji}
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-extrabold text-[#1E1115] truncate">{pl.name}</span>
                    <span className="text-sm">{pl.flag}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                    <span className="rounded-md bg-[#FDF4F6] text-[#6E142C] px-1.5 py-0.5">Lv.{pl.gameLevel}</span>
                    <span className="rounded-md bg-[#FFF7E2] text-[#8A5B09] px-1.5 py-0.5">VIP{Math.min(5, Math.max(1, pl.svip))}</span>
                    <span className={`rounded-md px-1.5 py-0.5 ${pl.gender === '♀' ? 'bg-pink-50 text-pink-700' : 'bg-sky-50 text-sky-700'}`}>
                      {pl.gender} {pl.age}
                    </span>
                  </div>
                </div>
              </div>
              <button
                onClick={() => onOpenSubView?.('messages')}
                className="shrink-0 rounded-xl border border-[#6E142C]/25 bg-[#FDF4F6] px-2.5 py-1.5 text-[10px] font-black text-[#6E142C] hover:bg-[#F7E5EA] transition"
              >
                {pl.game}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
