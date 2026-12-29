import type {
  AristocracyTier,
  EntranceEffectItem,
  EventRecord,
  FamilyGroup,
  GiftItem,
  GreedyCatItem,
  MedalItem,
  SvipTierConfig,
  VipTierConfig,
  VoiceEffectMode,
} from '../types';

export const BRAND_ASSETS = {
  logo: '/assets/aistudio/IMG-20261222-WA3324_7656c66a.jpg',
  heroLounge: '/src/assets/images/hero_royal_lounge_1797670851411.jpg',
  palaceBg: '/src/assets/images/room_palace_bg_1797670851053.jpg',
  desertBg: '/src/assets/images/room_vip_desert_1797670851602.jpg',
  oudMusicBg: '/src/assets/images/room_oud_music_1797681184519.jpg',
  vipClubBg: '/src/assets/images/room_vip_club_1797681184500.jpg',
  giftLion: '/src/assets/images/gift_royal_lion_1797670851651.jpg',
  giftJet: '/src/assets/images/gift_luxury_jet_1797670851609.jpg',
  gameGreedyCat: '/src/assets/images/game_greedy_cat_1797681183533.jpg',
  gameCarrom: '/src/assets/images/game_carrom_board_1797681182383.jpg',
  gameDomino: '/src/assets/images/game_domino_tiles_1797681181907.jpg',
  gameJackaroo: '/src/assets/images/game_jackaroo_board_1797681183156.jpg',
} as const;

export const ROOM_COVER_FALLBACKS: readonly string[] = [
  BRAND_ASSETS.heroLounge,
  BRAND_ASSETS.oudMusicBg,
  BRAND_ASSETS.palaceBg,
  BRAND_ASSETS.desertBg,
  BRAND_ASSETS.vipClubBg,
  BRAND_ASSETS.gameGreedyCat,
];

export function getRoomCoverImage(room: {
  id: string;
  customImageUrl?: string;
  category?: string;
  theme?: string;
}): string {
  if (room.customImageUrl && room.customImageUrl.trim()) return room.customImageUrl;
  if (room.category === 'games') return BRAND_ASSETS.gameGreedyCat;
  if (room.category === 'agency') return BRAND_ASSETS.vipClubBg;
  if (room.theme === 'palace') return BRAND_ASSETS.oudMusicBg;
  if (room.theme === 'desert') return BRAND_ASSETS.desertBg;
  if (room.theme === 'royal') return BRAND_ASSETS.heroLounge;
  let hash = 0;
  for (let i = 0; i < room.id.length; i++) hash = (hash * 31 + room.id.charCodeAt(i)) >>> 0;
  return ROOM_COVER_FALLBACKS[hash % ROOM_COVER_FALLBACKS.length];
}

export const MIN_RECHARGE_AMOUNT = 100_000_000; // 100 Million COINS minimum

export const ROOM_THEMES = {
  royal: {
    id: 'royal' as const,
    nameAr: 'ملكي بنفسجي',
    nameEn: 'Royal Purple',
    swatchHex: '#7C3AED',
    bgImage: BRAND_ASSETS.heroLounge,
    overlayClass: 'from-[#160A2B]/85 via-[#210D40]/72 to-[#09060E]/92',
  },
  palace: {
    id: 'palace' as const,
    nameAr: 'قصر أوركيد',
    nameEn: 'Orchid Palace',
    swatchHex: '#A855F7',
    bgImage: BRAND_ASSETS.palaceBg,
    overlayClass: 'from-[#1D0B30]/82 via-[#2B1045]/68 to-[#0B0612]/92',
  },
  gold: {
    id: 'gold' as const,
    nameAr: 'ذهبي فخم',
    nameEn: 'Imperial Gold',
    swatchHex: '#D4AF37',
    bgImage: '',
    overlayClass: 'from-[#2A1D06] via-[#1B1206] to-[#0A0703]',
  },
  sapphire: {
    id: 'sapphire' as const,
    nameAr: 'أزرق ياقوتي',
    nameEn: 'Sapphire Blue',
    swatchHex: '#0EA5E9',
    bgImage: '',
    overlayClass: 'from-[#061A2E] via-[#0B2542] to-[#040B14]',
  },
  emerald: {
    id: 'emerald' as const,
    nameAr: 'زمردي فاخر',
    nameEn: 'Emerald Lounge',
    swatchHex: '#10B981',
    bgImage: '',
    overlayClass: 'from-[#04231A] via-[#062E22] to-[#030D0A]',
  },
  crimson: {
    id: 'crimson' as const,
    nameAr: 'أحمر مخملي',
    nameEn: 'Crimson Velvet',
    swatchHex: '#E11D48',
    bgImage: '',
    overlayClass: 'from-[#2B0714] via-[#3A0A1B] to-[#0D0307]',
  },
  desert: {
    id: 'desert' as const,
    nameAr: 'ليالي الصحراء',
    nameEn: 'Desert Amber',
    swatchHex: '#D97706',
    bgImage: BRAND_ASSETS.desertBg,
    overlayClass: 'from-[#231407]/82 via-[#1E100A]/72 to-[#09060E]/92',
  },
  midnight: {
    id: 'midnight' as const,
    nameAr: 'نيون سماوي',
    nameEn: 'Midnight Indigo',
    swatchHex: '#4F46E5',
    bgImage: '',
    overlayClass: 'from-[#0B0D2C] via-[#131542] to-[#060714]',
  },
  obsidian: {
    id: 'obsidian' as const,
    nameAr: 'أسود كلاسيكي',
    nameEn: 'Classic Obsidian',
    swatchHex: '#27272A',
    bgImage: '',
    overlayClass: 'from-[#141219] via-[#09060E] to-[#050408]',
  },
};

export const VOICE_EFFECTS: Array<{ id: VoiceEffectMode; nameAr: string; nameEn: string; descAr: string }> = [
  { id: 'normal', nameAr: 'طبيعي', nameEn: 'Normal', descAr: 'صوت نقي بدون تعديل' },
  { id: 'echo', nameAr: 'صدى استوديو', nameEn: 'Studio Echo', descAr: 'صدى احترافي للغناء والسوالف' },
  { id: 'deep', nameAr: 'صوت غليظ / عميق', nameEn: 'Deep Voice', descAr: 'تضخيم وإحساس إذاعي فخم' },
  { id: 'bright', nameAr: 'صوت رفيع / حاد', nameEn: 'High Pitch', descAr: 'نبرة عالية ومميزة' },
  { id: 'man', nameAr: 'صوت رجل', nameEn: 'Man Voice', descAr: 'نبرة ذكورية عميقة وواضحة' },
  { id: 'child', nameAr: 'صوت طفل', nameEn: 'Child Voice', descAr: 'نبرة خفيفة ومرحة للأطفال' },
  { id: 'cartoon', nameAr: 'كرتوني / مضحك', nameEn: 'Cartoon', descAr: 'تأثير مضحك وترفيهي' },
  { id: 'robot', nameAr: 'روبوت / فضائي', nameEn: 'Robot', descAr: 'مؤثر مستقبلي مرح' },
  { id: 'radio', nameAr: 'راديو / كلاسيك', nameEn: 'Radio', descAr: 'تأثير بث إذاعي قديم' },
];

export const ROOM_MUSIC_TRACKS = [
  { id: 'lounge-oud', nameAr: 'سهرة عود ليلية هادئة', nameEn: 'Calm Night Oud Lounge', bpm: 78 },
  { id: 'royal-beat', nameAr: 'إيقاع طفران الملكي', nameEn: 'Tafran Royal Beat', bpm: 108 },
  { id: 'desert-chill', nameAr: 'نسيم الصحراء والنجوم', nameEn: 'Starry Desert Chill', bpm: 86 },
  { id: 'party-gold', nameAr: 'إيقاع الحفلات الذهبي', nameEn: 'Golden Party Groove', bpm: 122 },
] as const;

export const AVATAR_FRAMES = [
  { id: 'none', nameAr: 'بدون إطار', nameEn: 'No Frame', ringClass: 'ring-1 ring-slate-600/40' },
  { id: 'vip-1-bronze', nameAr: 'إطار VIP 1 البرونزي', nameEn: 'VIP 1 Bronze Frame', ringClass: 'ring-2 ring-[#D97742] shadow-[0_0_20px_rgba(217,119,66,0.65)]' },
  { id: 'vip-2-sapphire', nameAr: 'إطار VIP 2 الأزرق الفضي', nameEn: 'VIP 2 Sapphire Frame', ringClass: 'ring-2 ring-[#3B82F6] shadow-[0_0_22px_rgba(59,130,246,0.7)]' },
  { id: 'vip-3-emerald', nameAr: 'إطار VIP 3 الزمردي', nameEn: 'VIP 3 Emerald Frame', ringClass: 'ring-2 ring-[#10B981] shadow-[0_0_24px_rgba(16,185,129,0.72)]' },
  { id: 'vip-4-gold', nameAr: 'إطار VIP 4 الذهبي الملكي', nameEn: 'VIP 4 Gold Frame', ringClass: 'ring-3 ring-[#F59E0B] shadow-[0_0_26px_rgba(245,158,11,0.82)]' },
  { id: 'vip-5-crimson', nameAr: 'إطار VIP 5 الأسد الملكي', nameEn: 'VIP 5 Crimson Lion', ringClass: 'ring-3 ring-[#DC2626] shadow-[0_0_30px_rgba(220,38,38,0.88)]' },
  { id: 'royal-purple', nameAr: 'إطار الجمشت', nameEn: 'Royal Amethyst', ringClass: 'ring-2 ring-purple-500 shadow-[0_0_18px_rgba(147,51,234,0.55)]' },
  { id: 'gold-crown', nameAr: 'إطار التاج الذهبي', nameEn: 'Royal Gold', ringClass: 'ring-2 ring-amber-400 shadow-[0_0_20px_rgba(212,175,55,0.6)]' },
] as const;

export const ENTRANCE_EFFECTS: EntranceEffectItem[] = [
  { id: 'none', nameAr: 'دخول عادي', nameEn: 'Standard', taglineAr: 'انضمام هادئ للغرفة', taglineEn: 'Quiet join', accentHex: '#94A3B8', secondaryHex: '#475569' },
  { id: 'vip-1-entry', nameAr: 'دخولية VIP 1 – الغزال البرونزي', nameEn: 'VIP 1 Bronze Stag Entry', taglineAr: 'شريط دخول برونزي فاخر باسمك', taglineEn: 'Bronze stag entrance ribbon', accentHex: '#D97742', secondaryHex: '#5B2A14', imageUrl: '/assets/vip/vip1.jpg' },
  { id: 'vip-2-entry', nameAr: 'دخولية VIP 2 – الذئب الأزرق', nameEn: 'VIP 2 Sapphire Wolf Entry', taglineAr: 'موكب فضي أزرق يضيء الغرفة', taglineEn: 'Sapphire wolf arrival', accentHex: '#60A5FA', secondaryHex: '#1E3A8A', imageUrl: '/assets/vip/vip2.jpg' },
  { id: 'vip-3-entry', nameAr: 'دخولية VIP 3 – الصقر الزمردي', nameEn: 'VIP 3 Emerald Eagle Entry', taglineAr: 'هالة زمردية مهيبة عند دخولك', taglineEn: 'Emerald eagle arrival', accentHex: '#34D399', secondaryHex: '#064E3B', imageUrl: '/assets/vip/vip3.jpg' },
  { id: 'vip-4-entry', nameAr: 'دخولية VIP 4 – النمر الذهبي', nameEn: 'VIP 4 Golden Tiger Entry', taglineAr: 'موكب ذهبي ملكي يخطف الأنظار', taglineEn: 'Imperial golden tiger arrival', accentHex: '#FBBF24', secondaryHex: '#78350F', imageUrl: '/assets/vip/vip4.jpg' },
  { id: 'vip-5-entry', nameAr: 'دخولية VIP 5 – الأسد الملكي', nameEn: 'VIP 5 Crimson Lion Entry', taglineAr: 'أقوى دخولية أسطورية مع بث عالمي', taglineEn: 'Supreme crimson lion arrival', accentHex: '#F87171', secondaryHex: '#7F1D1D', imageUrl: '/assets/vip/vip5.jpg' },
];

export interface VipThemeVisual {
  level: number;
  labelShort: string;
  animalAr: string;
  animalEn: string;
  priceCoins: number;
  dailyCoins: number;
  crestImage: string;
  primaryHex: string;
  secondaryHex: string;
  borderHex: string;
  glowRgba: string;
  bgPage: string;
  bgPanel: string;
  bgTile: string;
  badgeGrad: string;
  bubbleGrad: string;
  ribbonGrad: string;
  textAccent: string;
  perksKeys: VipPerkKey[];
}

export type VipPerkKey =
  | 'icon'
  | 'headframe'
  | 'entrance'
  | 'bubble'
  | 'namecard'
  | 'daily_coins'
  | 'anti_mute'
  | 'stealth_entry'
  | 'hide_rank'
  | 'anti_kick'
  | 'global_broadcast';

export interface VipPerkMeta {
  key: VipPerkKey;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  orderLabel?: string;
}

export const VIP_PERKS_META: Record<VipPerkKey, VipPerkMeta> = {
  icon: {
    key: 'icon',
    titleAr: 'أيقونة VIP',
    titleEn: 'VIP Badge',
    descAr: 'شارة VIP ملكية لامعة تظهر بجانب اسمك في الغرف والرسائل واللحظات وملفك الشخصي.',
    descEn: 'Exclusive VIP badge displayed beside your name everywhere.',
  },
  headframe: {
    key: 'headframe',
    titleAr: 'غطاء رأس',
    titleEn: 'Avatar Frame',
    descAr: 'إطار صورة رمزية مجسّم وفريد يتوهج حول صورتك على المايك وفي قائمة المتصلين.',
    descEn: 'Ornate metallic avatar frame glowing on voice seats and profiles.',
  },
  entrance: {
    key: 'entrance',
    titleAr: 'عرض الدخول',
    titleEn: 'Entrance Effect',
    descAr: 'شريط دخولية ملكي متحرك يُعلن حضورك الفخم فور دخولك أي غرفة صوتية.',
    descEn: 'Animated entrance ribbon announcing your arrival in rooms.',
  },
  bubble: {
    key: 'bubble',
    titleAr: 'فقاعة الدردشة',
    titleEn: 'Chat Bubble',
    descAr: 'فقاعة رسائل فاخرة بلون مستواك تميّز كلماتك داخل دردشة الغرفة الصوتية.',
    descEn: 'Signature chat bubble styling inside live voice rooms.',
  },
  namecard: {
    key: 'namecard',
    titleAr: 'بطاقة التعريف الفاخرة',
    titleEn: 'Profile Nameplate',
    descAr: 'تصميم خاص لبطاقة ملفك الشخصي ولوحة التعريف الخاصة بك عند فتح بروفايلك.',
    descEn: 'Exclusive ornate profile nameplate border and crest.',
  },
  daily_coins: {
    key: 'daily_coins',
    titleAr: 'عملات يومية',
    titleEn: 'Daily Coins',
    descAr: 'مكافأة عملات يومية مجانية إضافية يمكنك استلامها كل 24 ساعة طوال فترة الاشتراك.',
    descEn: 'Bonus daily coins claimable every 24 hours while VIP is active.',
    orderLabel: '١.',
  },
  anti_mute: {
    key: 'anti_mute',
    titleAr: 'حماية من الكتم',
    titleEn: 'Anti-Mute Shield',
    descAr: 'درع حماية خاص يمنع الكتم العشوائي في الغرف العامة ويمنحك أولوية التحدث.',
    descEn: 'Protection against random muting in public voice rooms.',
    orderLabel: '٢.',
  },
  stealth_entry: {
    key: 'stealth_entry',
    titleAr: 'دخول غير مرئي',
    titleEn: 'Stealth Entry',
    descAr: 'إمكانية دخول الغرف الصوتية بهدوء وخصوصية تامة بدون تنبيه دخول عام.',
    descEn: 'Join rooms quietly in private mode without entrance alerts.',
    orderLabel: '٣.',
  },
  hide_rank: {
    key: 'hide_rank',
    titleAr: 'إخفاء في الترتيب',
    titleEn: 'Hide in Rankings',
    descAr: 'ميزة إخفاء هويتك في قوائم المتصدرين والداعمين متى أردت خصوصية أعلى.',
    descEn: 'Option to appear anonymously in public leaderboards.',
    orderLabel: '٤.',
  },
  anti_kick: {
    key: 'anti_kick',
    titleAr: 'حماية من الإخراج',
    titleEn: 'Anti-Kick Guard',
    descAr: 'حصانة ملكية ضد الطرد العشوائي من المشرفين في الغرف العامة.',
    descEn: 'Royal immunity from casual kicks by room moderators.',
    orderLabel: '٥.',
  },
  global_broadcast: {
    key: 'global_broadcast',
    titleAr: 'بث عالمي',
    titleEn: 'Global Broadcast',
    descAr: 'صلاحية إرسال شريط إعلان عالمي يظهر لجميع الغرف الصوتية في طفران شات.',
    descEn: 'Send a gleaming announcement across every room in Tafran Chat.',
    orderLabel: '٦.',
  },
};

export const VIP_THEMES_1_5: VipThemeVisual[] = [
  {
    level: 1,
    labelShort: 'VIP1',
    animalAr: 'الغزال البرونزي',
    animalEn: 'Bronze Stag',
    priceCoins: 100_000,
    dailyCoins: 25_000,
    crestImage: '/assets/vip/vip1.jpg',
    primaryHex: '#E09153',
    secondaryHex: '#8C4523',
    borderHex: '#C97B4A',
    glowRgba: 'rgba(217,119,66,0.42)',
    bgPage: 'from-[#2A150B] via-[#130907] to-[#0B0605]',
    bgPanel: 'from-[#2B170E]/95 to-[#160B07]/95',
    bgTile: 'from-[#3D2215]/90 to-[#1D0F09]/95',
    badgeGrad: 'from-[#7A3B1E] via-[#C6743D] to-[#522410]',
    bubbleGrad: 'from-[#B56A43]/90 via-[#8E4728]/85 to-[#4D2212]/90',
    ribbonGrad: 'from-[#4A1F10] via-[#A9572E] to-[#3B170A]',
    textAccent: '#F7C99E',
    perksKeys: ['icon', 'headframe', 'entrance', 'bubble', 'namecard', 'daily_coins'],
  },
  {
    level: 2,
    labelShort: 'VIP2',
    animalAr: 'الذئب الأزرق الفضي',
    animalEn: 'Sapphire Wolf',
    priceCoins: 250_000,
    dailyCoins: 75_000,
    crestImage: '/assets/vip/vip2.jpg',
    primaryHex: '#60A5FA',
    secondaryHex: '#1D4ED8',
    borderHex: '#93C5FD',
    glowRgba: 'rgba(59,130,246,0.46)',
    bgPage: 'from-[#0A1F4A] via-[#070E22] to-[#050812]',
    bgPanel: 'from-[#0E2046]/95 to-[#071028]/95',
    bgTile: 'from-[#163168]/90 to-[#0B1836]/95',
    badgeGrad: 'from-[#1E3A8A] via-[#3B82F6] to-[#0F2459]',
    bubbleGrad: 'from-[#3B82F6]/90 via-[#1D4ED8]/85 to-[#0F1F4C]/90',
    ribbonGrad: 'from-[#0F2459] via-[#2563EB] to-[#0A183B]',
    textAccent: '#BFDBFE',
    perksKeys: ['icon', 'headframe', 'entrance', 'bubble', 'namecard', 'daily_coins'],
  },
  {
    level: 3,
    labelShort: 'VIP3',
    animalAr: 'الصقر الزمردي',
    animalEn: 'Emerald Eagle',
    priceCoins: 1_000_000,
    dailyCoins: 200_000,
    crestImage: '/assets/vip/vip3.jpg',
    primaryHex: '#34D399',
    secondaryHex: '#047857',
    borderHex: '#6EE7B7',
    glowRgba: 'rgba(16,185,129,0.46)',
    bgPage: 'from-[#063623] via-[#051811] to-[#040B08]',
    bgPanel: 'from-[#0A3021]/95 to-[#061810]/95',
    bgTile: 'from-[#104A33]/90 to-[#082419]/95',
    badgeGrad: 'from-[#065F46] via-[#10B981] to-[#06382A]',
    bubbleGrad: 'from-[#10B981]/88 via-[#047857]/85 to-[#042E21]/92',
    ribbonGrad: 'from-[#06382A] via-[#059669] to-[#04241B]',
    textAccent: '#A7F3D0',
    perksKeys: ['icon', 'headframe', 'entrance', 'bubble', 'namecard', 'daily_coins'],
  },
  {
    level: 4,
    labelShort: 'VIP4',
    animalAr: 'النمر الذهبي الأبيض',
    animalEn: 'Golden Tiger',
    priceCoins: 2_599_900,
    dailyCoins: 500_000,
    crestImage: '/assets/vip/vip4.jpg',
    primaryHex: '#FBBF24',
    secondaryHex: '#B45309',
    borderHex: '#FDE68A',
    glowRgba: 'rgba(245,158,11,0.5)',
    bgPage: 'from-[#3B2606] via-[#171005] to-[#0B0804]',
    bgPanel: 'from-[#332107]/95 to-[#170E04]/95',
    bgTile: 'from-[#4D320C]/90 to-[#231605]/95',
    badgeGrad: 'from-[#92400E] via-[#F59E0B] to-[#5C2908]',
    bubbleGrad: 'from-[#F59E0B]/92 via-[#B45309]/86 to-[#4A2506]/92',
    ribbonGrad: 'from-[#4D2405] via-[#D97706] to-[#3B1B04]',
    textAccent: '#FDE68A',
    perksKeys: ['icon', 'headframe', 'entrance', 'bubble', 'namecard', 'daily_coins', 'anti_mute', 'stealth_entry', 'hide_rank'],
  },
  {
    level: 5,
    labelShort: 'VIP5',
    animalAr: 'الأسد الملكي الأحمر',
    animalEn: 'Crimson Lion',
    priceCoins: 6_660_000,
    dailyCoins: 1_500_000,
    crestImage: '/assets/vip/vip5.jpg',
    primaryHex: '#F87171',
    secondaryHex: '#DC2626',
    borderHex: '#FDE68A',
    glowRgba: 'rgba(220,38,38,0.55)',
    bgPage: 'from-[#4A090F] via-[#1D0508] to-[#0C0305]',
    bgPanel: 'from-[#3E0B10]/95 to-[#1B0508]/95',
    bgTile: 'from-[#5C1219]/90 to-[#28070B]/95',
    badgeGrad: 'from-[#7F1D1D] via-[#DC2626] to-[#B45309]',
    bubbleGrad: 'from-[#DC2626]/92 via-[#991B1B]/88 to-[#450A0A]/94',
    ribbonGrad: 'from-[#450A0A] via-[#B91C1C] to-[#78350F]',
    textAccent: '#FECACA',
    perksKeys: [
      'icon',
      'headframe',
      'entrance',
      'bubble',
      'namecard',
      'daily_coins',
      'anti_mute',
      'stealth_entry',
      'hide_rank',
      'anti_kick',
      'global_broadcast',
    ],
  },
];

export const DEFAULT_VIP_TIERS: VipTierConfig[] = VIP_THEMES_1_5.map((t) => ({
  level: t.level,
  nameAr: `VIP ${t.level} – ${t.animalAr}`,
  nameEn: `VIP ${t.level} – ${t.animalEn}`,
  requiredPoints: t.priceCoins,
  dailyBonusCoins: t.dailyCoins,
  color: t.primaryHex,
  secondaryColor: t.secondaryHex,
  frameId: `vip-${t.level}-${t.level === 1 ? 'bronze' : t.level === 2 ? 'sapphire' : t.level === 3 ? 'emerald' : t.level === 4 ? 'gold' : 'crimson'}`,
  entranceId: `vip-${t.level}-entry`,
  crestImage: t.crestImage,
  perksAr: t.perksKeys.map((k) => VIP_PERKS_META[k].titleAr),
}));

// THE FARM WHEEL GAME: Greedy Cat (القط الجشع)
// Full 8 active wheel items — all 8 permanently open for betting every round (no Pizza/Salad/Chicken)
export const GREEDY_CAT_ITEMS: GreedyCatItem[] = [
  { id: 'tomato', nameAr: 'طماطم', nameEn: 'Tomato', emoji: '🍅', multiplier: 5, group: 'salad', color: '#EF4444' },
  { id: 'cow', nameAr: 'بقر', nameEn: 'Cow', emoji: '🐄', multiplier: 15, group: 'bbq', color: '#A16207' },
  { id: 'pepper', nameAr: 'فلفل أحمر', nameEn: 'Red Pepper', emoji: '🌶️', multiplier: 5, group: 'salad', color: '#DC2626' },
  { id: 'fish', nameAr: 'سمك', nameEn: 'Fish', emoji: '🐟', multiplier: 25, group: 'bbq', color: '#38BDF8' },
  { id: 'carrot', nameAr: 'جزر', nameEn: 'Carrot', emoji: '🥕', multiplier: 5, group: 'salad', color: '#F97316' },
  { id: 'shrimp', nameAr: 'جمبري', nameEn: 'Shrimp', emoji: '🦐', multiplier: 10, group: 'bbq', color: '#FB7185' },
  { id: 'corn', nameAr: 'ذرة', nameEn: 'Corn', emoji: '🌽', multiplier: 5, group: 'salad', color: '#FACC15' },
  { id: 'sheep', nameAr: 'خروف', nameEn: 'Sheep', emoji: '🐑', multiplier: 100, group: 'bbq', color: '#EAB308' },
];

export const GREEDY_CAT_CHIPS = [
  { label: '1K', value: 1_000 },
  { label: '10K', value: 10_000 },
  { label: '100K', value: 100_000 },
  { label: '500K', value: 500_000 },
  { label: '1M', value: 1_000_000 },
  { label: '5M', value: 5_000_000 },
  { label: '10M', value: 10_000_000 },
];

export const GIFTS_CATALOG: GiftItem[] = [
  // هدية (متحركة 3D / Classic / Royal / Luxury / Legendary)
  { id: 'rose', nameAr: 'وردة طفران', nameEn: 'Tafran Rose', category: 'classic', rarity: 'common', priceCoins: 50, fullScreen: false, iconKey: 'rose', accentHex: '#F43F5E' },
  { id: 'heart', nameAr: 'قلب المودة', nameEn: 'Royal Heart', category: 'classic', rarity: 'common', priceCoins: 100, fullScreen: false, iconKey: 'heart', accentHex: '#EC4899' },
  { id: 'star', nameAr: 'نجمة السهرة', nameEn: 'Evening Star', category: 'classic', rarity: 'common', priceCoins: 200, fullScreen: false, iconKey: 'star', accentHex: '#FBBF24' },
  { id: 'crown', nameAr: 'تاج الفضة', nameEn: 'Silver Crown', category: 'royal', rarity: 'rare', priceCoins: 500, fullScreen: false, iconKey: 'crown', accentHex: '#CBD5E1' },
  { id: 'diamond', nameAr: 'ألماسة بنفسجية', nameEn: 'Amethyst Diamond', category: 'royal', rarity: 'rare', priceCoins: 1200, fullScreen: false, iconKey: 'gem', accentHex: '#A855F7' },
  { id: 'gold-bar', nameAr: 'سبيكة ذهب', nameEn: 'Gold Bullion', category: 'luxury', rarity: 'rare', priceCoins: 2500, fullScreen: false, iconKey: 'award', accentHex: '#D4AF37' },
  { id: 'falcon', nameAr: 'صقر العرب', nameEn: 'Arabian Falcon', category: 'royal', rarity: 'epic', priceCoins: 5000, fullScreen: false, iconKey: 'feather', accentHex: '#F59E0B' },
  { id: 'lux-mic', nameAr: 'مايكروفون فاخر', nameEn: 'Luxurious Mic', category: 'luxury', rarity: 'rare', priceCoins: 6000, fullScreen: false, emoji: '🎙️', badgeLabel: '3D', iconKey: 'crown', accentHex: '#FBBF24' },
  { id: 'sports-car', nameAr: 'سيارة ملكية', nameEn: 'Royal Hypercar', category: 'luxury', rarity: 'epic', priceCoins: 10000, fullScreen: false, iconKey: 'car', accentHex: '#9333EA' },
  { id: 'yacht', nameAr: 'يخت الخليج', nameEn: 'Gulf Superyacht', category: 'luxury', rarity: 'epic', priceCoins: 25000, fullScreen: false, iconKey: 'anchor', accentHex: '#38BDF8' },
  { id: 'royal-jet', nameAr: 'طائرة طفران الخاصة', nameEn: 'Tafran Private Jet', category: 'legendary', rarity: 'legendary', priceCoins: 50000, fullScreen: false, imageUrl: BRAND_ASSETS.giftJet, badgeLabel: '3D', iconKey: 'plane', accentHex: '#E2E8F0' },
  { id: 'royal-palace', nameAr: 'قصر الذهب الملكي', nameEn: 'Golden Royal Palace', category: 'legendary', rarity: 'legendary', priceCoins: 75000, fullScreen: false, badgeLabel: '3D', iconKey: 'castle', accentHex: '#F59E0B' },
  { id: 'royal-lion', nameAr: 'أسد طفران الأسطوري', nameEn: 'Tafran Mythic Lion', category: 'legendary', rarity: 'legendary', priceCoins: 100000, fullScreen: false, imageUrl: BRAND_ASSETS.giftLion, badgeLabel: '3D', iconKey: 'crown', accentHex: '#D4AF37' },
  { id: 'new-year-express', nameAr: 'قطار رأس السنة', nameEn: 'New Year Express', category: 'legendary', rarity: 'legendary', priceCoins: 5000000, fullScreen: false, emoji: '🚂', badgeLabel: '3D', iconKey: 'crown', accentHex: '#F59E0B' },
  { id: 'celebrate-cruise', nameAr: 'يخت الاحتفال الملكي', nameEn: 'Celebrate Cruise', category: 'legendary', rarity: 'legendary', priceCoins: 5000000, fullScreen: false, emoji: '🚢', badgeLabel: '3D', iconKey: 'anchor', accentHex: '#38BDF8' },
  { id: 'room-party', nameAr: 'حفلة الغرفة الكبرى', nameEn: 'Room Party', category: 'legendary', rarity: 'legendary', priceCoins: 10000000, fullScreen: false, emoji: '🎉', badgeLabel: '3D', iconKey: 'crown', accentHex: '#D4AF37' },
  { id: 'anim-rocket', nameAr: 'صاروخ الشهرة', nameEn: 'Fame Rocket', category: 'royal', rarity: 'epic', priceCoins: 15000, fullScreen: false, emoji: '🚀', badgeLabel: 'ANIM', iconKey: 'star', accentHex: '#F59E0B' },
  { id: 'anim-phoenix', nameAr: 'طائر العنقاء الذهبي', nameEn: 'Golden Phoenix', category: 'legendary', rarity: 'legendary', priceCoins: 85000, fullScreen: false, emoji: '🦅', badgeLabel: 'ANIM', iconKey: 'feather', accentHex: '#F97316' },
  { id: 'anim-butterflies', nameAr: 'فراشات الماس', nameEn: 'Diamond Butterflies', category: 'classic', rarity: 'rare', priceCoins: 3500, fullScreen: false, emoji: '🦋', badgeLabel: 'ANIM', iconKey: 'heart', accentHex: '#38BDF8' },
  { id: 'anim-magic-wand', nameAr: 'عصا السحر الذهبية', nameEn: 'Golden Wand', category: 'luxury', rarity: 'rare', priceCoins: 7500, fullScreen: false, emoji: '🪄', badgeLabel: 'ANIM', iconKey: 'star', accentHex: '#EAB308' },
  { id: 'anim-bouquet', nameAr: 'باقة الورد الملكية', nameEn: 'Royal Bouquet', category: 'classic', rarity: 'common', priceCoins: 750, fullScreen: false, emoji: '💐', badgeLabel: 'ANIM', iconKey: 'rose', accentHex: '#FB7185' },
  { id: 'anim-confetti', nameAr: 'شرارات الاحتفال', nameEn: 'Party Sparkles', category: 'classic', rarity: 'common', priceCoins: 400, fullScreen: false, emoji: '🎊', badgeLabel: 'ANIM', iconKey: 'star', accentHex: '#F472B6' },

  // CP (ثنائي ورومانسي)
  { id: 'cp-balloon', nameAr: 'بالون الرومانسية', nameEn: 'Balloon Romance', category: 'cp', rarity: 'legendary', priceCoins: 899999, fullScreen: false, emoji: '🎈', badgeLabel: 'CP', iconKey: 'heart', accentHex: '#EC4899' },
  { id: 'cp-date', nameAr: 'موعد رومانسي', nameEn: 'Romantic Date', category: 'cp', rarity: 'legendary', priceCoins: 888888, fullScreen: false, emoji: '💞', badgeLabel: 'CP', iconKey: 'heart', accentHex: '#F472B6' },
  { id: 'cp-fireworks', nameAr: 'ألعاب نارية للحب', nameEn: 'Fireworks Love', category: 'cp', rarity: 'legendary', priceCoins: 799999, fullScreen: false, emoji: '🎆', badgeLabel: 'CP', iconKey: 'heart', accentHex: '#FB7185' },
  { id: 'cp-dance', nameAr: 'رقصة القمر', nameEn: 'Dance With Me', category: 'cp', rarity: 'legendary', priceCoins: 777777, fullScreen: false, emoji: '💃', badgeLabel: 'CP', iconKey: 'heart', accentHex: '#D946EF' },
  { id: 'cp-wedding', nameAr: 'زفاف الكريستال', nameEn: 'Crystal Wedding', category: 'cp', rarity: 'legendary', priceCoins: 1000000, fullScreen: false, emoji: '💍', badgeLabel: '3D', iconKey: 'gem', accentHex: '#E879F9' },
  { id: 'cp-masquerade', nameAr: 'حفلة الأقنعة', nameEn: 'Masquerade Ball', category: 'cp', rarity: 'epic', priceCoins: 520000, fullScreen: false, emoji: '🎭', badgeLabel: 'CP', iconKey: 'star', accentHex: '#A855F7' },

  // خصم / محظوظ (Lucky & Jackpot)
  { id: 'lucky-ball', nameAr: 'الكرة الذهبية', nameEn: 'Golden Soccer', category: 'discount', rarity: 'common', priceCoins: 500, fullScreen: false, emoji: '⚽', badgeLabel: 'LUCK', iconKey: 'award', accentHex: '#FBBF24' },
  { id: 'jersey-gold', nameAr: 'قميص البطل الذهبي', nameEn: 'Gold Jersey', category: 'discount', rarity: 'rare', priceCoins: 8000, fullScreen: false, emoji: '👕', badgeLabel: 'HOT', iconKey: 'star', accentHex: '#F59E0B' },
  { id: 'jersey-red', nameAr: 'قميص الأساطير الأحمر', nameEn: 'Red Jersey', category: 'discount', rarity: 'rare', priceCoins: 8000, fullScreen: false, emoji: '🥋', badgeLabel: 'HOT', iconKey: 'star', accentHex: '#EF4444' },
  { id: 'lucky-hibubu', nameAr: 'تميمة هيبوبو', nameEn: 'Hibubu Mascot', category: 'discount', rarity: 'epic', priceCoins: 10000, fullScreen: false, emoji: '🐰', badgeLabel: 'JACK', iconKey: 'heart', accentHex: '#38BDF8' },
  { id: 'lucky-eagle', nameAr: 'صقر البطولة', nameEn: 'Clutch Eagle', category: 'discount', rarity: 'epic', priceCoins: 50000, fullScreen: false, emoji: '🦅', badgeLabel: 'JACK', iconKey: 'feather', accentHex: '#D4AF37' },
  { id: 'lucky-lips', nameAr: 'قبلة الحظ', nameEn: 'Lucky Lips', category: 'discount', rarity: 'common', priceCoins: 1000, fullScreen: false, emoji: '💋', iconKey: 'heart', accentHex: '#F43F5E' },
  { id: 'lucky-clover', nameAr: 'برسيم الحظ', nameEn: 'Lucky Clover', category: 'discount', rarity: 'common', priceCoins: 300, fullScreen: false, emoji: '🍀', iconKey: 'star', accentHex: '#22C55E' },
  { id: 'lucky-bells', nameAr: 'أجراس الذهب', nameEn: 'Golden Bells', category: 'discount', rarity: 'rare', priceCoins: 1500, fullScreen: false, emoji: '🔔', iconKey: 'award', accentHex: '#FBBF24' },

  // بلد (جميع أعلام الدول العربية الـ 22 متحركة)
  { id: 'flag-sa', nameAr: 'علم السعودية', nameEn: 'Saudi Arabia', category: 'country', rarity: 'rare', priceCoins: 1000, fullScreen: false, flagCode: 'SA', emoji: '🇸🇦', badgeLabel: 'KSA', iconKey: 'star', accentHex: '#16A34A' },
  { id: 'flag-ye', nameAr: 'علم اليمن', nameEn: 'Yemen', category: 'country', rarity: 'rare', priceCoins: 1000, fullScreen: false, flagCode: 'YE', emoji: '🇾🇪', badgeLabel: 'YEM', iconKey: 'star', accentHex: '#DC2626' },
  { id: 'flag-eg', nameAr: 'علم مصر', nameEn: 'Egypt', category: 'country', rarity: 'rare', priceCoins: 1000, fullScreen: false, flagCode: 'EG', emoji: '🇪🇬', badgeLabel: 'EGY', iconKey: 'star', accentHex: '#C8102E' },
  { id: 'flag-ae', nameAr: 'علم الإمارات', nameEn: 'UAE', category: 'country', rarity: 'rare', priceCoins: 1000, fullScreen: false, flagCode: 'AE', emoji: '🇦🇪', badgeLabel: 'UAE', iconKey: 'star', accentHex: '#00732F' },
  { id: 'flag-kw', nameAr: 'علم الكويت', nameEn: 'Kuwait', category: 'country', rarity: 'rare', priceCoins: 1000, fullScreen: false, flagCode: 'KW', emoji: '🇰🇼', badgeLabel: 'KWT', iconKey: 'star', accentHex: '#007A3D' },
  { id: 'flag-qa', nameAr: 'علم قطر', nameEn: 'Qatar', category: 'country', rarity: 'rare', priceCoins: 1000, fullScreen: false, flagCode: 'QA', emoji: '🇶🇦', badgeLabel: 'QAT', iconKey: 'star', accentHex: '#8A1538' },
  { id: 'flag-bh', nameAr: 'علم البحرين', nameEn: 'Bahrain', category: 'country', rarity: 'rare', priceCoins: 1000, fullScreen: false, flagCode: 'BH', emoji: '🇧🇭', badgeLabel: 'BHR', iconKey: 'star', accentHex: '#CE1126' },
  { id: 'flag-om', nameAr: 'علم عُمان', nameEn: 'Oman', category: 'country', rarity: 'rare', priceCoins: 1000, fullScreen: false, flagCode: 'OM', emoji: '🇴🇲', badgeLabel: 'OMN', iconKey: 'star', accentHex: '#DB161B' },
  { id: 'flag-jo', nameAr: 'علم الأردن', nameEn: 'Jordan', category: 'country', rarity: 'rare', priceCoins: 1000, fullScreen: false, flagCode: 'JO', emoji: '🇯🇴', badgeLabel: 'JOR', iconKey: 'star', accentHex: '#007A3D' },
  { id: 'flag-ps', nameAr: 'علم فلسطين', nameEn: 'Palestine', category: 'country', rarity: 'rare', priceCoins: 1000, fullScreen: false, flagCode: 'PS', emoji: '🇵🇸', badgeLabel: 'PSE', iconKey: 'star', accentHex: '#007A3D' },
  { id: 'flag-lb', nameAr: 'علم لبنان', nameEn: 'Lebanon', category: 'country', rarity: 'rare', priceCoins: 1000, fullScreen: false, flagCode: 'LB', emoji: '🇱🇧', badgeLabel: 'LBN', iconKey: 'star', accentHex: '#ED1C24' },
  { id: 'flag-sy', nameAr: 'علم سوريا', nameEn: 'Syria', category: 'country', rarity: 'rare', priceCoins: 1000, fullScreen: false, flagCode: 'SY', emoji: '🇸🇾', badgeLabel: 'SYR', iconKey: 'star', accentHex: '#007A3D' },
  { id: 'flag-iq', nameAr: 'علم العراق', nameEn: 'Iraq', category: 'country', rarity: 'rare', priceCoins: 1000, fullScreen: false, flagCode: 'IQ', emoji: '🇮🇶', badgeLabel: 'IRQ', iconKey: 'star', accentHex: '#CE1126' },
  { id: 'flag-ma', nameAr: 'علم المغرب', nameEn: 'Morocco', category: 'country', rarity: 'rare', priceCoins: 1000, fullScreen: false, flagCode: 'MA', emoji: '🇲🇦', badgeLabel: 'MAR', iconKey: 'star', accentHex: '#C1272D' },
  { id: 'flag-dz', nameAr: 'علم الجزائر', nameEn: 'Algeria', category: 'country', rarity: 'rare', priceCoins: 1000, fullScreen: false, flagCode: 'DZ', emoji: '🇩🇿', badgeLabel: 'DZA', iconKey: 'star', accentHex: '#006233' },
  { id: 'flag-tn', nameAr: 'علم تونس', nameEn: 'Tunisia', category: 'country', rarity: 'rare', priceCoins: 1000, fullScreen: false, flagCode: 'TN', emoji: '🇹🇳', badgeLabel: 'TUN', iconKey: 'star', accentHex: '#E70013' },
  { id: 'flag-ly', nameAr: 'علم ليبيا', nameEn: 'Libya', category: 'country', rarity: 'rare', priceCoins: 1000, fullScreen: false, flagCode: 'LY', emoji: '🇱🇾', badgeLabel: 'LBY', iconKey: 'star', accentHex: '#239E46' },
  { id: 'flag-sd', nameAr: 'علم السودان', nameEn: 'Sudan', category: 'country', rarity: 'rare', priceCoins: 1000, fullScreen: false, flagCode: 'SD', emoji: '🇸🇩', badgeLabel: 'SDN', iconKey: 'star', accentHex: '#007229' },
  { id: 'flag-mr', nameAr: 'علم موريتانيا', nameEn: 'Mauritania', category: 'country', rarity: 'rare', priceCoins: 1000, fullScreen: false, flagCode: 'MR', emoji: '🇲🇷', badgeLabel: 'MRT', iconKey: 'star', accentHex: '#00A95C' },
  { id: 'flag-so', nameAr: 'علم الصومال', nameEn: 'Somalia', category: 'country', rarity: 'rare', priceCoins: 1000, fullScreen: false, flagCode: 'SO', emoji: '🇸🇴', badgeLabel: 'SOM', iconKey: 'star', accentHex: '#4189DD' },
  { id: 'flag-dj', nameAr: 'علم جيبوتي', nameEn: 'Djibouti', category: 'country', rarity: 'rare', priceCoins: 1000, fullScreen: false, flagCode: 'DJ', emoji: '🇩🇯', badgeLabel: 'DJI', iconKey: 'star', accentHex: '#6AB2E7' },
  { id: 'flag-km', nameAr: 'علم جزر القمر', nameEn: 'Comoros', category: 'country', rarity: 'rare', priceCoins: 1000, fullScreen: false, flagCode: 'KM', emoji: '🇰🇲', badgeLabel: 'COM', iconKey: 'star', accentHex: '#3A75C4' },
  { id: 'country-yem-place', nameAr: 'باب اليمن – صنعاء', nameEn: 'YEM Place', category: 'country', rarity: 'epic', priceCoins: 3000, fullScreen: false, emoji: '🏰', badgeLabel: 'YEM', iconKey: 'castle', accentHex: '#F59E0B' },

  // خاص (إطارات TOP & ID مخصصة)
  { id: 'special-top1', nameAr: 'إطار TOP 1 الذهبي', nameEn: 'TOP 1 Frame', category: 'special', rarity: 'legendary', priceCoins: 300000, fullScreen: true, emoji: '🥇', badgeLabel: 'TOP1', iconKey: 'crown', accentHex: '#FDE68A' },
  { id: 'special-top2', nameAr: 'إطار TOP 2 الفضي', nameEn: 'TOP 2 Frame', category: 'special', rarity: 'legendary', priceCoins: 300000, fullScreen: true, emoji: '🥈', badgeLabel: 'TOP2', iconKey: 'crown', accentHex: '#CBD5E1' },
  { id: 'special-top3', nameAr: 'إطار TOP 3 البرونزي', nameEn: 'TOP 3 Frame', category: 'special', rarity: 'legendary', priceCoins: 300000, fullScreen: true, emoji: '🥉', badgeLabel: 'TOP3', iconKey: 'crown', accentHex: '#F59E0B' },
  { id: 'special-id-joker', nameAr: 'إطار ID: JOKER', nameEn: 'ID: JOKER', category: 'special', rarity: 'legendary', priceCoins: 300000, fullScreen: true, emoji: '🃏', badgeLabel: '3D', iconKey: 'star', accentHex: '#A855F7' },
  { id: 'special-id-800', nameAr: 'إطار ID: 800', nameEn: 'ID: 800', category: 'special', rarity: 'legendary', priceCoins: 300000, fullScreen: true, emoji: '💎', badgeLabel: '3D', iconKey: 'gem', accentHex: '#D4AF37' },
  { id: 'special-id-dz', nameAr: 'إطار ID: DZ', nameEn: 'ID: DZ', category: 'special', rarity: 'legendary', priceCoins: 300000, fullScreen: true, emoji: '🛡️', badgeLabel: '3D', iconKey: 'award', accentHex: '#22C55E' },
];

export const ARISTOCRACY_TIERS: AristocracyTier[] = [
  { id: 'viscount', level: 1, nameAr: 'فيكونت', nameEn: 'Viscount', crestEmoji: '🦅', accentHex: '#34D399', secondaryHex: '#064E3B', privilegesUnlocked: 6, privilegesTotal: 29, dailyDiamonds: 6_000, wednesdayPack: 20_000, fridayPack: 35_000, perksAr: ['اللقب الحصري', 'شارة الأرستقراطي', 'تأثير الدخول الخاص', '6,000 كونز / يوم'] },
  { id: 'count', level: 2, nameAr: 'كونت', nameEn: 'Count', crestEmoji: '🛡️', accentHex: '#38BDF8', secondaryHex: '#0C4A6E', privilegesUnlocked: 9, privilegesTotal: 29, dailyDiamonds: 15_000, wednesdayPack: 50_000, fridayPack: 80_000, perksAr: ['لقب كونت ذهبي', 'أولوية الصعود للمايك', 'تأثير دخول مجنح', '15,000 كونز / يوم'] },
  { id: 'marquis', level: 3, nameAr: 'مركيز', nameEn: 'Marquis', crestEmoji: '⚔️', accentHex: '#818CF8', secondaryHex: '#1E1B4B', privilegesUnlocked: 12, privilegesTotal: 29, dailyDiamonds: 35_000, wednesdayPack: 120_000, fridayPack: 200_000, perksAr: ['شارة المركيز المضيئة', 'حماية من الكتم العشوائي', 'فقاعة دردشة مخصصة', '35,000 كونز / يوم'] },
  { id: 'duke', level: 4, nameAr: 'دوق', nameEn: 'Duke', crestEmoji: '👑', accentHex: '#A855F7', secondaryHex: '#3B0764', privilegesUnlocked: 16, privilegesTotal: 29, dailyDiamonds: 80_000, wednesdayPack: 300_000, fridayPack: 500_000, perksAr: ['تاج الدوق الملكي', 'إطار بنفسجي متحرك', 'دخولية بوابة المجد', '80,000 كونز / يوم'] },
  { id: 'authority', level: 5, nameAr: 'سلطة', nameEn: 'Authority', crestEmoji: '🦁', accentHex: '#F59E0B', secondaryHex: '#451A03', privilegesUnlocked: 19, privilegesTotal: 29, dailyDiamonds: 180_000, wednesdayPack: 750_000, fridayPack: 1_200_000, perksAr: ['هالة الأسد الذهبية', 'غرفة مميزة في الرئيسية', 'تخفيض 10% بالمتجر', '180,000 كونز / يوم'] },
  { id: 'super-king', level: 6, nameAr: 'سوبر الملك', nameEn: 'Super King', crestEmoji: '🔱', accentHex: '#FB923C', secondaryHex: '#431407', privilegesUnlocked: 22, privilegesTotal: 29, dailyDiamonds: 450_000, wednesdayPack: 2_000_000, fridayPack: 3_500_000, perksAr: ['لقب سوبر الملك', 'إعلان عالمي عند الدخول', 'تخفيض 15% بالمتجر', '450,000 كونز / يوم'] },
  { id: 'emperor', level: 7, nameAr: 'إمبراطور', nameEn: 'Emperor', crestEmoji: '🐉', accentHex: '#F43F5E', secondaryHex: '#4C0519', privilegesUnlocked: 24, privilegesTotal: 29, dailyDiamonds: 1_200_000, wednesdayPack: 10_000_000, fridayPack: 18_000_000, perksAr: ['التنين القرمزي', 'تأثير شاشة كاملة', 'حزمة الأربعاء والجمعة', '1.2M كونز / يوم'] },
  { id: 'super-emperor', level: 8, nameAr: 'سوبر إمبراطور', nameEn: 'Super Emperor', crestEmoji: '🌟', accentHex: '#E879F9', secondaryHex: '#4A044E', privilegesUnlocked: 26, privilegesTotal: 29, dailyDiamonds: 5_000_000, wednesdayPack: 45_000_000, fridayPack: 80_000_000, perksAr: ['عرش الإمبراطور الأعلى', 'هدايا حصرية خاصة', 'دعم VIP مباشر 24/7', '5M كونز / يوم'] },
  { id: 'supreme-ruler', level: 9, nameAr: 'الحاكم الأعلى', nameEn: 'Supreme Ruler', crestEmoji: '⚜️', accentHex: '#FBBF24', secondaryHex: '#3B1E08', privilegesUnlocked: 28, privilegesTotal: 29, dailyDiamonds: 15_000_000, wednesdayPack: 150_000_000, fridayPack: 240_000_000, perksAr: ['ختم الحاكم الأعلى', 'دخولية أسطورة الذهب', 'آيدي ملكي مخصص', '15M كونز / يوم'] },
  { id: 'super-cosmos', level: 10, nameAr: 'سوبر كوزموس', nameEn: 'Super Cosmos', crestEmoji: '🌌', accentHex: '#FDE68A', secondaryHex: '#2E1065', privilegesUnlocked: 29, privilegesTotal: 29, dailyDiamonds: 50_000_000, wednesdayPack: 280_000_000, fridayPack: 420_000_000, perksAr: ['جميع الامتيازات 29/29', 'حزمة الجمعة 420M', 'حزمة الأربعاء 280M', 'شارة كوزموس الكونية'] },
];

export const SVIP_TIERS: SvipTierConfig[] = VIP_THEMES_1_5.map((t) => ({
  level: t.level,
  code: `VIP${t.level}`,
  nameAr: `VIP ${t.level} – ${t.animalAr}`,
  requiredPoints: t.priceCoins,
  accentHex: t.primaryHex,
  bgGradient: t.bgPage,
  perksUnlocked: t.perksKeys.length,
  perksTotal: 11,
  celebrationGift: `${formatCoins(t.dailyCoins)}`,
  dailyMicGift: `${formatCoins(Math.floor(t.dailyCoins / 2))}`,
  weeklyRechargeGift: `${formatCoins(t.dailyCoins * 5)}`,
}));

export const MEDALS_CATALOG: MedalItem[] = [
  { id: 'founder', nameAr: 'وسام المؤسس', descAr: 'أول الأعضاء المنضمين لطفران شات', emoji: '👑', tier: 'mythic', requirement: 'حساب مبكر', unlocked: true },
  { id: 'voice-star', nameAr: 'نجم المايك', descAr: 'تفاعل مستمر في الغرف الصوتية', emoji: '🎙️', tier: 'gold', requirement: '10 ساعات صوتية', unlocked: true },
  { id: 'game-master', nameAr: 'سيد الألعاب', descAr: 'تحقيق انتصارات في صالة الألعاب', emoji: '🏆', tier: 'gold', requirement: '5 انتصارات', unlocked: true },
  { id: 'generous', nameAr: 'كريم الديوان', descAr: 'إرسال هدايا ملكية للأصدقاء', emoji: '💎', tier: 'silver', requirement: 'إرسال 10 هدايا', unlocked: false },
  { id: 'social-spark', nameAr: 'نجم اللحظات', descAr: 'مشاركة لحظات وصور متميزة', emoji: '✨', tier: 'silver', requirement: '3 منشورات', unlocked: false },
  { id: 'jackpot-king', nameAr: 'ملك الجاكبوت', descAr: 'فوز كبير في القط الجشع', emoji: '🐱', tier: 'mythic', requirement: 'فوز بمضاعف ×45', unlocked: false },
  { id: 'family-hero', nameAr: 'بطل العائلة', descAr: 'المساهمة في ترتيب العائلة والوكالة', emoji: '🛡️', tier: 'bronze', requirement: 'الانضمام لعائلة', unlocked: true },
  { id: 'cp-eternal', nameAr: 'توأم الروح', descAr: 'تفعيل شارة الثنائي الرومانسي CP', emoji: '💞', tier: 'gold', requirement: 'إرسال هدية CP', unlocked: false },
];

export interface RoomMiniGameEntry {
  id: string;
  nameAr: string;
  nameEn: string;
  emoji: string;
  accentEmoji?: string;
  tagText?: string;
  tileBg: string;
  tileBorder: string;
  roundedSquare?: boolean;
  playable: boolean;
  badge: string;
}

export const ROOM_MINI_GAMES: RoomMiniGameEntry[] = [
  { id: 'greedy-cat', nameAr: 'القط الجشع', nameEn: 'Greedy Cat', emoji: '🐱', accentEmoji: '🔥', tagText: '8 ITEMS', tileBg: 'from-[#0EA5E9] via-[#0284C7] to-[#0C4A6E]', tileBorder: 'border-[#FDE68A]/70', roundedSquare: true, playable: true, badge: 'LIVE' },
  { id: 'fruit', nameAr: 'Fruit', nameEn: 'Fruit', emoji: '🍓', accentEmoji: '🍉', tagText: 'FRUIT', tileBg: 'from-[#9333EA] via-[#6B21A8] to-[#3B0764]', tileBorder: 'border-[#FFE28A]/85', roundedSquare: true, playable: true, badge: '×45' },
  { id: 'cars', nameAr: 'السيارات', nameEn: 'CARS', emoji: '🚘', accentEmoji: '🏎️', tagText: 'CARS', tileBg: 'from-[#0E5C2E] via-[#7F1D1D] to-[#042111]', tileBorder: 'border-[#FFE28A]/85', roundedSquare: true, playable: true, badge: 'X100' },
  { id: 'carrom', nameAr: 'الكيرم الجماعي', nameEn: 'Carrom 2/4P', emoji: '🎯', accentEmoji: '👥', tagText: '2 / 4P', tileBg: 'from-[#D97706] via-[#92400E] to-[#451A03]', tileBorder: 'border-[#FDE68A]/75', roundedSquare: true, playable: true, badge: 'ROOM' },
  { id: 'lucky-box', nameAr: 'صندوق الحظ', nameEn: 'Lucky Box', emoji: '🎁', accentEmoji: '✨', tagText: 'LUCKY', tileBg: 'from-[#D946EF] via-[#A21CAF] to-[#581C87]', tileBorder: 'border-[#FDE047]/70', roundedSquare: true, playable: true, badge: '×30' },
];

export const SAMPLE_FAMILIES: FamilyGroup[] = [
  { id: 'fam-aniq', name: 'مملكة الأنيق', flag: '🇾🇪', description: 'مرحباً بكم في عائلة الأنيق للسهرات والهدايا الملكية!', membersCount: 98, activityScore: 96, tag: 'popular', badges: ['👑', '🚀', '💎'], promoBadge: '+500%' },
  { id: 'fam-theeb', name: 'وكالة الذيب للشحن', flag: '🇾🇪', description: 'نورتوا الوكالة الرسمية للدعم والشحن الفوري.', membersCount: 2328, activityScore: 99, tag: 'agency', badges: ['👑', '🛡️', '🚀'] },
  { id: 'fam-arab', name: 'وكالة كل العرب', flag: '🇾🇪', description: 'نحن التاريخ والتاريخ لا يموت — سهرات يومية.', membersCount: 139, activityScore: 84, tag: 'new', badges: ['⚔️', '⭐'] },
  { id: 'fam-sheikh', name: 'عائلة الشيخ', flag: '🇸🇦', description: 'مرحباً بكم في مجلس الشيخ للطرب والسوالف.', membersCount: 1578, activityScore: 95, tag: 'popular', badges: ['👑', '🔥', '🚀'] },
  { id: 'fam-asl', name: 'أصل العرب', flag: '🇾🇪', description: 'عاشر أصيلاً إذا جار عليك الزمان يجود.', membersCount: 2870, activityScore: 98, tag: 'popular', badges: ['👑', '💎', '🏆'] },
  { id: 'fam-as', name: 'مجلس A & S', flag: '🇴🇲', description: 'تحديات يومية ومسابقات وجوائز كونز.', membersCount: 412, activityScore: 88, tag: 'new', badges: ['❤️', '🎵'], promoBadge: '+500%' },
];

export const FIND_FRIENDS_PLAYERS = [
  { id: 'ff1', name: 'MBA⁸⁹', flag: '🇸🇦', gender: '♂', age: 37, svip: 3, gameLevel: 337, game: 'الجاكرو', avatarEmoji: '😎' },
  { id: 'ff2', name: 'Oreo', flag: '🇰🇼', gender: '♀', age: 34, svip: 1, gameLevel: 163, game: 'لودو', avatarEmoji: '🌸' },
  { id: 'ff3', name: 'Moon', flag: '🇶🇦', gender: '♀', age: 31, svip: 2, gameLevel: 447, game: 'الدومينو', avatarEmoji: '🌙' },
  { id: 'ff4', name: 'سهم اليمن', flag: '🇾🇪', gender: '♂', age: 26, svip: 4, gameLevel: 512, game: 'الكيرم', avatarEmoji: '🦅' },
  { id: 'ff5', name: 'السلطان', flag: '🇦🇪', gender: '♂', age: 29, svip: 5, gameLevel: 689, game: 'القط الجشع', avatarEmoji: '👑' },
];

export const MATCH_USERS_CLUSTER = [
  { id: 'mu1', name: 'دروبي', x: 30, y: 24, size: 'lg', ring: '#38BDF8', emoji: '🧔' },
  { id: 'mu2', name: 'Moha', x: 56, y: 22, size: 'lg', ring: '#60A5FA', emoji: '🕶️' },
  { id: 'mu3', name: '3MR', x: 46, y: 42, size: 'xl', ring: '#38BDF8', emoji: '🦅' },
  { id: 'mu4', name: 'NOOF', x: 72, y: 40, size: 'md', ring: '#F472B6', emoji: '✨' },
  { id: 'mu5', name: 'Profes', x: 26, y: 56, size: 'lg', ring: '#38BDF8', emoji: '🎧' },
  { id: 'mu6', name: 'BLAC', x: 66, y: 66, size: 'xl', ring: '#818CF8', emoji: '🔥' },
  { id: 'mu7', name: '3B', x: 42, y: 74, size: 'lg', ring: '#EC4899', emoji: '💫' },
  { id: 'mu8', name: 'DAMAS', x: 84, y: 58, size: 'sm', ring: '#94A3B8', emoji: '🌙' },
  { id: 'mu9', name: 'خالد', x: 16, y: 38, size: 'sm', ring: '#D4AF37', emoji: '👑' },
  { id: 'mu10', name: 'أمل', x: 76, y: 20, size: 'sm', ring: '#F472B6', emoji: '🌸' },
  { id: 'mu11', name: 'طارق', x: 52, y: 86, size: 'sm', ring: '#A855F7', emoji: '🎙️' },
  { id: 'mu12', name: 'ليلى', x: 18, y: 72, size: 'sm', ring: '#34D399', emoji: '🎵' },
] as const;

export const COIN_PACKAGES = [
  { id: 'pack-100m', nameAr: 'باقة البداية (100 مليون)', nameEn: 'Starter 100M', coins: 100_000_000, bonus: 10_000_000, priceLabel: 'طلب عبر الإدارة', tier: 'basic' },
  { id: 'pack-250m', nameAr: 'باقة التميز (250 مليون)', nameEn: 'Pro 250M', coins: 250_000_000, bonus: 35_000_000, priceLabel: 'طلب عبر الإدارة', tier: 'standard' },
  { id: 'pack-500m', nameAr: 'الباقة الملكية (500 مليون)', nameEn: 'Royal 500M', coins: 500_000_000, bonus: 75_000_000, priceLabel: 'طلب عبر الإدارة', tier: 'royal' },
  { id: 'pack-1b', nameAr: 'باقة السلطان (1 مليار)', nameEn: 'Sultan 1B', coins: 1_000_000_000, bonus: 200_000_000, priceLabel: 'طلب عبر الإدارة', tier: 'vip' },
  { id: 'pack-5b', nameAr: 'باقة الأسطورة (5 مليار)', nameEn: 'Legend 5B', coins: 5_000_000_000, bonus: 1_000_000_000, priceLabel: 'طلب عبر الإدارة', tier: 'season' },
];

export const INITIAL_EVENTS: EventRecord[] = [
  {
    id: 'evt-opening',
    titleAr: 'سهرة افتتاح طفران شات الكبرى',
    titleEn: 'Tafran Chat Grand Opening Night',
    category: 'حفلة رسمية',
    dateLabel: 'الجمعة · 9:00 مساءً',
    hostName: 'إدارة طفران',
    prizeLabel: '500,000,000 كونز',
    description: 'حفل صوتي مفتوح مع موسيقى حية وتأثيرات دخول أسطورية وسحوبات على جوائز فورية.',
  },
  {
    id: 'evt-greedy-cat',
    titleAr: 'بطولة القط الجشع الأسبوعية',
    titleEn: 'Greedy Cat Weekly Cup',
    category: 'القط الجشع',
    dateLabel: 'السبت · 8:30 مساءً',
    hostName: 'صالة الألعاب',
    prizeLabel: '1,000,000,000 كونز',
    description: 'أكبر تحدي على عجلة المزرعة والقط الجشع لأعلى الأرباح داخل طفران شات.',
  },
  {
    id: 'evt-agency-league',
    titleAr: 'جولة دوري الوكالات الأسبوعي',
    titleEn: 'Weekly Agency League Round',
    category: 'تحدي وكالات',
    dateLabel: 'الأحد · 10:00 مساءً',
    hostName: 'منظمو الدوري',
    prizeLabel: '2,000,000,000 كونز',
    description: 'تنافس مباشر بين الوكالات المعتمدة على نقاط الدعم والهدايا وساعات البث المباشر.',
  },
];

export const COUNTRIES = [
  'اليمن', 'السعودية', 'الإمارات', 'مصر', 'الكويت', 'قطر', 'عُمان', 'البحرين', 'الأردن', 'العراق', 'المغرب', 'تونس', 'الجزائر', 'سوريا', 'لبنان', 'فلسطين', 'السودان', 'دولة أخرى',
];

export function formatCoins(value: string | number | bigint): string {
  try {
    if (typeof value === 'bigint') return value.toLocaleString('en-US');
    const cleaned = String(value).replace(/,/g, '').trim();
    if (/^-?[0-9]+$/.test(cleaned)) return BigInt(cleaned).toLocaleString('en-US');
    const big = BigInt(Math.floor(Number(cleaned) || 0));
    return big.toLocaleString('en-US');
  } catch {
    return String(value);
  }
}

export function formatCompactCoins(value: string | number | bigint): string {
  try {
    let big: bigint;
    if (typeof value === 'bigint') {
      big = value;
    } else {
      const cleaned = String(value).replace(/,/g, '').trim();
      big = /^-?[0-9]+$/.test(cleaned) ? BigInt(cleaned) : BigInt(Math.floor(Number(cleaned) || 0));
    }
    const neg = big < 0n ? '-' : '';
    const abs = big < 0n ? -big : big;
    const units: Array<{ divisor: bigint; suffix: string; decimals: number }> = [
      { divisor: 1_000_000_000_000_000_000n, suffix: 'Qi', decimals: 2 },
      { divisor: 1_000_000_000_000_000n, suffix: 'Q', decimals: 2 },
      { divisor: 1_000_000_000_000n, suffix: 'T', decimals: 2 },
      { divisor: 1_000_000_000n, suffix: 'B', decimals: 2 },
      { divisor: 1_000_000n, suffix: 'M', decimals: 1 },
      { divisor: 1_000n, suffix: 'K', decimals: 1 },
    ];
    for (const u of units) {
      if (abs >= u.divisor) {
        const whole = abs / u.divisor;
        const scale = u.decimals === 2 ? 100n : 10n;
        const frac = ((abs % u.divisor) * scale) / u.divisor;
        return `${neg}${whole}.${frac.toString().padStart(u.decimals, '0')}${u.suffix}`;
      }
    }
    return `${neg}${abs.toString()}`;
  } catch {
    return String(value);
  }
}
