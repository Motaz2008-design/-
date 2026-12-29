export type Language = 'ar' | 'en';

export type NavTab = 'home' | 'games' | 'moments' | 'discover' | 'activities' | 'sections' | 'maflasit' | 'profile';

export type SubView =
  | null
  | 'profile'
  | 'cp-space'
  | 'agencies'
  | 'hosts'
  | 'store'
  | 'gifts'
  | 'competitions'
  | 'events'
  | 'vip'
  | 'leaderboards'
  | 'wallet'
  | 'messages'
  | 'notifications'
  | 'aristocracy'
  | 'svip'
  | 'match'
  | 'family'
  | 'medals'
  | 'first-recharge'
  | 'anonymous-chat'
  | 'settings'
  | 'gift-history'
  | 'admin'
  | 'super-admin'
  | 'room-detail';

export interface MomentComment {
  id: string;
  authorUid: string;
  authorName: string;
  authorAvatar?: string;
  text: string;
  createdAt: string;
}

export interface MomentPost {
  id: string;
  authorUid: string;
  authorName: string;
  authorAvatar?: string;
  authorTafranId?: string;
  authorVip?: number;
  text: string;
  imageUrl?: string;
  mood?: string;
  isWhisper?: boolean;
  likes: string[];
  comments: MomentComment[];
  createdAt: string;
}

export type VoiceEffectMode =
  | 'normal'
  | 'echo'
  | 'deep'
  | 'bright'
  | 'radio'
  | 'robot'
  | 'child'
  | 'man'
  | 'cartoon';

export interface UserProfile {
  uid: string;
  tafranId: string;
  displayName: string;
  avatarUrl: string;
  coverUrl: string;
  frameId: string;
  entranceId: string;
  country: string;
  gender: 'male' | 'female' | 'hidden';
  bio: string;
  statusText: string;
  level: number;
  xp?: number;
  badges?: string[];
  vipLevel: number;
  vipExpiresAt?: string;
  agencyId: string;
  isOnline: boolean;
  showLastSeen: boolean;
  followersCount: number;
  followingCount: number;
  winsCount: number;
  giftsSent: number;
  giftsReceived: number;
  isBanned?: boolean;
  email?: string;
  isAdmin?: boolean;
  isOwner?: boolean;
  isSuperAdmin?: boolean;
  superAdminBalance?: string;
  superAdminPerms?: SuperAdminPermissions;
  age?: number;
  showAge?: boolean;
  galleryPhotos?: string[];
  visitorsCount?: number;
  followedRoomIds?: string[];
  recentRoomIds?: string[];
  joinedRoomIds?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export type RoomCategory = 'popular' | 'new' | 'featured' | 'golden' | 'agency' | 'games';

export interface VoiceSeat {
  index: number;
  userId: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  vipLevel: number;
  level: number;
  frameId: string;
  role: 'owner' | 'co-owner' | 'mod' | 'speaker';
  isMuted: boolean;
  isLocked: boolean;
  isSpeaking: boolean;
  voiceEffect?: VoiceEffectMode;
}

export interface RoomMember {
  userId: string;
  peerId: string;
  displayName: string;
  avatarUrl: string;
  vipLevel: number;
  level: number;
  entranceId?: string;
  frameId?: string;
  role: 'owner' | 'co-owner' | 'mod' | 'listener';
  joinedAt: string;
}

export interface MicRequest {
  userId: string;
  displayName: string;
  avatarUrl: string;
  vipLevel: number;
  requestedAt: string;
}

export interface RoomChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  senderVip: number;
  text: string;
  kind: 'chat' | 'gift' | 'system' | 'game' | 'entrance' | 'whisper';
  giftName?: string;
  giftValue?: number;
  imageUrl?: string;
  sticker?: string;
  createdAt: string;
}

export interface RoomSettingsConfig {
  allowGuestMic: boolean;
  allowGuestChat: boolean;
  allowGuestImages: boolean;
  ownerOnlySocialGames: boolean;
  ownerOnlyPk: boolean;
  ownerOnlySharedGames: boolean;
}

export type RoomSettingsPatch = Partial<RoomSettingsConfig> & {
  title?: string;
  description?: string;
  pinnedNotice?: string;
  autoWelcomeMessage?: string;
  theme?: 'royal' | 'palace' | 'desert' | 'obsidian' | 'emerald' | 'crimson' | 'sapphire' | 'gold' | 'midnight';
  seatCount?: number;
  diceCount?: number;
  customImageUrl?: string;
  password?: string;
  unbanUid?: string;
  supportBoost?: boolean;
};

export interface RoomActivityLogItem {
  id: string;
  actorName: string;
  action: string;
  createdAt: string;
}

export interface LuckyBagItem {
  id: string;
  scope: 'world' | 'room';
  roomId: string;
  senderUid: string;
  senderName: string;
  senderAvatar: string;
  totalCoins: string;
  remainingCoins: string;
  totalCount: number;
  claimedCount: number;
  claimedUids: string[];
  claims: Array<{ uid: string; name: string; amount: string; createdAt: string }>;
  createdAt: string;
}

export interface GlobalBroadcastEvent {
  id: string;
  senderName: string;
  senderAvatar: string;
  text: string;
  roomId: string;
  roomTitle: string;
  createdAt: string;
}

export interface GatherUsersEvent {
  id: string;
  senderName: string;
  roomId: string;
  roomTitle: string;
  createdAt: string;
}

export interface LiveRoom {
  id: string;
  ownerId: string;
  ownerName: string;
  title: string;
  description: string;
  category: RoomCategory;
  theme: 'royal' | 'palace' | 'desert' | 'obsidian' | 'emerald' | 'crimson' | 'sapphire' | 'gold' | 'midnight';
  customImageUrl?: string;
  seatCount: number;
  isPrivate: boolean;
  isLocked: boolean;
  isGolden: boolean;
  kingName?: string;
  nowPlaying?: string;
  memberCount: number;
  seats: VoiceSeat[];
  members: RoomMember[];
  micRequests: MicRequest[];
  messages: RoomChatMessage[];
  pinnedNotice?: string;
  autoWelcomeMessage?: string;
  diceCount?: number;
  groupFeeBadge?: number;
  roomSettings?: RoomSettingsConfig;
  activityLog?: RoomActivityLogItem[];
  bannedUserIds?: string[];
  groupSupportTotal?: number;
  trophyTotal?: string;
  seatSupport?: Record<string, string>;
  supporters?: Array<{ uid: string; displayName: string; total: string }>;
  rocketProgress?: number;
  activeLuckyBags?: LuckyBagItem[];
  createdAt: string;
}

export interface GiftItem {
  id: string;
  nameAr: string;
  nameEn: string;
  category:
    | 'romantic'
    | 'royal'
    | 'luxury'
    | 'legendary'
    | 'occasion'
    | 'classic'
    | 'cp'
    | 'discount'
    | 'country'
    | 'special'
    | 'vip'
    | 'video';
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  priceCoins: number;
  fullScreen: boolean;
  imageUrl?: string;
  videoUrl?: string;
  designedForId?: string;
  vipLevel?: number;
  videoDurationDays?: 10 | 20 | 30;
  emoji?: string;
  flagCode?: string;
  videoDurationSec?: number;
  ownerUid?: string;
  badgeLabel?: string;
  iconKey: string;
  accentHex: string;
}

export interface CustomCosmeticItem {
  id: string;
  kind: 'entrance' | 'frame';
  targetId: string;
  name: string;
  mediaUrl?: string;
  borderColor: string;
  glowColor: string;
  durationDays: number;
  createdAt: string;
  expiresAt: string;
}

export interface ReceivedVideoGift {
  id: string;
  giftId: string;
  giftName: string;
  imageUrl?: string;
  fromName: string;
  durationDays: 10 | 20 | 30;
  receivedAt: string;
  expiresAt: string;
  remainingDays: number;
}

export interface DiscoverCard {
  id: string;
  kind: 'agency' | 'activity';
  title: string;
  description: string;
  imageUrl: string;
  roomId: string;
  badge?: string;
  createdAt: string;
}

export interface AristocracyTier {
  id: string;
  level: number;
  nameAr: string;
  nameEn: string;
  crestEmoji: string;
  accentHex: string;
  secondaryHex: string;
  privilegesUnlocked: number;
  privilegesTotal: number;
  dailyDiamonds: number;
  wednesdayPack: number;
  fridayPack: number;
  perksAr: string[];
}

export interface SvipTierConfig {
  level: number;
  code: string;
  nameAr: string;
  requiredPoints: number;
  accentHex: string;
  bgGradient: string;
  perksUnlocked: number;
  perksTotal: number;
  celebrationGift: string;
  dailyMicGift: string;
  weeklyRechargeGift: string;
}

export interface MedalItem {
  id: string;
  nameAr: string;
  descAr: string;
  emoji: string;
  tier: 'bronze' | 'silver' | 'gold' | 'mythic';
  requirement: string;
  unlocked: boolean;
}

export interface FamilyGroup {
  id: string;
  name: string;
  flag: string;
  description: string;
  membersCount: number;
  activityScore: number;
  tag: 'popular' | 'new' | 'agency';
  badges: string[];
  promoBadge?: string;
}

export interface GiftEventPayload {
  id: string;
  roomId: string;
  gift: GiftItem;
  senderName: string;
  recipientName: string;
  isGroupGift: boolean;
  durationMs?: number;
  createdAt: string;
}

export interface EntranceEventPayload {
  id: string;
  userId: string;
  displayName: string;
  avatarUrl: string;
  vipLevel: number;
  entranceId: string;
  frameId: string;
  createdAt: string;
}

export interface EntranceEffectItem {
  id: string;
  nameAr: string;
  nameEn: string;
  taglineAr: string;
  taglineEn: string;
  accentHex: string;
  secondaryHex: string;
  imageUrl?: string;
}

export interface VipTierConfig {
  level: number;
  nameAr: string;
  nameEn: string;
  requiredPoints: number;
  dailyBonusCoins?: number;
  color: string;
  secondaryColor?: string;
  frameId: string;
  entranceId: string;
  crestImage?: string;
  perksAr: string[];
}

export interface GreedyCatItem {
  id: string;
  nameAr: string;
  nameEn: string;
  emoji: string;
  multiplier: number;
  group: 'salad' | 'bbq';
  color: string;
}

export interface GreedyCatRoundRecord {
  round: number;
  winningItemId: string;
  emoji: string;
  nameAr: string;
  multiplier: number;
  playersCount?: number;
  createdAt: string;
}

export interface GreedyCatPlayerBetSummary {
  uid: string;
  displayName: string;
  avatarUrl?: string;
  totalBet: string;
  bets: Record<string, string>;
  totalFeathers: number;
}

export interface GreedyCatPlayerResult {
  uid: string;
  displayName: string;
  avatarUrl?: string;
  rank: number;
  totalBet: string;
  totalWin: string;
  net: string;
  feathersEarned: number;
  totalFeathers: number;
  won: boolean;
  bets: Record<string, string>;
}

export interface GreedyCatRoundResult {
  round: number;
  winningItemId: string;
  winningIndex: number;
  emoji: string;
  nameAr: string;
  multiplier: number;
  totalPool: string;
  rankings: GreedyCatPlayerResult[];
  resolvedAt: string;
}

export interface GreedyCatLeaderboardEntry {
  uid: string;
  displayName: string;
  avatarUrl?: string;
  totalFeathers: number;
  totalWins: number;
  totalRounds: number;
  totalReward: string;
  lastSeenAt: string;
}

export interface GreedyCatLiveState {
  phase: 'betting' | 'result';
  round: number;
  durationMs: number;
  resultDurationMs: number;
  phaseStartedAt: number;
  endsAt: number;
  serverTime: number;
  totalPool: string;
  activePlayers: GreedyCatPlayerBetSummary[];
  lastResult: GreedyCatRoundResult | null;
  history: GreedyCatRoundRecord[];
  leaderboard: GreedyCatLeaderboardEntry[];
  blockedSlots?: string[];
  activeSlots?: string[];
}

export interface EconomyOverview {
  totalSupply: string;
  centralReserve: string;
  circulating: string;
  treasuryFromGifts: string;
  dailyRewardAmount: number;
  transferLimit: number;
  minRechargeAmount: number;
  transactionCount: number;
  recentTransactions: CoinTransaction[];
}

export interface CoinTransaction {
  id: string;
  type: 'welcome' | 'daily_reward' | 'transfer' | 'gift' | 'exchange' | 'game_reward' | 'admin_adjust' | 'admin_recharge' | 'competition_prize';
  fromUid: string;
  fromName: string;
  toUid: string;
  toName: string;
  amount: string;
  note: string;
  createdAt: string;
}

export interface WalletSummary {
  uid: string;
  tafranId?: string;
  balance: string;
  earningsBalance: string;
  lastDailyClaim: string | null;
  lastDailyClaimAt?: string | null;
  totalSent: string;
  totalReceived: string;
  xp?: number;
  level?: number;
  badges?: string[];
  isBanned?: boolean;
  transactions: CoinTransaction[];
}

export interface PhoneAccountSlot {
  slot: 1 | 2 | 3;
  uid: string;
  tafranId: string;
  displayName: string;
  avatarUrl: string;
  balance: string;
  earningsBalance: string;
  level: number;
  xp: number;
  isBanned: boolean;
  isPrimary: boolean;
  createdAt: string;
}

export interface AgencyServerRecord {
  id: string;
  name: string;
  code: string;
  description: string;
  logoUrl?: string;
  ownerUid: string;
  ownerTafranId: string;
  ownerName: string;
  agentUid: string;
  agentTafranId: string;
  agentName: string;
  supervisors: Array<{ uid: string; tafranId: string; name: string; role: 'supervisor' | 'moderator'; assignedAt: string }>;
  hosts: Array<{ uid: string; tafranId: string; name: string; gender: 'male' | 'female'; joinedAt: string }>;
  members: Array<{ uid: string; tafranId: string; name: string; joinedAt: string }>;
  points: number;
  activityScore: number;
  achievementsCount: number;
  challengesWon: number;
  rankScore?: number;
  status: 'approved' | 'suspended';
  createdAt: string;
}

export interface AgencyChallengeRecord {
  id: string;
  title: string;
  description: string;
  prizeCoins: string;
  targetPoints: number;
  participants: Array<{ agencyId: string; agencyName: string; score: number }>;
  winnerAgencyId?: string;
  winnerAgencyName?: string;
  status: 'active' | 'completed';
  createdBy: string;
  createdAt: string;
}

export interface AdminAuditEntry {
  id: string;
  adminEmail: string;
  action: string;
  target: string;
  details: string;
  createdAt: string;
}

export interface AdminNotificationItem {
  id: string;
  title: string;
  body: string;
  targetUid: string;
  targetTafranId?: string;
  createdBy: string;
  createdAt: string;
}

export interface LoanRequestRecord {
  id: string;
  uid: string;
  tafranId: string;
  displayName: string;
  avatarUrl?: string;
  amount: string;
  status: 'pending' | 'approved' | 'rejected';
  resolvedBy?: string;
  resolvedAt?: string;
  createdAt: string;
}

export interface BannedUserItem {
  uid: string;
  tafranId: string;
  displayName: string;
  balance: string;
}

export interface GameConfigItem {
  id: string;
  nameAr: string;
  nameEn?: string;
  descriptionAr?: string;
  enabled: boolean;
  minBet: string;
  maxBet: string;
  accentHex?: string;
  badge: string;
}

export interface AgencyRecord {
  id: string;
  ownerId: string;
  ownerName: string;
  name: string;
  code: string;
  description: string;
  monthlyTarget: number;
  points: number;
  membersCount: number;
  hostsCount: number;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface HostApplication {
  id: string;
  userId: string;
  displayName: string;
  agencyId: string;
  note: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface CompetitionRecord {
  id: string;
  title: string;
  description: string;
  cadence: 'daily' | 'weekly' | 'monthly' | 'agency';
  prizeCoins: number;
  maxParticipants: number;
  status: 'active' | 'upcoming' | 'ended';
  createdAt: string;
}

export interface EventRecord {
  id: string;
  titleAr: string;
  titleEn: string;
  category: string;
  dateLabel: string;
  hostName: string;
  prizeLabel: string;
  description: string;
}

export interface AnnouncementRecord {
  id: string;
  title: string;
  body: string;
  createdBy: string;
  createdAt: string;
}

export interface DirectMessageRecord {
  id: string;
  threadId: string;
  senderId: string;
  recipientId: string;
  senderName: string;
  text: string;
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  title: string;
  body: string;
  kind: 'gift' | 'message' | 'invite' | 'competition' | 'agency' | 'system' | 'reward';
  read: boolean;
  createdAt: string;
}

export interface ReportRecord {
  id: string;
  reporterId: string;
  targetType: 'user' | 'room' | 'message';
  targetId: string;
  reason: string;
  status: 'open' | 'reviewed' | 'resolved';
  createdAt: string;
}

export interface SuperAdminPermissions {
  addCoins: boolean;
  manageBanners: boolean;
  banUsers: boolean;
  phoneBan: boolean;
  unbanUsers: boolean;
  changeIds: boolean;
  sendGifts: boolean;
  manageEvents: boolean;
}

export interface SuperAdminRecord {
  uid: string;
  tafranId: string;
  displayName: string;
  avatarUrl?: string;
  promotedAt: string;
  updatedAt?: string;
  promotedBy: string;
  suspended: boolean;
  adminBalance: string;
  permissions: SuperAdminPermissions;
}

export interface SuperAdminAuditEntry {
  id: string;
  actorUid: string;
  actorName: string;
  actorTafranId: string;
  action: string;
  target: string;
  details: string;
  createdAt: string;
}

export interface VideoCallSession {
  callId: string;
  direction: 'outgoing' | 'incoming';
  peerUid: string;
  peerTafranId: string;
  peerName: string;
  peerAvatar: string;
  status: 'ringing' | 'connecting' | 'connected' | 'ended';
}

export interface CarromRoomMatch {
  roomId: string;
  maxPlayers: 2 | 4;
  status: 'lobby' | 'playing' | 'finished';
  players: Array<{
    uid: string;
    tafranId: string;
    displayName: string;
    avatarUrl: string;
    seatIndex: number;
    score: number;
  }>;
  turnSeatIndex: number;
  winnerUid?: string | null;
  winnerName?: string | null;
  roundNumber: number;
  lastShot?: {
    byUid: string;
    strikerX: number;
    angle: number;
    power: number;
    ts: number;
  } | null;
}

