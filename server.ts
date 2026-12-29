import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
let FIREBASE_API_KEY = '';
let FIREBASE_PROJECT_ID = '';
let FIREBASE_DATABASE_ID = '(default)';
try {
  const cfg = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8'));
  FIREBASE_API_KEY = String(cfg.apiKey || '');
  FIREBASE_PROJECT_ID = String(cfg.projectId || '');
  FIREBASE_DATABASE_ID = String(cfg.firestoreDatabaseId || '(default)');
} catch {
  FIREBASE_API_KEY = '';
  FIREBASE_PROJECT_ID = '';
  FIREBASE_DATABASE_ID = '(default)';
}

const ADMIN_OWNER_EMAIL = 'motazayash2008@gmail.com';
const OWNER_CONTROL_ID = '100001';
const OWNER_BALANCE_VERSION = 3;
const AVATAR_RESET_VERSION = 2;
const OWNER_INITIAL_BALANCE = 9_999_999_999_999_999_999n; // 9,999,999,999,999,999,999 virtual COINS for verified primary owner account ONLY
const TOTAL_SUPPLY = 9_999_999_999_999_999_999n; // Separate Admin Master Reserve (19 nines, exact BigInt) — never auto-distributed
const RESERVE_VERSION = 3;
const WELCOME_GRANT = 10_000_000n; // 10M virtual entertainment COINS welcome balance
const DAILY_REWARD = 1_000_000_000n; // 1 billion daily reward
const MAX_TRANSFER_LIMIT = 5_000_000_000n;
const MIN_RECHARGE_AMOUNT = 1n; // Admin can specify any custom recharge amount >= 1 COINS

// Server-authoritative gift catalog prices
const SERVER_GIFTS: Record<string, { nameAr: string; nameEn: string; price: bigint; fullScreen: boolean; iconKey: string; accentHex: string; rarity: string; category: string; emoji?: string; flagCode?: string; badgeLabel?: string }> = {
  rose: { nameAr: 'وردة طفران', nameEn: 'Tafran Rose', price: 50n, fullScreen: false, iconKey: 'rose', accentHex: '#F43F5E', rarity: 'common', category: 'classic' },
  heart: { nameAr: 'قلب المودة', nameEn: 'Royal Heart', price: 100n, fullScreen: false, iconKey: 'heart', accentHex: '#EC4899', rarity: 'common', category: 'classic' },
  star: { nameAr: 'نجمة السهرة', nameEn: 'Evening Star', price: 200n, fullScreen: false, iconKey: 'star', accentHex: '#FBBF24', rarity: 'common', category: 'classic' },
  crown: { nameAr: 'تاج الفضة', nameEn: 'Silver Crown', price: 500n, fullScreen: false, iconKey: 'crown', accentHex: '#CBD5E1', rarity: 'rare', category: 'royal' },
  diamond: { nameAr: 'ألماسة بنفسجية', nameEn: 'Amethyst Diamond', price: 1200n, fullScreen: false, iconKey: 'gem', accentHex: '#A855F7', rarity: 'rare', category: 'royal' },
  'gold-bar': { nameAr: 'سبيكة ذهب', nameEn: 'Gold Bullion', price: 2500n, fullScreen: false, iconKey: 'award', accentHex: '#D4AF37', rarity: 'rare', category: 'luxury' },
  falcon: { nameAr: 'صقر العرب', nameEn: 'Arabian Falcon', price: 5000n, fullScreen: false, iconKey: 'feather', accentHex: '#F59E0B', rarity: 'epic', category: 'royal' },
  'lux-mic': { nameAr: 'مايكروفون فاخر', nameEn: 'Luxurious Mic', price: 6000n, fullScreen: false, iconKey: 'crown', accentHex: '#FBBF24', rarity: 'rare', category: 'luxury', emoji: '🎙️', badgeLabel: '3D' },
  'sports-car': { nameAr: 'سيارة ملكية', nameEn: 'Royal Hypercar', price: 10000n, fullScreen: false, iconKey: 'car', accentHex: '#9333EA', rarity: 'epic', category: 'luxury' },
  yacht: { nameAr: 'يخت الخليج', nameEn: 'Gulf Superyacht', price: 25000n, fullScreen: false, iconKey: 'anchor', accentHex: '#38BDF8', rarity: 'epic', category: 'luxury' },
  'royal-jet': { nameAr: 'طائرة طفران الخاصة', nameEn: 'Tafran Private Jet', price: 50000n, fullScreen: false, iconKey: 'plane', accentHex: '#E2E8F0', rarity: 'legendary', category: 'legendary', badgeLabel: '3D' },
  'royal-palace': { nameAr: 'قصر الذهب الملكي', nameEn: 'Golden Royal Palace', price: 75000n, fullScreen: false, iconKey: 'castle', accentHex: '#F59E0B', rarity: 'legendary', category: 'legendary', badgeLabel: '3D' },
  'royal-lion': { nameAr: 'أسد طفران الأسطوري', nameEn: 'Tafran Mythic Lion', price: 100000n, fullScreen: false, iconKey: 'crown', accentHex: '#D4AF37', rarity: 'legendary', category: 'legendary', badgeLabel: '3D' },
  'new-year-express': { nameAr: 'قطار رأس السنة', nameEn: 'New Year Express', price: 5000000n, fullScreen: false, iconKey: 'crown', accentHex: '#F59E0B', rarity: 'legendary', category: 'legendary', emoji: '🚂', badgeLabel: '3D' },
  'celebrate-cruise': { nameAr: 'يخت الاحتفال الملكي', nameEn: 'Celebrate Cruise', price: 5000000n, fullScreen: false, iconKey: 'anchor', accentHex: '#38BDF8', rarity: 'legendary', category: 'legendary', emoji: '🚢', badgeLabel: '3D' },
  'room-party': { nameAr: 'حفلة الغرفة الكبرى', nameEn: 'Room Party', price: 10000000n, fullScreen: false, iconKey: 'crown', accentHex: '#D4AF37', rarity: 'legendary', category: 'legendary', emoji: '🎉', badgeLabel: '3D' },
  'anim-rocket': { nameAr: 'صاروخ الشهرة', nameEn: 'Fame Rocket', price: 15000n, fullScreen: false, iconKey: 'star', accentHex: '#F59E0B', rarity: 'epic', category: 'royal', emoji: '🚀', badgeLabel: 'ANIM' },
  'anim-phoenix': { nameAr: 'طائر العنقاء الذهبي', nameEn: 'Golden Phoenix', price: 85000n, fullScreen: false, iconKey: 'feather', accentHex: '#F97316', rarity: 'legendary', category: 'legendary', emoji: '🦅', badgeLabel: 'ANIM' },
  'anim-butterflies': { nameAr: 'فراشات الماس', nameEn: 'Diamond Butterflies', price: 3500n, fullScreen: false, iconKey: 'heart', accentHex: '#38BDF8', rarity: 'rare', category: 'classic', emoji: '🦋', badgeLabel: 'ANIM' },
  'anim-magic-wand': { nameAr: 'عصا السحر الذهبية', nameEn: 'Golden Wand', price: 7500n, fullScreen: false, iconKey: 'star', accentHex: '#EAB308', rarity: 'rare', category: 'luxury', emoji: '🪄', badgeLabel: 'ANIM' },
  'anim-bouquet': { nameAr: 'باقة الورد الملكية', nameEn: 'Royal Bouquet', price: 750n, fullScreen: false, iconKey: 'rose', accentHex: '#FB7185', rarity: 'common', category: 'classic', emoji: '💐', badgeLabel: 'ANIM' },
  'anim-confetti': { nameAr: 'شرارات الاحتفال', nameEn: 'Party Sparkles', price: 400n, fullScreen: false, iconKey: 'star', accentHex: '#F472B6', rarity: 'common', category: 'classic', emoji: '🎊', badgeLabel: 'ANIM' },
  'cp-balloon': { nameAr: 'بالون الرومانسية', nameEn: 'Balloon Romance', price: 899999n, fullScreen: false, iconKey: 'heart', accentHex: '#EC4899', rarity: 'legendary', category: 'cp', emoji: '🎈', badgeLabel: 'CP' },
  'cp-date': { nameAr: 'موعد رومانسي', nameEn: 'Romantic Date', price: 888888n, fullScreen: false, iconKey: 'heart', accentHex: '#F472B6', rarity: 'legendary', category: 'cp', emoji: '💞', badgeLabel: 'CP' },
  'cp-fireworks': { nameAr: 'ألعاب نارية للحب', nameEn: 'Fireworks Love', price: 799999n, fullScreen: false, iconKey: 'heart', accentHex: '#FB7185', rarity: 'legendary', category: 'cp', emoji: '🎆', badgeLabel: 'CP' },
  'cp-dance': { nameAr: 'رقصة القمر', nameEn: 'Dance With Me', price: 777777n, fullScreen: false, iconKey: 'heart', accentHex: '#D946EF', rarity: 'legendary', category: 'cp', emoji: '💃', badgeLabel: 'CP' },
  'cp-wedding': { nameAr: 'زفاف الكريستال', nameEn: 'Crystal Wedding', price: 1000000n, fullScreen: false, iconKey: 'gem', accentHex: '#E879F9', rarity: 'legendary', category: 'cp', emoji: '💍', badgeLabel: '3D' },
  'cp-masquerade': { nameAr: 'حفلة الأقنعة', nameEn: 'Masquerade Ball', price: 520000n, fullScreen: false, iconKey: 'star', accentHex: '#A855F7', rarity: 'epic', category: 'cp', emoji: '🎭', badgeLabel: 'CP' },
  'lucky-ball': { nameAr: 'الكرة الذهبية', nameEn: 'Golden Soccer', price: 500n, fullScreen: false, iconKey: 'award', accentHex: '#FBBF24', rarity: 'common', category: 'discount', emoji: '⚽', badgeLabel: 'LUCK' },
  'jersey-gold': { nameAr: 'قميص البطل الذهبي', nameEn: 'Gold Jersey', price: 8000n, fullScreen: false, iconKey: 'star', accentHex: '#F59E0B', rarity: 'rare', category: 'discount', emoji: '👕', badgeLabel: 'HOT' },
  'jersey-red': { nameAr: 'قميص الأساطير الأحمر', nameEn: 'Red Jersey', price: 8000n, fullScreen: false, iconKey: 'star', accentHex: '#EF4444', rarity: 'rare', category: 'discount', emoji: '🥋', badgeLabel: 'HOT' },
  'lucky-hibubu': { nameAr: 'تميمة هيبوبو', nameEn: 'Hibubu Mascot', price: 10000n, fullScreen: false, iconKey: 'heart', accentHex: '#38BDF8', rarity: 'epic', category: 'discount', emoji: '🐰', badgeLabel: 'JACK' },
  'lucky-eagle': { nameAr: 'صقر البطولة', nameEn: 'Clutch Eagle', price: 50000n, fullScreen: false, iconKey: 'feather', accentHex: '#D4AF37', rarity: 'epic', category: 'discount', emoji: '🦅', badgeLabel: 'JACK' },
  'lucky-lips': { nameAr: 'قبلة الحظ', nameEn: 'Lucky Lips', price: 1000n, fullScreen: false, iconKey: 'heart', accentHex: '#F43F5E', rarity: 'common', category: 'discount', emoji: '💋' },
  'lucky-clover': { nameAr: 'برسيم الحظ', nameEn: 'Lucky Clover', price: 300n, fullScreen: false, iconKey: 'star', accentHex: '#22C55E', rarity: 'common', category: 'discount', emoji: '🍀' },
  'lucky-bells': { nameAr: 'أجراس الذهب', nameEn: 'Golden Bells', price: 1500n, fullScreen: false, iconKey: 'award', accentHex: '#FBBF24', rarity: 'rare', category: 'discount', emoji: '🔔' },
  // جميع أعلام الدول العربية الـ 22 متحركة
  'flag-sa': { nameAr: 'علم السعودية', nameEn: 'Saudi Arabia', price: 1000n, fullScreen: false, iconKey: 'star', accentHex: '#16A34A', rarity: 'rare', category: 'country', emoji: '🇸🇦', flagCode: 'SA', badgeLabel: 'KSA' },
  'flag-ye': { nameAr: 'علم اليمن', nameEn: 'Yemen', price: 1000n, fullScreen: false, iconKey: 'star', accentHex: '#DC2626', rarity: 'rare', category: 'country', emoji: '🇾🇪', flagCode: 'YE', badgeLabel: 'YEM' },
  'flag-eg': { nameAr: 'علم مصر', nameEn: 'Egypt', price: 1000n, fullScreen: false, iconKey: 'star', accentHex: '#C8102E', rarity: 'rare', category: 'country', emoji: '🇪🇬', flagCode: 'EG', badgeLabel: 'EGY' },
  'flag-ae': { nameAr: 'علم الإمارات', nameEn: 'UAE', price: 1000n, fullScreen: false, iconKey: 'star', accentHex: '#00732F', rarity: 'rare', category: 'country', emoji: '🇦🇪', flagCode: 'AE', badgeLabel: 'UAE' },
  'flag-kw': { nameAr: 'علم الكويت', nameEn: 'Kuwait', price: 1000n, fullScreen: false, iconKey: 'star', accentHex: '#007A3D', rarity: 'rare', category: 'country', emoji: '🇰🇼', flagCode: 'KW', badgeLabel: 'KWT' },
  'flag-qa': { nameAr: 'علم قطر', nameEn: 'Qatar', price: 1000n, fullScreen: false, iconKey: 'star', accentHex: '#8A1538', rarity: 'rare', category: 'country', emoji: '🇶🇦', flagCode: 'QA', badgeLabel: 'QAT' },
  'flag-bh': { nameAr: 'علم البحرين', nameEn: 'Bahrain', price: 1000n, fullScreen: false, iconKey: 'star', accentHex: '#CE1126', rarity: 'rare', category: 'country', emoji: '🇧🇭', flagCode: 'BH', badgeLabel: 'BHR' },
  'flag-om': { nameAr: 'علم عُمان', nameEn: 'Oman', price: 1000n, fullScreen: false, iconKey: 'star', accentHex: '#DB161B', rarity: 'rare', category: 'country', emoji: '🇴🇲', flagCode: 'OM', badgeLabel: 'OMN' },
  'flag-jo': { nameAr: 'علم الأردن', nameEn: 'Jordan', price: 1000n, fullScreen: false, iconKey: 'star', accentHex: '#007A3D', rarity: 'rare', category: 'country', emoji: '🇯🇴', flagCode: 'JO', badgeLabel: 'JOR' },
  'flag-ps': { nameAr: 'علم فلسطين', nameEn: 'Palestine', price: 1000n, fullScreen: false, iconKey: 'star', accentHex: '#007A3D', rarity: 'rare', category: 'country', emoji: '🇵🇸', flagCode: 'PS', badgeLabel: 'PSE' },
  'flag-lb': { nameAr: 'علم لبنان', nameEn: 'Lebanon', price: 1000n, fullScreen: false, iconKey: 'star', accentHex: '#ED1C24', rarity: 'rare', category: 'country', emoji: '🇱🇧', flagCode: 'LB', badgeLabel: 'LBN' },
  'flag-sy': { nameAr: 'علم سوريا', nameEn: 'Syria', price: 1000n, fullScreen: false, iconKey: 'star', accentHex: '#007A3D', rarity: 'rare', category: 'country', emoji: '🇸🇾', flagCode: 'SY', badgeLabel: 'SYR' },
  'flag-iq': { nameAr: 'علم العراق', nameEn: 'Iraq', price: 1000n, fullScreen: false, iconKey: 'star', accentHex: '#CE1126', rarity: 'rare', category: 'country', emoji: '🇮🇶', flagCode: 'IQ', badgeLabel: 'IRQ' },
  'flag-ma': { nameAr: 'علم المغرب', nameEn: 'Morocco', price: 1000n, fullScreen: false, iconKey: 'star', accentHex: '#C1272D', rarity: 'rare', category: 'country', emoji: '🇲🇦', flagCode: 'MA', badgeLabel: 'MAR' },
  'flag-dz': { nameAr: 'علم الجزائر', nameEn: 'Algeria', price: 1000n, fullScreen: false, iconKey: 'star', accentHex: '#006233', rarity: 'rare', category: 'country', emoji: '🇩🇿', flagCode: 'DZ', badgeLabel: 'DZA' },
  'flag-tn': { nameAr: 'علم تونس', nameEn: 'Tunisia', price: 1000n, fullScreen: false, iconKey: 'star', accentHex: '#E70013', rarity: 'rare', category: 'country', emoji: '🇹🇳', flagCode: 'TN', badgeLabel: 'TUN' },
  'flag-ly': { nameAr: 'علم ليبيا', nameEn: 'Libya', price: 1000n, fullScreen: false, iconKey: 'star', accentHex: '#239E46', rarity: 'rare', category: 'country', emoji: '🇱🇾', flagCode: 'LY', badgeLabel: 'LBY' },
  'flag-sd': { nameAr: 'علم السودان', nameEn: 'Sudan', price: 1000n, fullScreen: false, iconKey: 'star', accentHex: '#007229', rarity: 'rare', category: 'country', emoji: '🇸🇩', flagCode: 'SD', badgeLabel: 'SDN' },
  'flag-mr': { nameAr: 'علم موريتانيا', nameEn: 'Mauritania', price: 1000n, fullScreen: false, iconKey: 'star', accentHex: '#00A95C', rarity: 'rare', category: 'country', emoji: '🇲🇷', flagCode: 'MR', badgeLabel: 'MRT' },
  'flag-so': { nameAr: 'علم الصومال', nameEn: 'Somalia', price: 1000n, fullScreen: false, iconKey: 'star', accentHex: '#4189DD', rarity: 'rare', category: 'country', emoji: '🇸🇴', flagCode: 'SO', badgeLabel: 'SOM' },
  'flag-dj': { nameAr: 'علم جيبوتي', nameEn: 'Djibouti', price: 1000n, fullScreen: false, iconKey: 'star', accentHex: '#6AB2E7', rarity: 'rare', category: 'country', emoji: '🇩🇯', flagCode: 'DJ', badgeLabel: 'DJI' },
  'flag-km': { nameAr: 'علم جزر القمر', nameEn: 'Comoros', price: 1000n, fullScreen: false, iconKey: 'star', accentHex: '#3A75C4', rarity: 'rare', category: 'country', emoji: '🇰🇲', flagCode: 'KM', badgeLabel: 'COM' },
  'country-yem-place': { nameAr: 'باب اليمن – صنعاء', nameEn: 'YEM Place', price: 3000n, fullScreen: false, iconKey: 'castle', accentHex: '#F59E0B', rarity: 'epic', category: 'country', emoji: '🏰', badgeLabel: 'YEM' },
  'special-top1': { nameAr: 'إطار TOP 1 الذهبي', nameEn: 'TOP 1 Frame', price: 300000n, fullScreen: false, iconKey: 'crown', accentHex: '#FDE68A', rarity: 'legendary', category: 'special', emoji: '🥇', badgeLabel: 'TOP1' },
  'special-top2': { nameAr: 'إطار TOP 2 الفضي', nameEn: 'TOP 2 Frame', price: 300000n, fullScreen: false, iconKey: 'crown', accentHex: '#CBD5E1', rarity: 'legendary', category: 'special', emoji: '🥈', badgeLabel: 'TOP2' },
  'special-top3': { nameAr: 'إطار TOP 3 البرونزي', nameEn: 'TOP 3 Frame', price: 300000n, fullScreen: false, iconKey: 'crown', accentHex: '#F59E0B', rarity: 'legendary', category: 'special', emoji: '🥉', badgeLabel: 'TOP3' },
  'special-id-joker': { nameAr: 'إطار ID: JOKER', nameEn: 'ID: JOKER', price: 300000n, fullScreen: false, iconKey: 'star', accentHex: '#A855F7', rarity: 'legendary', category: 'special', emoji: '🃏', badgeLabel: '3D' },
  'special-id-800': { nameAr: 'إطار ID: 800', nameEn: 'ID: 800', price: 300000n, fullScreen: false, iconKey: 'gem', accentHex: '#D4AF37', rarity: 'legendary', category: 'special', emoji: '💎', badgeLabel: '3D' },
  'special-id-dz': { nameAr: 'إطار ID: DZ', nameEn: 'ID: DZ', price: 300000n, fullScreen: false, iconKey: 'award', accentHex: '#22C55E', rarity: 'legendary', category: 'special', emoji: '🛡️', badgeLabel: '3D' },
};

// --- Server-Authoritative Greedy Cat (القط الجشع / لعبة المزرعة) ---
interface GreedySlot {
  id: string;
  nameAr: string;
  emoji: string;
  multiplier: number;
  group: 'salad' | 'bbq';
  weight: number;
}

const GREEDY_ROUND_DURATION_MS = 20_000; // Exact 20 seconds per round
const GREEDY_RESULT_DURATION_MS = 6_000; // 6 seconds synchronized result display before next round auto-starts
const GREEDY_STATE_DIR = path.resolve(__dirname, '.tafran_data');
const GREEDY_STATE_FILE = path.join(GREEDY_STATE_DIR, 'greedy_state.json');

// Full 8-item Greedy Cat farm wheel — ALL 8 items permanently open for betting every round
const GREEDY_CAT_SLOTS: GreedySlot[] = [
  { id: 'tomato', nameAr: 'طماطم', emoji: '🍅', multiplier: 5, group: 'salad', weight: 28 },
  { id: 'cow', nameAr: 'بقر', emoji: '🐄', multiplier: 15, group: 'bbq', weight: 8 },
  { id: 'pepper', nameAr: 'فلفل أحمر', emoji: '🌶️', multiplier: 5, group: 'salad', weight: 28 },
  { id: 'fish', nameAr: 'سمك', emoji: '🐟', multiplier: 25, group: 'bbq', weight: 5 },
  { id: 'carrot', nameAr: 'جزر', emoji: '🥕', multiplier: 5, group: 'salad', weight: 28 },
  { id: 'shrimp', nameAr: 'جمبري', emoji: '🦐', multiplier: 10, group: 'bbq', weight: 12 },
  { id: 'corn', nameAr: 'ذرة', emoji: '🌽', multiplier: 5, group: 'salad', weight: 28 },
  { id: 'sheep', nameAr: 'خروف', emoji: '🐑', multiplier: 100, group: 'bbq', weight: 1 },
];
const GREEDY_MIN_BET = 1_000n;

interface GreedyPlayerStats {
  uid: string;
  displayName: string;
  avatarUrl: string;
  totalFeathers: number;
  totalWins: number;
  totalRounds: number;
  totalReward: bigint;
  lastSeenAt: string;
}

interface ActiveRoundBet {
  uid: string;
  displayName: string;
  avatarUrl: string;
  roomId: string;
  bets: Record<string, bigint>;
  totalBet: bigint;
}

interface GreedyPlayerResultPayload {
  uid: string;
  displayName: string;
  avatarUrl: string;
  rank: number;
  totalBet: string;
  totalWin: string;
  net: string;
  feathersEarned: number;
  totalFeathers: number;
  won: boolean;
  bets: Record<string, string>;
}

interface GreedyRoundResultPayload {
  round: number;
  winningItemId: string;
  winningIndex: number;
  emoji: string;
  nameAr: string;
  multiplier: number;
  totalPool: string;
  rankings: GreedyPlayerResultPayload[];
  resolvedAt: string;
}

let greedyRoundCounter = 1001;
let greedyPhase: 'betting' | 'result' = 'betting';
let greedyPhaseStartedAt = Date.now();
let greedyPhaseEndsAt = Date.now() + GREEDY_ROUND_DURATION_MS;
let greedyTimer: ReturnType<typeof setTimeout> | null = null;
let lastGreedyResult: GreedyRoundResultPayload | null = null;
const greedyHistory: Array<{ round: number; winningItemId: string; emoji: string; nameAr: string; multiplier: number; playersCount: number; createdAt: string }> = [];
const greedyPlayers = new Map<string, GreedyPlayerStats>();
const currentRoundBets = new Map<string, ActiveRoundBet>();

function loadGreedyPersistence() {
  try {
    if (!fs.existsSync(GREEDY_STATE_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(GREEDY_STATE_FILE, 'utf-8')) as {
      roundCounter?: number;
      history?: typeof greedyHistory;
      lastResult?: GreedyRoundResultPayload | null;
      players?: Array<{
        uid: string;
        displayName: string;
        avatarUrl?: string;
        totalFeathers: number;
        totalWins: number;
        totalRounds: number;
        totalReward: string;
        lastSeenAt: string;
      }>;
    };
    if (typeof raw.roundCounter === 'number' && raw.roundCounter >= 1) {
      greedyRoundCounter = raw.roundCounter;
    }
    if (Array.isArray(raw.history)) {
      greedyHistory.splice(0, greedyHistory.length, ...raw.history.slice(0, 40));
    }
    if (raw.lastResult) {
      lastGreedyResult = raw.lastResult;
    }
    if (Array.isArray(raw.players)) {
      for (const p of raw.players) {
        if (!p?.uid) continue;
        greedyPlayers.set(p.uid, {
          uid: p.uid,
          displayName: String(p.displayName || 'لاعب طفران').slice(0, 60),
          avatarUrl: String(p.avatarUrl || '').slice(0, 500),
          totalFeathers: Math.max(0, Math.floor(Number(p.totalFeathers) || 0)),
          totalWins: Math.max(0, Math.floor(Number(p.totalWins) || 0)),
          totalRounds: Math.max(0, Math.floor(Number(p.totalRounds) || 0)),
          totalReward: BigInt(/^[0-9]+$/.test(String(p.totalReward || '0')) ? String(p.totalReward) : '0'),
          lastSeenAt: String(p.lastSeenAt || new Date().toISOString()),
        });
      }
    }
  } catch {
    // start fresh cleanly if file is absent or corrupt
  }
}

let greedySaveTimer: NodeJS.Timeout | null = null;
function scheduleGreedySave() {
  if (greedySaveTimer) return;
  greedySaveTimer = setTimeout(() => {
    greedySaveTimer = null;
    saveGreedyPersistence();
  }, 400);
}

function saveGreedyPersistence() {
  try {
    if (!fs.existsSync(GREEDY_STATE_DIR)) {
      fs.mkdirSync(GREEDY_STATE_DIR, { recursive: true });
    }
    const payload = {
      roundCounter: greedyRoundCounter,
      history: greedyHistory.slice(0, 40),
      lastResult: lastGreedyResult,
      players: Array.from(greedyPlayers.values()).map((p) => ({
        uid: p.uid,
        displayName: p.displayName,
        avatarUrl: p.avatarUrl,
        totalFeathers: p.totalFeathers,
        totalWins: p.totalWins,
        totalRounds: p.totalRounds,
        totalReward: p.totalReward.toString(),
        lastSeenAt: p.lastSeenAt,
      })),
    };
    fs.writeFileSync(GREEDY_STATE_FILE, JSON.stringify(payload), 'utf-8');
  } catch {
    // ignore read-only disk environments
  }
}

loadGreedyPersistence();

function ensureGreedyPlayer(uid: string, displayName: string, avatarUrl = ''): GreedyPlayerStats {
  let entry = greedyPlayers.get(uid);
  const cleanName = displayName.trim().slice(0, 60);
  if (!entry) {
    entry = {
      uid,
      displayName: cleanName || 'لاعب طفران',
      avatarUrl: avatarUrl.slice(0, 500),
      totalFeathers: 0,
      totalWins: 0,
      totalRounds: 0,
      totalReward: 0n,
      lastSeenAt: new Date().toISOString(),
    };
    greedyPlayers.set(uid, entry);
  } else {
    if (cleanName && cleanName !== 'مستخدم طفران') entry.displayName = cleanName;
    if (avatarUrl) entry.avatarUrl = avatarUrl.slice(0, 500);
    entry.lastSeenAt = new Date().toISOString();
  }
  return entry;
}

function rollGreedyCat(_roundNum: number): GreedySlot {
  // Draw fairly across ALL 9 unlocked wheel slots
  const totalWeight = GREEDY_CAT_SLOTS.reduce((acc, s) => acc + s.weight, 0);
  const r = crypto.randomInt(0, totalWeight);
  let sum = 0;
  for (const s of GREEDY_CAT_SLOTS) {
    sum += s.weight;
    if (r < sum) return s;
  }
  return GREEDY_CAT_SLOTS[0];
}

function serializeGreedyState() {
  let totalPool = 0n;
  const activePlayers = Array.from(currentRoundBets.values())
    .map((entry) => {
      totalPool += entry.totalBet;
      const stats = greedyPlayers.get(entry.uid);
      const betsObj: Record<string, string> = {};
      for (const [k, v] of Object.entries(entry.bets)) {
        if (v > 0n) betsObj[k] = v.toString();
      }
      return {
        uid: entry.uid,
        displayName: stats?.displayName || entry.displayName,
        avatarUrl: stats?.avatarUrl || entry.avatarUrl,
        totalBet: entry.totalBet.toString(),
        bets: betsObj,
        totalFeathers: stats?.totalFeathers || 0,
      };
    })
    .sort((a, b) => (BigInt(b.totalBet) > BigInt(a.totalBet) ? 1 : -1));

  const leaderboard = Array.from(greedyPlayers.values())
    .sort((a, b) => {
      if (b.totalFeathers !== a.totalFeathers) return b.totalFeathers - a.totalFeathers;
      if (b.totalReward !== a.totalReward) return b.totalReward > a.totalReward ? 1 : -1;
      return b.totalWins - a.totalWins;
    })
    .slice(0, 25)
    .map((p) => ({
      uid: p.uid,
      displayName: p.displayName,
      avatarUrl: p.avatarUrl,
      totalFeathers: p.totalFeathers,
      totalWins: p.totalWins,
      totalRounds: p.totalRounds,
      totalReward: p.totalReward.toString(),
      lastSeenAt: p.lastSeenAt,
    }));

  const blockedSlots: string[] = [];
  const activeSlots = GREEDY_CAT_SLOTS.map((s) => s.id);

  return {
    phase: greedyPhase,
    round: greedyRoundCounter,
    durationMs: GREEDY_ROUND_DURATION_MS,
    resultDurationMs: GREEDY_RESULT_DURATION_MS,
    phaseStartedAt: greedyPhaseStartedAt,
    endsAt: greedyPhaseEndsAt,
    serverTime: Date.now(),
    totalPool: totalPool.toString(),
    activePlayers,
    lastResult: lastGreedyResult,
    history: greedyHistory.slice(0, 24),
    leaderboard,
    blockedSlots,
    activeSlots,
  };
}

function broadcastGreedyState() {
  broadcastGlobal({
    type: 'greedy-cat:state',
    state: serializeGreedyState(),
  });
}

function startNextGreedyRound() {
  if (greedyTimer) clearTimeout(greedyTimer);
  greedyPhase = 'betting';
  greedyPhaseStartedAt = Date.now();
  greedyPhaseEndsAt = greedyPhaseStartedAt + GREEDY_ROUND_DURATION_MS;
  currentRoundBets.clear();

  const state = serializeGreedyState();
  broadcastGlobal({
    type: 'greedy-cat:round-started',
    state,
  });

  greedyTimer = setTimeout(() => {
    resolveCurrentGreedyRound();
  }, GREEDY_ROUND_DURATION_MS);
}

function resolveCurrentGreedyRound() {
  if (greedyTimer) clearTimeout(greedyTimer);
  const roundNum = greedyRoundCounter;
  const winner = rollGreedyCat(roundNum);
  const winningIndex = GREEDY_CAT_SLOTS.findIndex((s) => s.id === winner.id);

  let totalPool = 0n;
  const rawResults: Array<Omit<GreedyPlayerResultPayload, 'rank'> & { roomId: string; walletRef: ServerWallet | null; totalWinBig: bigint; totalBetBig: bigint }> = [];

  for (const betEntry of currentRoundBets.values()) {
    totalPool += betEntry.totalBet;
    const stats = ensureGreedyPlayer(betEntry.uid, betEntry.displayName, betEntry.avatarUrl);
    const wallet = ensureWallet(betEntry.uid, stats.displayName);

    const winBet = betEntry.bets[winner.id] || 0n;
    const rawWin = winBet * BigInt(winner.multiplier);
    const totalWin = centralReserve >= rawWin ? rawWin : centralReserve;
    const won = totalWin > 0n;

    if (won) {
      centralReserve -= totalWin;
      wallet.balance += totalWin;
      wallet.totalReceived += totalWin;
    }

    // Feathers earned: base multiplier + scaled reward feathers (never lost!)
    const winMillionsBonus = won ? Math.floor(Number(totalWin) / 100_000) : 0;
    const feathersEarned = won ? Math.max(winner.multiplier, Math.min(999_999, winner.multiplier + winMillionsBonus)) : 0;

    stats.totalRounds += 1;
    if (won) {
      stats.totalWins += 1;
      stats.totalReward += totalWin;
      stats.totalFeathers += feathersEarned;
    }
    stats.lastSeenAt = new Date().toISOString();

    if (won) {
      recordTx({
        type: 'game_reward',
        fromUid: 'CENTRAL_VAULT',
        fromName: 'القط الجشع (المزرعة)',
        toUid: betEntry.uid,
        toName: stats.displayName,
        amount: totalWin.toString(),
        note: `جولة #${roundNum} – فوز على ${winner.nameAr} (×${winner.multiplier}) + ${feathersEarned} ريشة`,
      });
    } else {
      recordTx({
        type: 'game_reward',
        fromUid: betEntry.uid,
        fromName: stats.displayName,
        toUid: 'CENTRAL_VAULT',
        toName: 'القط الجشع (المزرعة)',
        amount: betEntry.totalBet.toString(),
        note: `جولة #${roundNum} – النتيجة: ${winner.nameAr} (×${winner.multiplier})`,
      });
    }

    // Announce big wins inside the player's current voice room
    if (betEntry.roomId && rooms.has(betEntry.roomId) && totalWin >= 1_000_000n) {
      const roomMsg: ServerChatMessage = {
        id: `gc_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
        roomId: betEntry.roomId,
        senderId: 'GREEDY_CAT',
        senderName: 'القط الجشع',
        senderVip: 10,
        text: `🎉 فاز ${stats.displayName} بمبلغ ${totalWin.toLocaleString('en-US')} كونز و ${feathersEarned} ريشة على ${winner.emoji} ${winner.nameAr} (×${winner.multiplier})!`,
        kind: 'game',
        createdAt: new Date().toISOString(),
      };
      rooms.get(betEntry.roomId)!.messages.push(roomMsg);
      broadcastToRoom(betEntry.roomId, { type: 'room:chat', roomId: betEntry.roomId, message: roomMsg });
    }

    const betsObj: Record<string, string> = {};
    for (const [k, v] of Object.entries(betEntry.bets)) {
      if (v > 0n) betsObj[k] = v.toString();
    }

    rawResults.push({
      uid: betEntry.uid,
      displayName: stats.displayName,
      avatarUrl: stats.avatarUrl,
      totalBet: betEntry.totalBet.toString(),
      totalWin: totalWin.toString(),
      net: (totalWin - betEntry.totalBet).toString(),
      feathersEarned,
      totalFeathers: stats.totalFeathers,
      won,
      bets: betsObj,
      roomId: betEntry.roomId,
      walletRef: wallet,
      totalWinBig: totalWin,
      totalBetBig: betEntry.totalBet,
    });
  }

  // Sort rankings: highest win first, then feathers, then total bet
  rawResults.sort((a, b) => {
    if (b.totalWinBig !== a.totalWinBig) return b.totalWinBig > a.totalWinBig ? 1 : -1;
    if (b.feathersEarned !== a.feathersEarned) return b.feathersEarned - a.feathersEarned;
    if (b.totalBetBig !== a.totalBetBig) return b.totalBetBig > a.totalBetBig ? 1 : -1;
    return 0;
  });

  const rankings: GreedyPlayerResultPayload[] = rawResults.map((r, idx) => ({
    uid: r.uid,
    displayName: r.displayName,
    avatarUrl: r.avatarUrl,
    rank: idx + 1,
    totalBet: r.totalBet,
    totalWin: r.totalWin,
    net: r.net,
    feathersEarned: r.feathersEarned,
    totalFeathers: r.totalFeathers,
    won: r.won,
    bets: r.bets,
  }));

  const resolvedAt = new Date().toISOString();
  lastGreedyResult = {
    round: roundNum,
    winningItemId: winner.id,
    winningIndex,
    emoji: winner.emoji,
    nameAr: winner.nameAr,
    multiplier: winner.multiplier,
    totalPool: totalPool.toString(),
    rankings,
    resolvedAt,
  };

  greedyHistory.unshift({
    round: roundNum,
    winningItemId: winner.id,
    emoji: winner.emoji,
    nameAr: winner.nameAr,
    multiplier: winner.multiplier,
    playersCount: rankings.length,
    createdAt: resolvedAt,
  });
  if (greedyHistory.length > 40) greedyHistory.length = 40;

  // Advance round counter & switch to synchronized result display phase
  greedyRoundCounter = roundNum + 1;
  greedyPhase = 'result';
  greedyPhaseStartedAt = Date.now();
  greedyPhaseEndsAt = greedyPhaseStartedAt + GREEDY_RESULT_DURATION_MS;

  saveGreedyPersistence();
  saveEconomyPersistence();

  // Push immediate wallet balance updates to every participating connected player
  for (const r of rawResults) {
    if (r.walletRef && r.won) {
      for (const c of clients.values()) {
        if (c.userId === r.uid) {
          sendJson(c.ws, {
            type: 'wallet:updated',
            wallet: serializeWallet(r.walletRef),
            message: `🎉 فزت بـ ${r.totalWinBig.toLocaleString('en-US')} كونز + ${r.feathersEarned} ريشة في القط الجشع (الترتيب #${rankings.find((x) => x.uid === r.uid)?.rank})!`,
          });
        }
      }
    }
  }

  // Broadcast exact synchronized round result to ALL players simultaneously
  broadcastGlobal({
    type: 'greedy-cat:result',
    result: lastGreedyResult,
    state: serializeGreedyState(),
  });

  // Automatically start the next 20-second round after result display window
  greedyTimer = setTimeout(() => {
    startNextGreedyRound();
  }, GREEDY_RESULT_DURATION_MS);
}

// --- Editable VIP 1-5 Config & User Overrides ---
interface VipTierConfig {
  level: number;
  nameAr: string;
  nameEn: string;
  requiredPoints: number;
  dailyBonusCoins: number;
  color: string;
  secondaryColor: string;
  frameId: string;
  entranceId: string;
  crestImage: string;
  perksAr: string[];
}

const vipTiers: VipTierConfig[] = [
  {
    level: 1,
    nameAr: 'VIP 1 – الغزال البرونزي',
    nameEn: 'VIP 1 – Bronze Stag',
    requiredPoints: 100_000,
    dailyBonusCoins: 25_000,
    color: '#D97742',
    secondaryColor: '#9A4D2B',
    frameId: 'vip-1-bronze',
    entranceId: 'vip-1-entry',
    crestImage: '/assets/vip/vip1.jpg',
    perksAr: ['أيقونة VIP', 'غطاء رأس', 'عرض الدخول', 'فقاعة الدردشة', 'بطاقة التعريف الفاخرة', 'عملات يومية'],
  },
  {
    level: 2,
    nameAr: 'VIP 2 – الذئب الأزرق',
    nameEn: 'VIP 2 – Sapphire Wolf',
    requiredPoints: 250_000,
    dailyBonusCoins: 75_000,
    color: '#3B82F6',
    secondaryColor: '#1E40AF',
    frameId: 'vip-2-sapphire',
    entranceId: 'vip-2-entry',
    crestImage: '/assets/vip/vip2.jpg',
    perksAr: ['أيقونة VIP', 'غطاء رأس', 'عرض الدخول', 'فقاعة الدردشة', 'بطاقة التعريف الفاخرة', 'عملات يومية'],
  },
  {
    level: 3,
    nameAr: 'VIP 3 – الصقر الزمردي',
    nameEn: 'VIP 3 – Emerald Eagle',
    requiredPoints: 1_000_000,
    dailyBonusCoins: 200_000,
    color: '#10B981',
    secondaryColor: '#047857',
    frameId: 'vip-3-emerald',
    entranceId: 'vip-3-entry',
    crestImage: '/assets/vip/vip3.jpg',
    perksAr: ['أيقونة VIP', 'غطاء رأس', 'عرض الدخول', 'فقاعة الدردشة', 'بطاقة التعريف الفاخرة', 'عملات يومية'],
  },
  {
    level: 4,
    nameAr: 'VIP 4 – النمر الذهبي',
    nameEn: 'VIP 4 – Golden Tiger',
    requiredPoints: 2_599_900,
    dailyBonusCoins: 500_000,
    color: '#F59E0B',
    secondaryColor: '#B45309',
    frameId: 'vip-4-gold',
    entranceId: 'vip-4-entry',
    crestImage: '/assets/vip/vip4.jpg',
    perksAr: ['أيقونة VIP', 'غطاء رأس', 'عرض الدخول', 'فقاعة الدردشة', 'بطاقة التعريف الفاخرة', 'عملات يومية', 'حماية من الكتم', 'دخول غير مرئي', 'إخفاء في الترتيب'],
  },
  {
    level: 5,
    nameAr: 'VIP 5 – الأسد الملكي',
    nameEn: 'VIP 5 – Crimson Lion',
    requiredPoints: 6_660_000,
    dailyBonusCoins: 1_500_000,
    color: '#DC2626',
    secondaryColor: '#F59E0B',
    frameId: 'vip-5-crimson',
    entranceId: 'vip-5-entry',
    crestImage: '/assets/vip/vip5.jpg',
    perksAr: ['أيقونة VIP', 'غطاء رأس', 'عرض الدخول', 'فقاعة الدردشة', 'بطاقة التعريف الفاخرة', 'عملات يومية', 'حماية من الكتم', 'دخول غير مرئي', 'إخفاء في الترتيب', 'حماية من الإخراج', 'بث عالمي'],
  },
];

interface UserVipOverride {
  vipLevel: number;
  frameId: string;
  entranceId: string;
  expiresAt?: string;
  lastDailyClaim?: string;
}

const userVipOverrides = new Map<string, UserVipOverride>();

function getActiveVipOverride(uid: string): UserVipOverride | null {
  const ov = userVipOverrides.get(uid);
  if (!ov) return null;
  if (ov.expiresAt && new Date(ov.expiresAt).getTime() < Date.now()) {
    return null;
  }
  return ov;
}

function deriveTafranId(uid: string): string {
  let hash = 0;
  for (let i = 0; i < uid.length; i++) {
    hash = (hash * 31 + uid.charCodeAt(i)) % 90000;
  }
  const prefixes = ['TF', 'TFR', 'TN'];
  const prefix = prefixes[Math.abs(hash) % prefixes.length];
  const digits = String(10000 + Math.abs(hash)).slice(-5);
  return `${prefix}${digits}`;
}

function validateRoomImage(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.length > 520_000) return '';
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) return trimmed;
  if (/^https?:\/\//i.test(trimmed) && trimmed.length <= 500) return trimmed;
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('/src/assets/')) return trimmed;
  return '';
}

function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(plain, salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(plain: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const actual = crypto.scryptSync(plain, salt, 32);
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

// --- Authoritative Economy Store (10 Trillion COINS Central Vault) ---
interface ServerWallet {
  uid: string;
  tafranId: string;
  displayName: string;
  balance: bigint;
  earningsBalance: bigint;
  lastDailyClaim: string | null;
  lastDailyClaimAt?: string | null;
  totalSent: bigint;
  totalReceived: bigint;
  xp: number;
  level: number;
  badges: string[];
}

interface ServerTx {
  id: string;
  type: 'welcome' | 'daily_reward' | 'transfer' | 'gift' | 'exchange' | 'game_reward' | 'admin_adjust' | 'admin_recharge' | 'competition_prize' | 'vip_purchase' | 'vip_daily';
  fromUid: string;
  fromName: string;
  toUid: string;
  toName: string;
  amount: string;
  note: string;
  createdAt: string;
}

const ECONOMY_STATE_FILE = path.join(GREEDY_STATE_DIR, 'economy_state.json');
let centralReserve = TOTAL_SUPPLY;
let circulating = 0n;
let treasuryFromGifts = 0n;
let dailyRewardAmount = DAILY_REWARD;
let transferLimit = MAX_TRANSFER_LIMIT;
let ownerBalanceVersion = 0;
let reserveVersion = 0;
const wallets = new Map<string, ServerWallet>();
const tafranIdToUid = new Map<string, string>();
const transactions: ServerTx[] = [];
const usedIdempotencyKeys = new Set<string>();

function normalizeDigits(raw: string): string {
  return raw
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0));
}

function isGenericName(name: string): boolean {
  const n = name.trim();
  return !n || n === 'مستخدم طفران' || n === 'عضو طفران' || n === 'زائر طفران';
}

function isValidTafranId(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  const clean = normalizeDigits(val.trim()).toUpperCase();
  // Unique alphanumeric Tafran ID (2 to 16 English letters and/or digits, e.g. TF82951 or TFR58219)
  return /^[A-Z0-9]{2,16}$/.test(clean);
}

function parseBigIntSafe(v: unknown, fallback = 0n): bigint {
  try {
    const s = String(v ?? '').trim();
    if (/^[0-9]+$/.test(s)) return BigInt(s);
    return fallback;
  } catch {
    return fallback;
  }
}

function loadEconomyPersistence() {
  try {
    if (!fs.existsSync(ECONOMY_STATE_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(ECONOMY_STATE_FILE, 'utf-8')) as {
      centralReserve?: string;
      circulating?: string;
      treasuryFromGifts?: string;
      dailyRewardAmount?: string;
      transferLimit?: string;
      ownerGrantApplied?: boolean;
      ownerBalanceVersion?: number;
      reserveVersion?: number;
      wallets?: Array<{
        uid: string;
        tafranId: string;
        displayName: string;
        balance: string;
        earningsBalance: string;
        lastDailyClaim: string | null;
        totalSent: string;
        totalReceived: string;
        xp?: number;
        level?: number;
        badges?: string[];
      }>;
      transactions?: ServerTx[];
    };
    if (raw.centralReserve !== undefined) centralReserve = parseBigIntSafe(raw.centralReserve, TOTAL_SUPPLY);
    if (raw.circulating !== undefined) circulating = parseBigIntSafe(raw.circulating, 0n);
    if (raw.treasuryFromGifts !== undefined) treasuryFromGifts = parseBigIntSafe(raw.treasuryFromGifts, 0n);
    if (raw.dailyRewardAmount !== undefined) dailyRewardAmount = parseBigIntSafe(raw.dailyRewardAmount, DAILY_REWARD);
    if (dailyRewardAmount <= 0n || dailyRewardAmount === 2_000_000_000n) dailyRewardAmount = DAILY_REWARD;
    if (raw.transferLimit !== undefined) transferLimit = parseBigIntSafe(raw.transferLimit, MAX_TRANSFER_LIMIT);
    reserveVersion = typeof raw.reserveVersion === 'number' ? raw.reserveVersion : 0;
    if (reserveVersion < RESERVE_VERSION) {
      centralReserve = TOTAL_SUPPLY;
      reserveVersion = RESERVE_VERSION;
    }
    ownerBalanceVersion = typeof raw.ownerBalanceVersion === 'number'
      ? raw.ownerBalanceVersion
      : raw.ownerGrantApplied ? 1 : 0;
    let migratedNonDigitIds = false;
    if (Array.isArray(raw.wallets)) {
      for (const w of raw.wallets) {
        if (!w?.uid) continue;
        const xpVal = Math.max(0, Math.floor(Number(w.xp) || 0));
        const lvlVal = Math.min(200, Math.max(1, Math.floor(Number(w.level) || (1 + Math.floor(Math.sqrt(xpVal / 100))))));
        const rawTid = normalizeDigits(String(w.tafranId || '').trim()).toUpperCase();
        const isLegacyOwner = rawTid === 'طفران' || (Array.isArray(w.badges) && w.badges.includes('مالك طفران'));
        let resolvedTid = rawTid;
        if (!/^[A-Z0-9]{2,16}$/.test(resolvedTid)) {
          resolvedTid = isLegacyOwner ? OWNER_CONTROL_ID : deriveTafranId(w.uid);
          migratedNonDigitIds = true;
        }
        // Guarantee uniqueness if colliding
        if (tafranIdToUid.has(resolvedTid) && tafranIdToUid.get(resolvedTid) !== w.uid) {
          resolvedTid = deriveTafranId(`${w.uid}_${resolvedTid}`);
          migratedNonDigitIds = true;
        }
        const wallet: ServerWallet = {
          uid: w.uid,
          tafranId: resolvedTid,
          displayName: String(w.displayName || 'مستخدم طفران').slice(0, 60),
          balance: parseBigIntSafe(w.balance, 0n),
          earningsBalance: parseBigIntSafe(w.earningsBalance, 0n),
          lastDailyClaim: w.lastDailyClaim || null,
          lastDailyClaimAt: typeof (w as { lastDailyClaimAt?: string | null }).lastDailyClaimAt === 'string'
            ? (w as { lastDailyClaimAt?: string | null }).lastDailyClaimAt
            : null,
          totalSent: parseBigIntSafe(w.totalSent, 0n),
          totalReceived: parseBigIntSafe(w.totalReceived, 0n),
          xp: xpVal,
          level: lvlVal,
          badges: Array.isArray(w.badges) ? w.badges.map(String).slice(0, 20) : ['عضو طفران'],
        };
        wallets.set(wallet.uid, wallet);
        tafranIdToUid.set(wallet.tafranId, wallet.uid);
      }
    }
    if (Array.isArray(raw.transactions)) {
      transactions.splice(0, transactions.length, ...raw.transactions.slice(0, 500));
    }
    if (migratedNonDigitIds) {
      setTimeout(() => {
        saveEconomyPersistence();
        console.log('Migrated all non-digit Tafran IDs to digits-only format.');
      }, 60);
    }
  } catch {
    // start fresh cleanly if file is absent or corrupt
  }
}

let economySaveTimer: NodeJS.Timeout | null = null;
function scheduleEconomySave() {
  if (economySaveTimer) return;
  economySaveTimer = setTimeout(() => {
    economySaveTimer = null;
    saveEconomyPersistence();
  }, 400);
}

function saveEconomyPersistence() {
  try {
    if (!fs.existsSync(GREEDY_STATE_DIR)) {
      fs.mkdirSync(GREEDY_STATE_DIR, { recursive: true });
    }
    const payload = {
      centralReserve: centralReserve.toString(),
      circulating: circulating.toString(),
      treasuryFromGifts: treasuryFromGifts.toString(),
      dailyRewardAmount: dailyRewardAmount.toString(),
      transferLimit: transferLimit.toString(),
      ownerBalanceVersion,
      reserveVersion: RESERVE_VERSION,
      wallets: Array.from(wallets.values()).map((w) => ({
        uid: w.uid,
        tafranId: w.tafranId,
        displayName: w.displayName,
        balance: w.balance.toString(),
        earningsBalance: w.earningsBalance.toString(),
        lastDailyClaim: w.lastDailyClaim,
        lastDailyClaimAt: w.lastDailyClaimAt || null,
        totalSent: w.totalSent.toString(),
        totalReceived: w.totalReceived.toString(),
        xp: w.xp || 0,
        level: w.level || 1,
        badges: Array.isArray(w.badges) ? w.badges : ['عضو طفران'],
      })),
      transactions: transactions.slice(0, 200),
    };
    fs.writeFileSync(ECONOMY_STATE_FILE, JSON.stringify(payload), 'utf-8');
  } catch {
    // ignore read-only disk environments
  }
}

loadEconomyPersistence();

function recordTx(tx: Omit<ServerTx, 'id' | 'createdAt'>): ServerTx {
  const entry: ServerTx = {
    ...tx,
    id: `tx_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
    createdAt: new Date().toISOString(),
  };
  transactions.unshift(entry);
  if (transactions.length > 500) transactions.length = 500;
  return entry;
}

function applyOwnerSpecialBalance(wallet: ServerWallet) {
  if (ownerBalanceVersion >= OWNER_BALANCE_VERSION) {
    tafranIdToUid.set(wallet.tafranId, wallet.uid);
    return;
  }

  if (wallet.tafranId !== OWNER_CONTROL_ID) {
    const oldId = wallet.tafranId;
    if (tafranIdToUid.get(oldId) === wallet.uid) tafranIdToUid.delete(oldId);
    wallet.tafranId = OWNER_CONTROL_ID;
    if (typeof syncOwnerRoomId === 'function') syncOwnerRoomId(wallet.uid, OWNER_CONTROL_ID, wallet.displayName);
  }
  tafranIdToUid.set(OWNER_CONTROL_ID, wallet.uid);

  const previous = wallet.balance;
  if (previous !== OWNER_INITIAL_BALANCE) {
    const delta = OWNER_INITIAL_BALANCE - previous;
    wallet.balance = OWNER_INITIAL_BALANCE;
    if (delta > 0n) {
      wallet.totalReceived += delta;
      circulating += delta;
    } else if (circulating >= -delta) {
      circulating += delta;
    }
    recordTx({
      type: 'admin_recharge',
      fromUid: 'CENTRAL_VAULT',
      fromName: 'الخزينة الملكية الخاصة',
      toUid: wallet.uid,
      toName: `${wallet.displayName} (ID: ${OWNER_CONTROL_ID})`,
      amount: (delta >= 0n ? delta : OWNER_INITIAL_BALANCE).toString(),
      note: `اعتماد آيدي التحكم الرقمي «${OWNER_CONTROL_ID}» ورصيد 9,999,999,999,999,999,999 كونز`,
    });
  }
  if (!wallet.badges.includes('مالك طفران')) {
    wallet.badges = Array.from(new Set(['مالك طفران', ...wallet.badges]));
  }
  ownerBalanceVersion = OWNER_BALANCE_VERSION;
  saveEconomyPersistence();
}

function awardXp(wallet: ServerWallet, delta: number, unlockedBadge?: string) {
  const safeDelta = Math.max(0, Math.floor(delta));
  if (safeDelta > 0) {
    wallet.xp = (wallet.xp || 0) + safeDelta;
    wallet.level = Math.min(200, Math.max(1, 1 + Math.floor(Math.sqrt(wallet.xp / 100))));
  }
  if (!Array.isArray(wallet.badges)) wallet.badges = ['عضو طفران'];
  if (unlockedBadge && !wallet.badges.includes(unlockedBadge)) {
    wallet.badges.push(unlockedBadge);
  }
  if (wallet.level >= 5 && !wallet.badges.includes('نجم صاعد')) wallet.badges.push('نجم صاعد');
  if (wallet.level >= 15 && !wallet.badges.includes('أسطورة الصوت')) wallet.badges.push('أسطورة الصوت');
  if (wallet.totalSent >= 1_000_000n && !wallet.badges.includes('كريم الدعم')) wallet.badges.push('كريم الدعم');
}

function isPendingPlaceholderWallet(w: ServerWallet): boolean {
  if (w.uid === w.tafranId) return true;
  if (/^[\u0600-\u06FF0-9]+$/.test(w.uid)) return true;
  if (w.uid.length < 20) return true;
  if ((w.displayName === 'مستخدم طفران' || w.displayName === 'عضو طفران') && w.uid.length <= 24) return true;
  return false;
}

function claimPendingIdWallet(realWallet: ServerWallet, candidateIds: string[]): bigint {
  let claimedTotal = 0n;
  const normCandidates = new Set<string>();
  for (const rawId of candidateIds) {
    const clean = normalizeDigits(String(rawId || '').trim());
    if (!clean) continue;
    normCandidates.add(clean.toLowerCase());
  }
  if (normCandidates.size === 0) return 0n;

  const toDelete: string[] = [];
  for (const [key, pending] of wallets.entries()) {
    if (pending.uid === realWallet.uid) continue;
    const normKey = normalizeDigits(key.trim()).toLowerCase();
    const normPendingUid = normalizeDigits(pending.uid.trim()).toLowerCase();
    const normPendingTid = normalizeDigits(pending.tafranId.trim()).toLowerCase();
    if (normCandidates.has(normKey) || normCandidates.has(normPendingUid) || normCandidates.has(normPendingTid)) {
      // Only merge unlinked pending wallets (never hijack another real Firebase UID).
      if (!isPendingPlaceholderWallet(pending)) continue;

      realWallet.balance += pending.balance;
      realWallet.earningsBalance += pending.earningsBalance;
      realWallet.totalReceived += pending.totalReceived;
      realWallet.totalSent += pending.totalSent;
      claimedTotal += pending.balance;
      for (const tx of transactions) {
        if (tx.toUid === pending.uid) {
          tx.toUid = realWallet.uid;
          tx.toName = `${realWallet.displayName} (ID: ${realWallet.tafranId})`;
        }
        if (tx.fromUid === pending.uid) {
          tx.fromUid = realWallet.uid;
          tx.fromName = `${realWallet.displayName} (ID: ${realWallet.tafranId})`;
        }
      }
      toDelete.push(key);
      tafranIdToUid.set(pending.tafranId, realWallet.uid);
      tafranIdToUid.set(key, realWallet.uid);
    }
  }
  for (const key of toDelete) wallets.delete(key);
  return claimedTotal;
}

function generateUniqueAutoTafranId(): string {
  const prefixes = ['TF', 'TFR', 'TAF'];
  for (let i = 0; i < 120; i++) {
    const prefix = prefixes[crypto.randomInt(0, prefixes.length)];
    const candidate = `${prefix}${10000 + crypto.randomInt(0, 89999)}`;
    let taken = false;
    for (const tid of tafranIdToUid.keys()) {
      if (normalizeDigits(tid).toUpperCase() === candidate) {
        taken = true;
        break;
      }
    }
    if (!taken && !wallets.has(candidate)) return candidate;
  }
  return `TF${Date.now().toString().slice(-6)}`;
}

function findTafranIdOwnerCaseInsensitive(targetId: string, excludeUid?: string): string | null {
  const norm = normalizeDigits(targetId.trim()).toLowerCase();
  if (!norm) return null;
  for (const [tid, uid] of tafranIdToUid.entries()) {
    if (normalizeDigits(tid.trim()).toLowerCase() === norm && uid !== excludeUid) {
      const w = wallets.get(uid);
      if (!w) continue; // Ignore stale alias pointing to deleted wallet
      // Ignore unlinked pending placeholder wallets — they will be claimed & merged into the real user!
      if (!isPendingPlaceholderWallet(w)) return uid;
    }
  }
  for (const w of wallets.values()) {
    if (w.uid === excludeUid) continue;
    if (normalizeDigits(w.tafranId.trim()).toLowerCase() === norm) {
      if (!isPendingPlaceholderWallet(w)) return w.uid;
    }
  }
  return null;
}

function ensureWallet(
  uid: string,
  displayName: string,
  providedTafranId?: string,
  options?: { isOwner?: boolean; preserveExistingName?: boolean; allowIdOverwrite?: boolean },
): ServerWallet {
  let wallet = wallets.get(uid);
  const isOwner = Boolean(options?.isOwner);
  const cleanProvidedId = typeof providedTafranId === 'string' ? normalizeDigits(providedTafranId.trim()) : undefined;
  let mutated = false;
  if (!wallet) {
    const tid = isOwner
      ? OWNER_CONTROL_ID
      : isValidTafranId(cleanProvidedId) && cleanProvidedId !== OWNER_CONTROL_ID
        ? cleanProvidedId
        : deriveTafranId(uid);
    const grant = isOwner ? 0n : centralReserve >= WELCOME_GRANT ? WELCOME_GRANT : 0n;
    centralReserve -= grant;
    circulating += grant;
    wallet = {
      uid,
      tafranId: tid,
      displayName: displayName.slice(0, 60) || 'مستخدم طفران',
      balance: grant,
      earningsBalance: 0n,
      lastDailyClaim: null,
      totalSent: 0n,
      totalReceived: grant,
      xp: 100,
      level: 2,
      badges: isOwner ? ['مالك طفران', 'الختم الملكي'] : ['عضو طفران'],
    };
    wallets.set(uid, wallet);
    tafranIdToUid.set(tid, uid);
    mutated = true;
    if (grant > 0n) {
      recordTx({
        type: 'welcome',
        fromUid: 'CENTRAL_VAULT',
        fromName: 'الخزينة المركزية (10 تريليون)',
        toUid: uid,
        toName: wallet.displayName,
        amount: grant.toString(),
        note: 'رصيد ترحيبي افتراضي عند إنشاء المحفظة',
      });
    }
    // Automatically claim any transfer/recharge previously sent to this Tafran ID before wallet init
    const claimedAmt = claimPendingIdWallet(wallet, [tid, cleanProvidedId || '']);
    if (claimedAmt > 0n) mutated = true;
  } else {
    const incomingName = displayName.trim().slice(0, 60);
    if (
      incomingName &&
      incomingName !== wallet.displayName &&
      (!options?.preserveExistingName || isGenericName(wallet.displayName)) &&
      !isGenericName(incomingName)
    ) {
      wallet.displayName = incomingName;
      mutated = true;
    }
    // Only overwrite tafranId from client when explicitly allowed and no custom ID is locked in server memory
    if (
      options?.allowIdOverwrite &&
      !isOwner &&
      isValidTafranId(cleanProvidedId) &&
      cleanProvidedId !== OWNER_CONTROL_ID &&
      wallet.tafranId !== cleanProvidedId &&
      !tafranIdToUid.has(cleanProvidedId)
    ) {
      const oldId = wallet.tafranId;
      if (oldId && tafranIdToUid.get(oldId) === uid) tafranIdToUid.delete(oldId);
      wallet.tafranId = cleanProvidedId;
      tafranIdToUid.set(cleanProvidedId, uid);
      if (typeof syncOwnerRoomId === 'function') syncOwnerRoomId(uid, cleanProvidedId, wallet.displayName);
      mutated = true;
    }
    // Claim any orphaned pending wallet matching this real user's current or provided ID
    const claimedAmt = claimPendingIdWallet(wallet, [wallet.tafranId, cleanProvidedId || '']);
    if (claimedAmt > 0n) mutated = true;
    tafranIdToUid.set(wallet.tafranId, wallet.uid);
  }
  if (isOwner) {
    const prevVer = ownerBalanceVersion;
    applyOwnerSpecialBalance(wallet);
    if (prevVer < OWNER_BALANCE_VERSION) mutated = false;
  }
  if (mutated) saveEconomyPersistence();
  return wallet;
}

function resolveTargetUid(rawIdOrUid: string): string {
  const clean = normalizeDigits(rawIdOrUid.trim());
  if (!clean) return '';
  if (tafranIdToUid.has(clean)) return tafranIdToUid.get(clean)!;
  const lower = clean.toLowerCase();
  for (const [tid, uid] of tafranIdToUid.entries()) {
    if (tid.toLowerCase() === lower) return uid;
  }
  for (const w of wallets.values()) {
    if (w.tafranId.toLowerCase() === lower) {
      tafranIdToUid.set(w.tafranId, w.uid);
      return w.uid;
    }
  }
  return clean;
}

function isUserOnline(uid: string, tafranId?: string): boolean {
  const normId = tafranId ? normalizeDigits(tafranId.trim()).toLowerCase() : '';
  for (const c of clients.values()) {
    if (c.ws.readyState !== WebSocket.OPEN) continue;
    if (c.userId === uid) return true;
    if (normId && c.tafranId && normalizeDigits(c.tafranId.trim()).toLowerCase() === normId) return true;
  }
  return false;
}

const SOCIAL_STATE_FILE = path.join(GREEDY_STATE_DIR, 'social_state.json');
const userFriends = new Map<string, Set<string>>();
const userFollowing = new Map<string, Set<string>>();

function loadSocialState() {
  try {
    if (!fs.existsSync(SOCIAL_STATE_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(SOCIAL_STATE_FILE, 'utf-8')) as {
      friends?: Record<string, string[]>;
      following?: Record<string, string[]>;
    };
    if (raw.friends && typeof raw.friends === 'object') {
      for (const [uid, list] of Object.entries(raw.friends)) {
        if (Array.isArray(list)) userFriends.set(uid, new Set(list.filter((x) => typeof x === 'string' && x)));
      }
    }
    if (raw.following && typeof raw.following === 'object') {
      for (const [uid, list] of Object.entries(raw.following)) {
        if (Array.isArray(list)) userFollowing.set(uid, new Set(list.filter((x) => typeof x === 'string' && x)));
      }
    }
  } catch {
    // ignore corrupt social file
  }
}

function saveSocialState() {
  try {
    if (!fs.existsSync(GREEDY_STATE_DIR)) fs.mkdirSync(GREEDY_STATE_DIR, { recursive: true });
    const friends: Record<string, string[]> = {};
    const following: Record<string, string[]> = {};
    for (const [uid, set] of userFriends.entries()) {
      if (set.size > 0) friends[uid] = Array.from(set);
    }
    for (const [uid, set] of userFollowing.entries()) {
      if (set.size > 0) following[uid] = Array.from(set);
    }
    fs.writeFileSync(SOCIAL_STATE_FILE, JSON.stringify({ friends, following }), 'utf-8');
  } catch {
    // ignore write error
  }
}

loadSocialState();

function getUserPresence(uid: string, tafranId?: string): {
  isOnline: boolean;
  currentRoomId: string | null;
  currentRoomTitle: string | null;
  avatarUrl: string;
  vipLevel: number;
  level: number;
} {
  const normId = tafranId ? normalizeDigits(tafranId.trim()).toLowerCase() : '';
  let isOnline = false;
  let currentRoomId: string | null = null;
  let currentRoomTitle: string | null = null;
  let avatarUrl = userAvatarOverrides.get(uid) || '';
  let vipLevel = userVipOverrides.get(uid)?.vipLevel || 0;
  const wallet = wallets.get(uid);
  let level = Math.max(1, wallet?.level || 1, vipLevel * 2 || 1);

  for (const c of clients.values()) {
    if (c.ws.readyState !== WebSocket.OPEN) continue;
    const match =
      c.userId === uid ||
      (normId && c.tafranId && normalizeDigits(c.tafranId.trim()).toLowerCase() === normId);
    if (!match) continue;
    isOnline = true;
    if (c.avatarUrl && !avatarUrl) avatarUrl = c.avatarUrl;
    if (c.vipLevel > vipLevel) vipLevel = c.vipLevel;
    if (c.level > level) level = c.level;
    if (c.roomId && rooms.has(c.roomId)) {
      currentRoomId = c.roomId;
      currentRoomTitle = rooms.get(c.roomId)!.title;
    }
  }
  return { isOnline, currentRoomId, currentRoomTitle, avatarUrl, vipLevel, level };
}

function getFollowerCount(targetUid: string): number {
  let count = 0;
  for (const set of userFollowing.values()) {
    if (set.has(targetUid)) count += 1;
  }
  return count;
}

function pushWalletToUser(targetWallet: ServerWallet, extraTargetId?: string, message?: string): number {
  const serialized = serializeWallet(targetWallet);
  const normExtra = extraTargetId ? normalizeDigits(extraTargetId.trim()).toLowerCase() : '';
  const normTid = normalizeDigits(targetWallet.tafranId.trim()).toLowerCase();
  let delivered = 0;
  for (const c of clients.values()) {
    if (c.ws.readyState !== WebSocket.OPEN) continue;
    const cTid = c.tafranId ? normalizeDigits(c.tafranId.trim()).toLowerCase() : '';
    const matches =
      c.userId === targetWallet.uid ||
      (normTid && cTid === normTid) ||
      (normExtra && cTid === normExtra);
    if (matches) {
      const payload: Record<string, unknown> = {
        type: 'wallet:updated',
        wallet: serialized,
      };
      if (message) payload.message = message;
      sendJson(c.ws, payload);
      delivered += 1;
    }
  }
  return delivered;
}

function serializeWallet(w: ServerWallet) {
  const personalTx = transactions.filter((t) => t.fromUid === w.uid || t.toUid === w.uid).slice(0, 40);
  const xp = Math.max(0, Number(w.xp) || 0);
  const level = Math.min(200, Math.max(1, Number(w.level) || (1 + Math.floor(Math.sqrt(xp / 100)))));
  const ownerUid = tafranIdToUid.get(OWNER_CONTROL_ID) || '';
  const isOwner = Boolean((ownerUid && w.uid === ownerUid) || w.tafranId === OWNER_CONTROL_ID);
  const saRec = findSuperAdminRecord(w.uid, w.tafranId);
  const isSaActive = Boolean(saRec && !saRec.suspended);
  return {
    uid: w.uid,
    tafranId: w.tafranId,
    balance: w.balance.toString(),
    earningsBalance: w.earningsBalance.toString(),
    lastDailyClaim: w.lastDailyClaim,
    lastDailyClaimAt: w.lastDailyClaimAt || null,
    totalSent: w.totalSent.toString(),
    totalReceived: w.totalReceived.toString(),
    xp,
    level,
    badges: Array.isArray(w.badges) && w.badges.length > 0 ? w.badges : ['عضو طفران'],
    isBanned: bannedUsers.has(w.uid),
    isOwner,
    isSuperAdmin: isSaActive,
    superAdminBalance: isSaActive && saRec ? saRec.adminBalance : undefined,
    superAdminPerms: isSaActive && saRec ? saRec.permissions : undefined,
    transactions: personalTx,
  };
}

// --- Real Firebase ID Token Verification + Multi-Account Phone Slots (up to 3 per device/login) ---
interface VerifiedAuthUser {
  uid: string;
  baseUid: string;
  accountSlot: 1 | 2 | 3;
  email: string;
  emailVerified: boolean;
  displayName: string;
  isAdmin: boolean;
}

interface AuthedRequest extends Request {
  user?: VerifiedAuthUser;
  idToken?: string;
}

interface PhoneAccountSlot {
  slot: 1 | 2 | 3;
  uid: string;
  displayName: string;
  avatarUrl: string;
  createdAt: string;
}

const ACCOUNTS_STATE_FILE = path.join(GREEDY_STATE_DIR, 'accounts_state.json');
const phoneAccountSlots = new Map<string, PhoneAccountSlot[]>();

function loadAccountsState() {
  try {
    if (!fs.existsSync(ACCOUNTS_STATE_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(ACCOUNTS_STATE_FILE, 'utf-8')) as Record<string, PhoneAccountSlot[]>;
    if (raw && typeof raw === 'object') {
      for (const [baseUid, list] of Object.entries(raw)) {
        if (Array.isArray(list)) {
          phoneAccountSlots.set(baseUid, list.slice(0, 3));
        }
      }
    }
  } catch {
    // ignore
  }
}

function saveAccountsState() {
  try {
    if (!fs.existsSync(GREEDY_STATE_DIR)) fs.mkdirSync(GREEDY_STATE_DIR, { recursive: true });
    const obj: Record<string, PhoneAccountSlot[]> = {};
    for (const [baseUid, list] of phoneAccountSlots.entries()) obj[baseUid] = list;
    fs.writeFileSync(ACCOUNTS_STATE_FILE, JSON.stringify(obj), 'utf-8');
  } catch {
    // ignore
  }
}

loadAccountsState();

function ensureBasePhoneAccounts(baseUser: VerifiedAuthUser): PhoneAccountSlot[] {
  let list = phoneAccountSlots.get(baseUser.baseUid);
  if (!list || list.length === 0) {
    const primaryWallet = wallets.get(baseUser.baseUid);
    list = [
      {
        slot: 1,
        uid: baseUser.baseUid,
        displayName: primaryWallet?.displayName || baseUser.displayName || 'الحساب الأساسي',
        avatarUrl: userAvatarOverrides.get(baseUser.baseUid) || '',
        createdAt: new Date().toISOString(),
      },
    ];
    phoneAccountSlots.set(baseUser.baseUid, list);
    saveAccountsState();
  }
  return list;
}

const verifiedAdminUids = new Set<string>();

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedAuthUser | null> {
  if (!idToken || !FIREBASE_API_KEY) return null;
  try {
    const resp = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_API_KEY)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean; displayName?: string }>;
    };
    const u = data.users?.[0];
    if (!u?.localId) return null;
    const email = String(u.email || '');
    const emailVerified = Boolean(u.emailVerified);
    const isAdmin = emailVerified && email.toLowerCase() === ADMIN_OWNER_EMAIL.toLowerCase();
    if (isAdmin) verifiedAdminUids.add(u.localId);
    return {
      uid: u.localId,
      baseUid: u.localId,
      accountSlot: 1,
      email,
      emailVerified,
      displayName: String(u.displayName || email.split('@')[0] || 'مستخدم طفران').slice(0, 60),
      isAdmin,
    };
  } catch {
    return null;
  }
}

type FirestoreRestField = {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  timestampValue?: string;
  nullValue?: null;
};

function unwrapFirestoreFields(fields?: Record<string, FirestoreRestField>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!fields || typeof fields !== 'object') return out;
  for (const [k, v] of Object.entries(fields)) {
    if (!v || typeof v !== 'object') continue;
    if (v.stringValue !== undefined) out[k] = v.stringValue;
    else if (v.integerValue !== undefined) out[k] = Number(v.integerValue);
    else if (v.doubleValue !== undefined) out[k] = Number(v.doubleValue);
    else if (v.booleanValue !== undefined) out[k] = Boolean(v.booleanValue);
    else if (v.timestampValue !== undefined) out[k] = v.timestampValue;
    else if (v.nullValue !== undefined) out[k] = null;
  }
  return out;
}

async function fetchFirestoreDocWithToken(
  collectionPath: string,
  docId: string,
  idToken: string,
): Promise<Record<string, unknown> | null> {
  if (!FIREBASE_PROJECT_ID || !idToken || !/^[a-zA-Z0-9_-]{1,128}$/.test(docId)) return null;
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}/documents/${collectionPath}/${encodeURIComponent(docId)}`;
  try {
    const resp = await fetch(url, {
      method: 'GET',
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!resp.ok) return null;
    const json = (await resp.json()) as { fields?: Record<string, FirestoreRestField> };
    return unwrapFirestoreFields(json.fields);
  } catch {
    return null;
  }
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    res.status(401).json({ error: 'يرجى تسجيل الدخول أولاً.' });
    return;
  }
  const baseUser = await verifyFirebaseIdToken(match[1]);
  if (!baseUser) {
    res.status(401).json({ error: 'جلسة الدخول غير صالحة أو منتهية.' });
    return;
  }
  const slotList = ensureBasePhoneAccounts(baseUser);
  const requestedSlotRaw = Number(req.headers['x-tafran-account-slot'] || '1');
  if (requestedSlotRaw === 2 || requestedSlotRaw === 3) {
    const slotObj = slotList.find((s) => s.slot === requestedSlotRaw);
    if (slotObj) {
      // Secondary slots NEVER inherit owner admin status or owner reserve!
      req.user = {
        ...baseUser,
        uid: slotObj.uid,
        baseUid: baseUser.uid,
        accountSlot: requestedSlotRaw,
        displayName: slotObj.displayName || baseUser.displayName,
        isAdmin: false,
      };
      req.idToken = match[1];
      next();
      return;
    }
  }
  req.user = baseUser;
  req.idToken = match[1];
  next();
}

// --- Real-Time Voice Rooms & WebSocket State ---
interface ServerSeat {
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
  voiceEffect?: string;
}

interface ServerMember {
  userId: string;
  peerId: string;
  displayName: string;
  avatarUrl: string;
  vipLevel: number;
  level: number;
  entranceId: string;
  frameId: string;
  role: 'owner' | 'co-owner' | 'mod' | 'listener';
  joinedAt: string;
}

interface ServerMicRequest {
  userId: string;
  displayName: string;
  avatarUrl: string;
  vipLevel: number;
  requestedAt: string;
}

interface ServerChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  senderVip: number;
  text: string;
  kind: 'chat' | 'gift' | 'system' | 'game' | 'entrance' | 'whisper';
  giftName?: string;
  giftValue?: number;
  createdAt: string;
}

interface RoomSettingsData {
  allowGuestMic: boolean;
  allowGuestChat: boolean;
  allowGuestImages: boolean;
  ownerOnlySocialGames: boolean;
  ownerOnlyPk: boolean;
  ownerOnlySharedGames: boolean;
}

interface RoomActivityLogEntry {
  id: string;
  actorName: string;
  action: string;
  createdAt: string;
}

interface LuckyBagServerRecord {
  id: string;
  scope: 'world' | 'room';
  roomId: string;
  senderUid: string;
  senderName: string;
  senderAvatar: string;
  totalCoins: bigint;
  remainingCoins: bigint;
  totalCount: number;
  claimedUids: Set<string>;
  claims: Array<{ uid: string; name: string; amount: string; createdAt: string }>;
  createdAt: string;
}

const DEFAULT_ROOM_SETTINGS: RoomSettingsData = {
  allowGuestMic: true,
  allowGuestChat: true,
  allowGuestImages: true,
  ownerOnlySocialGames: false,
  ownerOnlyPk: false,
  ownerOnlySharedGames: false,
};

interface ServerRoom {
  id: string;
  ownerId: string;
  ownerName: string;
  title: string;
  description: string;
  category: 'popular' | 'new' | 'featured' | 'golden' | 'agency' | 'games';
  theme: 'royal' | 'palace' | 'desert' | 'obsidian' | 'emerald' | 'crimson' | 'sapphire' | 'gold' | 'midnight';
  customImageUrl?: string;
  seatCount: number;
  isPrivate: boolean;
  passwordHash: string | null;
  isGolden: boolean;
  kingName?: string;
  nowPlaying?: string;
  coOwners: Set<string>;
  moderators: Set<string>;
  bannedUsers: Set<string>;
  forceMutedUsers?: Set<string>;
  seats: ServerSeat[];
  members: Map<string, ServerMember>;
  micRequests: ServerMicRequest[];
  messages: ServerChatMessage[];
  roomSettings?: RoomSettingsData;
  pinnedNotice?: string;
  autoWelcomeMessage?: string;
  diceCount?: number;
  groupFeeBadge?: number;
  activityLog?: RoomActivityLogEntry[];
  groupSupportTotal?: number;
  trophyTotalBigInt?: bigint;
  seatSupportMap?: Map<string, bigint>;
  supportersMap?: Map<string, { uid: string; displayName: string; total: bigint }>;
  rocketProgress?: number;
  createdAt: string;
}

function createEmptySeats(count: number): ServerSeat[] {
  const safeCount = Math.min(16, Math.max(8, Math.floor(count)));
  return Array.from({ length: safeCount }, (_, index) => ({
    index,
    userId: null,
    displayName: null,
    avatarUrl: null,
    vipLevel: 0,
    level: 1,
    frameId: index === 0 ? 'gold-crown' : 'none',
    role: index === 0 ? 'owner' : 'speaker',
    isMuted: true,
    isLocked: false,
    isSpeaking: false,
    voiceEffect: 'normal',
  }));
}

const ROOMS_STATE_FILE = path.join(GREEDY_STATE_DIR, 'rooms_state.json');

const DEFAULT_FALLBACK_ROOM_IMAGES: Record<ServerRoom['category'], string> = {
  golden: '/src/assets/images/hero_royal_lounge_1797670851411.jpg',
  popular: '/src/assets/images/room_oud_music_1797681184519.jpg',
  games: '/src/assets/images/game_greedy_cat_1797681183533.jpg',
  agency: '/src/assets/images/room_vip_club_1797681184500.jpg',
  featured: '/src/assets/images/room_palace_bg_1797670851053.jpg',
  new: '/src/assets/images/room_vip_desert_1797670851602.jpg',
};

const rooms = new Map<string, ServerRoom>();

function saveRoomsPersistence() {
  try {
    if (!fs.existsSync(GREEDY_STATE_DIR)) fs.mkdirSync(GREEDY_STATE_DIR, { recursive: true });
    const serialized = Array.from(rooms.values()).map((r) => ({
      id: r.id,
      ownerId: r.ownerId,
      ownerName: r.ownerName,
      title: r.title,
      description: r.description,
      category: r.category,
      theme: r.theme,
      customImageUrl: r.customImageUrl || '',
      seatCount: r.seatCount,
      isPrivate: r.isPrivate,
      passwordHash: r.passwordHash,
      isGolden: r.isGolden,
      kingName: r.kingName,
      nowPlaying: r.nowPlaying || '',
      coOwners: Array.from(r.coOwners),
      moderators: Array.from(r.moderators),
      bannedUsers: Array.from(r.bannedUsers),
      roomSettings: r.roomSettings || DEFAULT_ROOM_SETTINGS,
      pinnedNotice: r.pinnedNotice || '',
      autoWelcomeMessage: r.autoWelcomeMessage || '',
      diceCount: r.diceCount || 5,
      groupFeeBadge: r.groupFeeBadge || 500000,
      activityLog: (r.activityLog || []).slice(0, 30),
      groupSupportTotal: r.groupSupportTotal || 0,
      // Permanent Room Trophy (never expires!)
      trophyTotalBigInt: (r.trophyTotalBigInt || 0n).toString(),
      seatSupport: Object.fromEntries(Array.from((r.seatSupportMap || new Map<string, bigint>()).entries()).map(([k, v]) => [k, v.toString()])),
      supporters: Array.from((r.supportersMap || new Map<string, { uid: string; displayName: string; total: bigint }>()).values()).map((s) => ({
        uid: s.uid,
        displayName: s.displayName,
        total: s.total.toString(),
      })),
      rocketProgress: r.rocketProgress || 0,
      createdAt: r.createdAt,
    }));
    fs.writeFileSync(ROOMS_STATE_FILE, JSON.stringify({ version: 2, rooms: serialized }), 'utf-8');
  } catch {
    // ignore read-only fs
  }
}

function loadRoomsPersistence() {
  try {
    if (!fs.existsSync(ROOMS_STATE_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(ROOMS_STATE_FILE, 'utf-8'));
    if (!raw || raw.version !== 2 || !Array.isArray(raw.rooms)) return;
    rooms.clear();
    const LEGACY_SEEDED = new Set([
      'room-royal-majlis',
      'room-yemen-nights',
      'room-greedy-cat',
      'room-vip-agency',
      'room-palace-chat',
      'room-desert-majlis',
    ]);
    for (const r of raw.rooms) {
      if (!r || typeof r.id !== 'string' || !r.id || LEGACY_SEEDED.has(r.id)) continue;
      if (r.ownerId === 'system-tafran') continue;
      const seatCount = Math.min(16, Math.max(8, Math.floor(Number(r.seatCount) || 8)));
      const seatSupportMap = new Map<string, bigint>();
      if (r.seatSupport && typeof r.seatSupport === 'object') {
        for (const [k, v] of Object.entries(r.seatSupport)) {
          if (typeof v === 'string' && /^[0-9]+$/.test(v)) seatSupportMap.set(k, BigInt(v));
        }
      }
      const supportersMap = new Map<string, { uid: string; displayName: string; total: bigint }>();
      if (Array.isArray(r.supporters)) {
        for (const s of r.supporters) {
          if (s && typeof s.uid === 'string' && typeof s.total === 'string' && /^[0-9]+$/.test(s.total)) {
            supportersMap.set(s.uid, { uid: s.uid, displayName: String(s.displayName || 'عضو'), total: BigInt(s.total) });
          }
        }
      }
      const trophyStr = typeof r.trophyTotalBigInt === 'string' && /^[0-9]+$/.test(r.trophyTotalBigInt) ? r.trophyTotalBigInt : '0';
      const room: ServerRoom = {
        id: r.id,
        ownerId: String(r.ownerId || ''),
        ownerName: String(r.ownerName || 'طفران'),
        title: String(r.title || 'غرفة صوتية'),
        description: String(r.description || ''),
        category: (['popular', 'new', 'featured', 'golden', 'agency', 'games'].includes(r.category) ? r.category : 'new') as ServerRoom['category'],
        theme: (['royal', 'palace', 'desert', 'obsidian', 'emerald', 'crimson', 'sapphire', 'gold', 'midnight'].includes(r.theme) ? r.theme : 'royal') as ServerRoom['theme'],
        customImageUrl: typeof r.customImageUrl === 'string' ? r.customImageUrl : '',
        seatCount,
        isPrivate: Boolean(r.isPrivate),
        passwordHash: typeof r.passwordHash === 'string' ? r.passwordHash : null,
        isGolden: Boolean(r.isGolden),
        kingName: typeof r.kingName === 'string' ? r.kingName : String(r.ownerName || ''),
        nowPlaying: typeof r.nowPlaying === 'string' ? r.nowPlaying : '',
        coOwners: new Set(Array.isArray(r.coOwners) ? r.coOwners.filter((x: unknown) => typeof x === 'string') : []),
        moderators: new Set(Array.isArray(r.moderators) ? r.moderators.filter((x: unknown) => typeof x === 'string') : []),
        bannedUsers: new Set(Array.isArray(r.bannedUsers) ? r.bannedUsers.filter((x: unknown) => typeof x === 'string') : []),
        forceMutedUsers: new Set(),
        seats: createEmptySeats(seatCount),
        members: new Map(),
        micRequests: [],
        messages: [
          {
            id: `sys_${r.id}`,
            roomId: r.id,
            senderId: 'SYSTEM',
            senderName: 'طفران شات',
            senderVip: 5,
            text: `أهلاً بكم في ${String(r.title || 'الغرفة')}. ID الغرفة: ${r.id}`,
            kind: 'system',
            createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString(),
          },
        ],
        roomSettings: { ...DEFAULT_ROOM_SETTINGS, ...(r.roomSettings || {}) },
        pinnedNotice: typeof r.pinnedNotice === 'string' ? r.pinnedNotice : '',
        autoWelcomeMessage: typeof r.autoWelcomeMessage === 'string' ? r.autoWelcomeMessage : '',
        diceCount: Math.min(10, Math.max(1, Number(r.diceCount) || 5)),
        groupFeeBadge: Number(r.groupFeeBadge) || 500000,
        activityLog: Array.isArray(r.activityLog) ? r.activityLog.slice(0, 30) : [],
        groupSupportTotal: Number(r.groupSupportTotal) || 0,
        trophyTotalBigInt: BigInt(trophyStr),
        seatSupportMap,
        supportersMap,
        rocketProgress: Math.min(100, Math.max(0, Number(r.rocketProgress) || 0)),
        createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString(),
      };
      rooms.set(room.id, room);
    }
  } catch {
    // ignore corrupt file
  }
}

loadRoomsPersistence();

function findRoomByOwner(ownerUid: string): ServerRoom | null {
  for (const r of rooms.values()) {
    if (r.ownerId === ownerUid) return r;
  }
  return null;
}

function syncOwnerRoomId(ownerUid: string, newTafranId: string, newOwnerName?: string) {
  const cleanId = normalizeDigits(String(newTafranId || '').trim());
  if (!cleanId) return;
  const room = findRoomByOwner(ownerUid);
  if (!room) return;
  const oldId = room.id;
  if (oldId === cleanId) {
    if (newOwnerName && room.ownerName !== newOwnerName) {
      room.ownerName = newOwnerName;
      room.kingName = newOwnerName;
      saveRoomsPersistence();
    }
    return;
  }
  if (rooms.has(cleanId) && rooms.get(cleanId)?.ownerId !== ownerUid) return;
  rooms.delete(oldId);
  room.id = cleanId;
  if (newOwnerName) {
    room.ownerName = newOwnerName;
    room.kingName = newOwnerName;
  }
  for (const msg of room.messages) msg.roomId = cleanId;
  rooms.set(cleanId, room);
  for (const c of clients.values()) {
    if (c.roomId === oldId) c.roomId = cleanId;
  }
  for (const bag of activeLuckyBags.values()) {
    if (bag.roomId === oldId) bag.roomId = cleanId;
  }
  appendRoomActivity(room, room.ownerName, `تم تحديث رقم ID الغرفة تلقائياً إلى ${cleanId}`);
  saveRoomsPersistence();
  broadcastToRoom(cleanId, { type: 'room:updated', room: serializeRoom(room) });
  broadcastGlobal({
    type: 'rooms:summary',
    rooms: Array.from(rooms.values()).map(serializeRoomSummary),
    onlineSockets: wss.clients.size,
  });
}

const activeLuckyBags = new Map<string, LuckyBagServerRecord>();

function serializeLuckyBag(bag: LuckyBagServerRecord) {
  return {
    id: bag.id,
    scope: bag.scope,
    roomId: bag.roomId,
    senderUid: bag.senderUid,
    senderName: bag.senderName,
    senderAvatar: bag.senderAvatar,
    totalCoins: bag.totalCoins.toString(),
    remainingCoins: bag.remainingCoins.toString(),
    totalCount: bag.totalCount,
    claimedCount: bag.claimedUids.size,
    claimedUids: Array.from(bag.claimedUids),
    claims: bag.claims.slice(-10),
    createdAt: bag.createdAt,
  };
}

function appendRoomActivity(room: ServerRoom, actorName: string, action: string) {
  if (!room.activityLog) room.activityLog = [];
  room.activityLog.unshift({
    id: `act_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    actorName,
    action,
    createdAt: new Date().toISOString(),
  });
  if (room.activityLog.length > 40) room.activityLog.pop();
}

function serializeRoom(room: ServerRoom, options?: { emptyMessages?: boolean }) {
  const bags = Array.from(activeLuckyBags.values())
    .filter((b) => (b.scope === 'world' || b.roomId === room.id) && b.claimedUids.size < b.totalCount && b.remainingCoins > 0n)
    .slice(-5)
    .map(serializeLuckyBag);
  return {
    id: room.id,
    ownerId: room.ownerId,
    ownerName: room.ownerName,
    title: room.title,
    description: room.description,
    category: room.category,
    theme: room.theme,
    customImageUrl: room.customImageUrl || '',
    seatCount: room.seatCount,
    isPrivate: room.isPrivate,
    isLocked: Boolean(room.passwordHash),
    isGolden: room.isGolden,
    kingName: room.kingName,
    nowPlaying: room.nowPlaying || '',
    memberCount: room.members.size,
    seats: room.seats,
    members: Array.from(room.members.values()),
    micRequests: room.micRequests,
    messages: options?.emptyMessages ? [] : room.messages.slice(-80),
    roomSettings: room.roomSettings || DEFAULT_ROOM_SETTINGS,
    pinnedNotice: room.pinnedNotice || '',
    autoWelcomeMessage: room.autoWelcomeMessage || '',
    diceCount: room.diceCount || 5,
    groupFeeBadge: room.groupFeeBadge || 500000,
    activityLog: (room.activityLog || []).slice(0, 25),
    bannedUserIds: Array.from(room.bannedUsers),
    groupSupportTotal: room.groupSupportTotal || 0,
    trophyTotal: (room.trophyTotalBigInt || 0n).toString(),
    seatSupport: Object.fromEntries(Array.from((room.seatSupportMap || new Map<string, bigint>()).entries()).map(([k, v]) => [k, v.toString()])),
    supporters: Array.from((room.supportersMap || new Map<string, { uid: string; displayName: string; total: bigint }>()).values())
      .sort((a, b) => (b.total > a.total ? 1 : b.total < a.total ? -1 : 0))
      .slice(0, 20)
      .map((s) => ({ uid: s.uid, displayName: s.displayName, total: s.total.toString() })),
    rocketProgress: room.rocketProgress || 0,
    activeLuckyBags: bags,
    createdAt: room.createdAt,
  };
}

function serializeRoomSummary(room: ServerRoom) {
  return {
    id: room.id,
    ownerId: room.ownerId,
    ownerName: room.ownerName,
    title: room.title,
    description: room.description,
    category: room.category,
    theme: room.theme,
    customImageUrl: room.customImageUrl || '',
    seatCount: room.seatCount,
    isPrivate: room.isPrivate,
    isLocked: Boolean(room.passwordHash),
    isGolden: room.isGolden,
    kingName: room.kingName,
    nowPlaying: room.nowPlaying || '',
    memberCount: room.members.size,
    occupiedSeats: room.seats.filter((s) => s.userId !== null).length,
    createdAt: room.createdAt,
  };
}

// --- Express App Setup ---
const app = express();
app.use(express.json({ limit: '24mb' }));

// --- Uploaded Media Storage (Serves real MP4/WebM/images with HTTP Range for iOS/Android smooth playback) ---
const UPLOADS_DIR = path.join(GREEDY_STATE_DIR, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  try {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  } catch {
    // ignore read-only fs
  }
}

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
};

const EXT_TO_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
};

function persistDataUrlToUpload(url: string | undefined, prefix = 'media'): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed.startsWith('data:')) return trimmed;
  const match = /^data:([^;,]+)(?:;[^,]+)*;base64,([A-Za-z0-9+/=\s]+)$/i.exec(trimmed);
  if (!match) return trimmed;
  const mime = match[1].toLowerCase().trim();
  if (mime.startsWith('video/') && !MIME_TO_EXT[mime]) return '';
  const ext = MIME_TO_EXT[mime] || (mime.startsWith('image/') ? '.jpg' : '');
  if (!ext) return trimmed;
  try {
    if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'media';
    const fileName = `${safePrefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${ext}`;
    const fullPath = path.join(UPLOADS_DIR, fileName);
    const buf = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
    if (buf.length === 0 || (mime.startsWith('video/') && buf.length > 8 * 1024 * 1024)) return '';
    fs.writeFileSync(fullPath, buf);
    return `/api/uploads/${fileName}`;
  } catch {
    return trimmed;
  }
}

function getAppBuildVersion(): string {
  try {
    const distIndex = path.resolve(__dirname, 'dist', 'index.html');
    if (fs.existsSync(distIndex)) {
      return `build-${Math.floor(fs.statSync(distIndex).mtimeMs)}`;
    }
  } catch {
    // ignore
  }
  return `dev-${SERVER_BOOT_TS}`;
}
const SERVER_BOOT_TS = Date.now();

// --- Persistent Platform Config (Dynamic Gifts, VIP Video Gifts, Discover, Games, Banned Users, App Settings) ---
interface GiftOverride {
  nameAr?: string;
  nameEn?: string;
  price?: string;
  category?: string;
  fullScreen?: boolean;
  emoji?: string;
  badgeLabel?: string;
  enabled?: boolean;
  accentHex?: string;
  rarity?: string;
  iconKey?: string;
  imageUrl?: string;
  videoUrl?: string;
  designedForId?: string;
  vipLevel?: number;
  videoDurationDays?: 10 | 20 | 30;
}

interface CustomGiftConfig {
  id: string;
  nameAr: string;
  nameEn: string;
  price: string;
  category: string;
  rarity: string;
  fullScreen: boolean;
  iconKey: string;
  accentHex: string;
  emoji?: string;
  flagCode?: string;
  badgeLabel?: string;
  imageUrl?: string;
  videoUrl?: string;
  videoDurationSec?: number;
  ownerUid?: string;
  designedForId?: string;
  vipLevel?: number;
  videoDurationDays?: 10 | 20 | 30;
  enabled: boolean;
  createdAt: string;
}

interface ReceivedVideoGiftRecord {
  id: string;
  recipientUid: string;
  giftId: string;
  giftName: string;
  videoUrl: string;
  imageUrl?: string;
  fromName: string;
  durationDays: 10 | 20 | 30;
  receivedAt: string;
  expiresAt: string;
}

const userVideoGifts: ReceivedVideoGiftRecord[] = [];

function pruneExpiredVideoGifts() {
  const now = Date.now();
  for (let i = userVideoGifts.length - 1; i >= 0; i -= 1) {
    if (new Date(userVideoGifts[i].expiresAt).getTime() <= now) {
      userVideoGifts.splice(i, 1);
    }
  }
}

interface DiscoverCardItem {
  id: string;
  kind: 'agency' | 'activity';
  title: string;
  description: string;
  imageUrl: string;
  roomId: string;
  badge?: string;
  createdAt: string;
}

interface ServerDmMessage {
  id: string;
  threadId: string;
  senderId: string;
  recipientId: string;
  senderName: string;
  senderAvatar?: string;
  text: string;
  createdAt: string;
}

interface GameConfigItem {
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

interface AppSettingsConfig {
  noticeBanner: string;
  homeBannerUrl: string;
  welcomeMessage: string;
  entertainmentMode: boolean;
  noTargetPolicy: boolean;
  minRechargeAmount: string;
  welcomeSplashUrl: string;
  welcomeSplashEnabled: boolean;
  welcomeSplashDurationSec: number;
}

const PLATFORM_CONFIG_FILE = path.join(GREEDY_STATE_DIR, 'platform_config.json');
const MINI_GAMES_FILE = path.join(GREEDY_STATE_DIR, 'mini_games_state.json');
const DM_STATE_FILE = path.join(GREEDY_STATE_DIR, 'dm_state.json');

const giftOverrides = new Map<string, GiftOverride>();
const customGifts = new Map<string, CustomGiftConfig>();
const discoverItems: DiscoverCardItem[] = [];
const userAvatarOverrides = new Map<string, string>();
let avatarResetVersion = 0;
const bannedUsers = new Set<string>();
const dmMessages: ServerDmMessage[] = [];

const DEFAULT_GAME_CONFIGS: GameConfigItem[] = [
  { id: 'greedy-cat', nameAr: 'القط الجشع', nameEn: 'Greedy Cat', descriptionAr: 'جولة مباشرة كل 20 ثانية مع قائمة الفائزين والريش', enabled: true, minBet: '100', maxBet: '500000000', accentHex: '#F59E0B', badge: '20ث' },
  { id: 'supercar', nameAr: 'سوبر كار', nameEn: 'Supercar', descriptionAr: 'طاولة روليت السيارات الفاخرة بمضاعفات تصل إلى ×100', enabled: true, minBet: '1000', maxBet: '500000000', accentHex: '#EF4444', badge: '×100' },
  { id: 'box', nameAr: 'صندوق الغموض', nameEn: 'Mystery Box', descriptionAr: 'اختر الصندوق السري واكشف مضاعف الكونز الفوري', enabled: true, minBet: '1000', maxBet: '500000000', accentHex: '#A855F7', badge: '×20' },
  { id: 'fruit', nameAr: 'عجلة الفواكه', nameEn: 'Fruit Wheel', descriptionAr: 'عجلة 3×3 بالفواكه الثمانية ومضاعفات حتى ×40', enabled: true, minBet: '1000', maxBet: '500000000', accentHex: '#22C55E', badge: '×40' },
  { id: 'delicious', nameAr: 'ديليشوس', nameEn: 'Delicious', descriptionAr: 'عجلة الأطعمة الفاخرة (لحمة / خضروات) حتى ×45', enabled: true, minBet: '10000', maxBet: '500000000', accentHex: '#DC2626', badge: '×45' },
  { id: 'lucky-777', nameAr: 'لاكي 777', nameEn: 'Lucky 777', descriptionAr: 'ماكينة 777 الكلاسيكية بفرصة الجائزة الكبرى', enabled: true, minBet: '2000', maxBet: '500000000', accentHex: '#EAB308', badge: '×77' },
  { id: 'olympus', nameAr: 'أولمبوس', nameEn: 'Olympus', descriptionAr: 'صواعق أولمبوس ومضاعفات متراكمة مذهلة', enabled: true, minBet: '2000', maxBet: '500000000', accentHex: '#38BDF8', badge: '×50' },
  { id: 'lucky-box', nameAr: 'صندوق الحظ', nameEn: 'Lucky Box', descriptionAr: 'صناديق برونزية وفضية وذهبية وملكية مليئة بالكونز', enabled: true, minBet: '5000', maxBet: '500000000', accentHex: '#EC4899', badge: '×30' },
  { id: 'jackpot', nameAr: 'جاكبوت الكبرى', nameEn: 'Jackpot', descriptionAr: 'وعاء الجائزة التراكمية المشتركة لجميع اللاعبين', enabled: true, minBet: '5000', maxBet: '500000000', accentHex: '#D4AF37', badge: 'POOL' },
  { id: 'group-lucky', nameAr: 'حظ الجماعة', nameEn: 'Group Lucky', descriptionAr: 'عجلة الفرق الأربعة الجماعية للمسابقات والترفيه', enabled: true, minBet: '1000', maxBet: '500000000', accentHex: '#8B5CF6', badge: '×12' },
  { id: 'fox-wolf', nameAr: 'ثعلب ضد ذئب', nameEn: 'Fox vs Wolf', descriptionAr: 'اختر الثعلب أو الذئب واربح مضاعفات فورية', enabled: true, minBet: '1000', maxBet: '500000000', accentHex: '#F97316', badge: '×25' },
  { id: 'foodie', nameAr: 'الوجبات اللذيذة', nameEn: 'Foodie', descriptionAr: 'اختر وجبتك المفضلة واربح حتى ×45', enabled: true, minBet: '1000', maxBet: '500000000', accentHex: '#EA580C', badge: '×45' },
  { id: 'candy', nameAr: 'كاندي', nameEn: 'Candy', descriptionAr: 'حلوى الحظ الملونة بمضاعفات سريعة حتى ×30', enabled: true, minBet: '1000', maxBet: '500000000', accentHex: '#EC4899', badge: '×30' },
  { id: 'sphinx-jackpot', nameAr: 'جاكبوت أبو الهول', nameEn: 'Sphinx Jackpot', descriptionAr: 'كنوز الفراعنة وجوائز الجاكبوت الكبرى', enabled: true, minBet: '2000', maxBet: '500000000', accentHex: '#EAB308', badge: 'POOL' },
  { id: 'slot', nameAr: 'سلوت المصباح', nameEn: 'Slot', descriptionAr: 'سلوت المصباح الذهبي بمضاعفات حتى ×50', enabled: true, minBet: '1000', maxBet: '500000000', accentHex: '#A855F7', badge: '×50' },
  { id: 'fruit-77', nameAr: 'فواكه 77', nameEn: 'Fruit 77', descriptionAr: 'ماكينة الفواكه والسبعات الكلاسيكية حتى ×77', enabled: true, minBet: '1000', maxBet: '500000000', accentHex: '#9333EA', badge: '×77' },
  { id: 'fishing', nameAr: 'صيد الذهب', nameEn: 'Golds Fishing', descriptionAr: 'اصطد الكنوز والأسماك الذهبية حتى ×35', enabled: true, minBet: '1000', maxBet: '500000000', accentHex: '#0EA5E9', badge: '×35' },
  { id: 'sphinx', nameAr: 'فتحة أبو الهول', nameEn: 'Sphinx', descriptionAr: 'فتحة أبو الهول الذهبية بمضاعفات حتى ×40', enabled: true, minBet: '1000', maxBet: '500000000', accentHex: '#D97706', badge: '×40' },
  { id: 'teen-patti', nameAr: 'تين باتي', nameEn: 'TeenPatti', descriptionAr: 'أوراق تين باتي السريعة حتى ×12', enabled: true, minBet: '1000', maxBet: '500000000', accentHex: '#EF4444', badge: '×12' },
  { id: 'euro-cup', nameAr: 'الاتحاد الأوروبي', nameEn: 'Euro Cup', descriptionAr: 'توقع البطل واربح مضاعفات البطولة حتى ×25', enabled: true, minBet: '1000', maxBet: '500000000', accentHex: '#F59E0B', badge: '×25' },
  { id: 'gold-game', nameAr: 'لعبة الذهب', nameEn: 'Gold Game', descriptionAr: 'اربح سبائك وجوائز الذهب حتى ×50', enabled: true, minBet: '1000', maxBet: '500000000', accentHex: '#FACC15', badge: '×50' },
];

let gameConfigs: GameConfigItem[] = DEFAULT_GAME_CONFIGS.map((g) => ({ ...g }));
let appSettings: AppSettingsConfig = {
  noticeBanner: '',
  homeBannerUrl: '',
  welcomeMessage: '',
  entertainmentMode: true,
  noTargetPolicy: true,
  minRechargeAmount: '1',
  welcomeSplashUrl: '',
  welcomeSplashEnabled: true,
  welcomeSplashDurationSec: 5,
};

function loadDmState() {
  try {
    if (!fs.existsSync(DM_STATE_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(DM_STATE_FILE, 'utf-8'));
    if (Array.isArray(raw)) {
      dmMessages.length = 0;
      for (const m of raw.slice(-2000)) {
        if (m && m.id && m.senderId && m.recipientId) dmMessages.push(m as ServerDmMessage);
      }
    }
  } catch {
    // ignore
  }
}

function saveDmState() {
  try {
    if (!fs.existsSync(GREEDY_STATE_DIR)) fs.mkdirSync(GREEDY_STATE_DIR, { recursive: true });
    fs.writeFileSync(DM_STATE_FILE, JSON.stringify(dmMessages.slice(-2000)), 'utf-8');
  } catch {
    // ignore
  }
}

loadDmState();

function loadPlatformConfig() {
  try {
    if (!fs.existsSync(PLATFORM_CONFIG_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(PLATFORM_CONFIG_FILE, 'utf-8'));
    if (raw.giftOverrides && typeof raw.giftOverrides === 'object') {
      for (const [k, v] of Object.entries(raw.giftOverrides)) {
        if (v && typeof v === 'object') giftOverrides.set(k, v as GiftOverride);
      }
    }
    if (Array.isArray(raw.customGifts)) {
      customGifts.clear();
      let migrated = false;
      for (const g of raw.customGifts) {
        if (g && typeof g.id === 'string') {
          const item = { ...(g as CustomGiftConfig) };
          if (item.videoUrl) {
            delete item.videoUrl;
            migrated = true;
          }
          if (item.imageUrl && item.imageUrl.startsWith('data:')) {
            const nextImg = persistDataUrlToUpload(item.imageUrl, 'giftimg');
            if (nextImg !== item.imageUrl) { item.imageUrl = nextImg; migrated = true; }
          }
          customGifts.set(item.id, item);
        }
      }
      if (migrated) {
        setTimeout(() => savePlatformConfig(), 50);
      }
    }
    if (Array.isArray(raw.discoverItems)) {
      discoverItems.length = 0;
      for (const item of raw.discoverItems) {
        if (item && typeof item.id === 'string' && typeof item.title === 'string') {
          const next = { ...(item as DiscoverCardItem) };
          if (next.imageUrl && next.imageUrl.startsWith('data:')) {
            next.imageUrl = persistDataUrlToUpload(next.imageUrl, 'disc');
          }
          discoverItems.push(next);
        }
      }
    }
    avatarResetVersion = typeof raw.avatarResetVersion === 'number' ? raw.avatarResetVersion : 0;
    if (avatarResetVersion < AVATAR_RESET_VERSION) {
      // One-time global reset: wipe ALL existing avatars (including owner Google photo) to safe default
      userAvatarOverrides.clear();
      avatarResetVersion = AVATAR_RESET_VERSION;
      for (const list of phoneAccountSlots.values()) {
        for (const slot of list) {
          slot.avatarUrl = '/default-avatar.svg';
        }
      }
      saveAccountsState();
      setTimeout(() => {
        for (const m of moments) {
          m.authorAvatar = '/default-avatar.svg';
        }
        saveMomentsPersistence();
        savePlatformConfig();
        console.log('Applied global avatar reset v' + AVATAR_RESET_VERSION);
      }, 150);
    } else if (raw.userAvatarOverrides && typeof raw.userAvatarOverrides === 'object') {
      let migratedAvatars = false;
      for (const [uid, url] of Object.entries(raw.userAvatarOverrides)) {
        if (typeof url === 'string' && url) {
          if (url.startsWith('data:')) {
            const nextUrl = persistDataUrlToUpload(url, 'avatar');
            userAvatarOverrides.set(uid, nextUrl);
            if (nextUrl !== url) migratedAvatars = true;
          } else {
            userAvatarOverrides.set(uid, url);
          }
        }
      }
      if (migratedAvatars) {
        console.log('Migrated user avatar overrides to real files in .tafran_data/uploads');
        setTimeout(() => savePlatformConfig(), 80);
      }
    }
    if (Array.isArray(raw.gameConfigs) && raw.gameConfigs.length > 0) {
      const merged = DEFAULT_GAME_CONFIGS.map((def) => {
        const saved = raw.gameConfigs.find((x: GameConfigItem) => x?.id === def.id);
        return saved ? { ...def, ...saved, id: def.id } : { ...def };
      });
      const defaultIds = new Set(DEFAULT_GAME_CONFIGS.map((d) => d.id));
      for (const extra of raw.gameConfigs as GameConfigItem[]) {
        if (extra && typeof extra.id === 'string' && extra.id && !defaultIds.has(extra.id)) {
          merged.push({
            id: extra.id,
            nameAr: String(extra.nameAr || extra.id).slice(0, 50),
            nameEn: String(extra.nameEn || extra.nameAr || extra.id).slice(0, 50),
            descriptionAr: String(extra.descriptionAr || 'لعبة جديدة مضافة من الإدارة').slice(0, 200),
            enabled: extra.enabled !== false,
            minBet: /^[0-9]+$/.test(String(extra.minBet || '')) ? String(extra.minBet) : '1000',
            maxBet: /^[0-9]+$/.test(String(extra.maxBet || '')) ? String(extra.maxBet) : '500000000',
            accentHex: typeof extra.accentHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(extra.accentHex) ? extra.accentHex : '#D4AF37',
            badge: String(extra.badge || '×50').slice(0, 12),
          });
        }
      }
      gameConfigs = merged;
    }
    if (raw.userVipOverrides && typeof raw.userVipOverrides === 'object') {
      for (const [uid, val] of Object.entries(raw.userVipOverrides)) {
        if (val && typeof val === 'object') {
          const v = val as Partial<UserVipOverride>;
          const lvl = Math.min(5, Math.max(0, Math.floor(Number(v.vipLevel) || 0)));
          const tier = vipTiers.find((t) => t.level === lvl);
          userVipOverrides.set(uid, {
            vipLevel: lvl,
            frameId: typeof v.frameId === 'string' && v.frameId ? v.frameId : tier?.frameId || 'none',
            entranceId: typeof v.entranceId === 'string' && v.entranceId ? v.entranceId : tier?.entranceId || 'none',
            expiresAt: typeof v.expiresAt === 'string' ? v.expiresAt : undefined,
            lastDailyClaim: typeof v.lastDailyClaim === 'string' ? v.lastDailyClaim : undefined,
          });
        }
      }
    }
    if (Array.isArray(raw.bannedUsers)) {
      for (const u of raw.bannedUsers) {
        if (typeof u === 'string' && u) bannedUsers.add(u);
      }
    }
    if (Array.isArray(raw.userVideoGifts)) {
      userVideoGifts.length = 0;
      const now = Date.now();
      for (const vg of raw.userVideoGifts) {
        if (vg && typeof vg.id === 'string' && typeof vg.expiresAt === 'string' && new Date(vg.expiresAt).getTime() > now) {
          userVideoGifts.push(vg as ReceivedVideoGiftRecord);
        }
      }
    }
    if (raw.appSettings && typeof raw.appSettings === 'object') {
      appSettings = { ...appSettings, ...raw.appSettings, noTargetPolicy: true, entertainmentMode: true };
      // Clear legacy welcome notice text if it matches the old hardcoded message
      if (appSettings.noticeBanner && appSettings.noticeBanner.includes('بدون نظام تارجت')) {
        appSettings.noticeBanner = '';
      }
      if (appSettings.homeBannerUrl && appSettings.homeBannerUrl.startsWith('data:')) {
        appSettings.homeBannerUrl = persistDataUrlToUpload(appSettings.homeBannerUrl, 'banner');
        setTimeout(() => savePlatformConfig(), 120);
      }
    }
  } catch {
    // use clean defaults
  }
}

function savePlatformConfig() {
  try {
    pruneExpiredVideoGifts();
    if (!fs.existsSync(GREEDY_STATE_DIR)) fs.mkdirSync(GREEDY_STATE_DIR, { recursive: true });
    const obj: Record<string, GiftOverride> = {};
    for (const [k, v] of giftOverrides.entries()) obj[k] = v;
    const avatarObj: Record<string, string> = {};
    for (const [uid, url] of userAvatarOverrides.entries()) avatarObj[uid] = url;
    const vipObj: Record<string, UserVipOverride> = {};
    for (const [uid, ov] of userVipOverrides.entries()) vipObj[uid] = ov;
    fs.writeFileSync(
      PLATFORM_CONFIG_FILE,
      JSON.stringify({
        giftOverrides: obj,
        customGifts: Array.from(customGifts.values()),
        discoverItems,
        userAvatarOverrides: avatarObj,
        avatarResetVersion,
        userVipOverrides: vipObj,
        userVideoGifts: userVideoGifts.slice(-200),
        gameConfigs,
        bannedUsers: Array.from(bannedUsers),
        appSettings,
      }),
      'utf-8',
    );
  } catch {
    // ignore read-only fs
  }
}

loadPlatformConfig();

function getEffectiveGiftsList() {
  const result: Array<{
    id: string;
    nameAr: string;
    nameEn: string;
    priceCoins: string;
    priceCoinsNum: number;
    fullScreen: boolean;
    iconKey: string;
    accentHex: string;
    rarity: string;
    category: string;
    emoji?: string;
    flagCode?: string;
    badgeLabel?: string;
    imageUrl?: string;
    videoUrl?: string;
    videoDurationSec?: number;
    ownerUid?: string;
    designedForId?: string;
    vipLevel?: number;
    videoDurationDays?: 10 | 20 | 30;
    enabled: boolean;
  }> = [];
  const legacyDeletedVideoIds = new Set(['vid-dragon', 'vid-palace', 'vid-car', 'vid-fireworks']);
  for (const cg of customGifts.values()) {
    if (legacyDeletedVideoIds.has(cg.id)) continue;
    const pStr = /^[0-9]+$/.test(cg.price) ? cg.price : '100000';
    result.push({
      id: cg.id,
      nameAr: cg.nameAr,
      nameEn: cg.nameEn || cg.nameAr,
      priceCoins: pStr,
      priceCoinsNum: Number(BigInt(pStr) > 9_000_000_000_000n ? 9_000_000_000_000n : BigInt(pStr)),
      fullScreen: false,
      iconKey: cg.iconKey || 'crown',
      accentHex: cg.accentHex || '#D4AF37',
      rarity: cg.rarity || 'legendary',
      category: cg.category || 'vip',
      emoji: cg.emoji,
      flagCode: cg.flagCode,
      badgeLabel: cg.badgeLabel || (cg.category === 'video' ? 'VIDEO ≤10s' : cg.designedForId ? `ID:${cg.designedForId}` : 'VIP'),
      imageUrl: cg.imageUrl,
      videoUrl: cg.videoUrl,
      videoDurationSec: cg.videoDurationSec,
      ownerUid: cg.ownerUid,
      designedForId: cg.designedForId,
      vipLevel: cg.vipLevel,
      videoDurationDays: cg.videoDurationDays === 10 || cg.videoDurationDays === 20 ? cg.videoDurationDays : 30,
      enabled: cg.enabled !== false,
    });
  }
  for (const [id, base] of Object.entries(SERVER_GIFTS)) {
    const ov = giftOverrides.get(id);
    const priceStr = ov?.price && /^[0-9]+$/.test(ov.price) ? ov.price : base.price.toString();
    result.push({
      id,
      nameAr: ov?.nameAr || base.nameAr,
      nameEn: ov?.nameEn || base.nameEn,
      priceCoins: priceStr,
      priceCoinsNum: Number(BigInt(priceStr) > 9_000_000_000_000n ? 9_000_000_000_000n : BigInt(priceStr)),
      fullScreen: false,
      iconKey: ov?.iconKey || base.iconKey,
      accentHex: ov?.accentHex || base.accentHex,
      rarity: ov?.rarity || base.rarity,
      category: ov?.category || base.category,
      emoji: ov?.emoji ?? base.emoji,
      flagCode: base.flagCode,
      badgeLabel: ov?.badgeLabel ?? base.badgeLabel,
      imageUrl: ov?.imageUrl,
      videoUrl: ov?.videoUrl,
      designedForId: ov?.designedForId,
      vipLevel: ov?.vipLevel,
      videoDurationDays: ov?.videoDurationDays,
      enabled: ov?.enabled !== false,
    });
  }
  return result;
}

function getEffectiveGift(giftId: string) {
  const cg = customGifts.get(giftId);
  if (cg) {
    const priceBig = /^[0-9]+$/.test(cg.price) ? BigInt(cg.price) : 100000n;
    return {
      id: cg.id,
      nameAr: cg.nameAr,
      nameEn: cg.nameEn || cg.nameAr,
      price: priceBig > 0n ? priceBig : 100000n,
      fullScreen: false,
      iconKey: cg.iconKey || 'crown',
      accentHex: cg.accentHex || '#D4AF37',
      rarity: cg.rarity || 'legendary',
      category: cg.category || 'vip',
      emoji: cg.emoji,
      flagCode: cg.flagCode,
      badgeLabel: cg.badgeLabel || (cg.category === 'video' ? 'VIDEO' : cg.designedForId ? `ID:${cg.designedForId}` : 'VIP'),
      imageUrl: cg.imageUrl,
      videoUrl: cg.videoUrl,
      videoDurationSec: cg.videoDurationSec,
      ownerUid: cg.ownerUid,
      designedForId: cg.designedForId,
      vipLevel: cg.vipLevel,
      videoDurationDays: (cg.videoDurationDays === 10 || cg.videoDurationDays === 20 ? cg.videoDurationDays : 30) as 10 | 20 | 30,
      enabled: cg.enabled !== false,
    };
  }
  const base = SERVER_GIFTS[giftId];
  if (!base) return null;
  const ov = giftOverrides.get(giftId);
  const priceBig = ov?.price && /^[0-9]+$/.test(ov.price) ? BigInt(ov.price) : base.price;
  return {
    id: giftId,
    nameAr: ov?.nameAr || base.nameAr,
    nameEn: ov?.nameEn || base.nameEn,
    price: priceBig > 0n ? priceBig : base.price,
    fullScreen: false,
    iconKey: ov?.iconKey || base.iconKey,
    accentHex: ov?.accentHex || base.accentHex,
    rarity: ov?.rarity || base.rarity,
    category: ov?.category || base.category,
    emoji: ov?.emoji ?? base.emoji,
    flagCode: base.flagCode,
    badgeLabel: ov?.badgeLabel ?? base.badgeLabel,
    imageUrl: ov?.imageUrl,
    videoUrl: ov?.videoUrl,
    videoDurationSec: undefined as number | undefined,
    designedForId: ov?.designedForId,
    vipLevel: ov?.vipLevel,
    videoDurationDays: ov?.videoDurationDays,
    enabled: ov?.enabled !== false,
  };
}

// --- Persistent Mini-Games Engine (8 New Playable Entertainment Games) ---
interface MiniGameHistoryItem {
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

interface MiniGamePlayerStat {
  uid: string;
  displayName: string;
  avatarUrl: string;
  wins: number;
  rounds: number;
  totalWon: bigint;
  totalBet: bigint;
  bestWin: bigint;
  lastPlayedAt: string;
}

let jackpotPool = 50_000_000n;
const miniGameHistory: Record<string, MiniGameHistoryItem[]> = {};
const miniGamePlayers = new Map<string, MiniGamePlayerStat>();
const miniGamePerGamePlayers = new Map<string, Map<string, MiniGamePlayerStat>>();

function loadMiniGamesState() {
  try {
    if (!fs.existsSync(MINI_GAMES_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(MINI_GAMES_FILE, 'utf-8'));
    if (raw.jackpotPool) jackpotPool = parseBigIntSafe(raw.jackpotPool, 50_000_000n);
    if (raw.history && typeof raw.history === 'object') {
      for (const [gid, arr] of Object.entries(raw.history)) {
        if (Array.isArray(arr)) miniGameHistory[gid] = arr.slice(0, 30) as MiniGameHistoryItem[];
      }
    }
    if (Array.isArray(raw.players)) {
      for (const p of raw.players) {
        if (!p?.uid) continue;
        miniGamePlayers.set(p.uid, {
          uid: p.uid,
          displayName: String(p.displayName || 'لاعب طفران').slice(0, 60),
          avatarUrl: String(p.avatarUrl || '').slice(0, 500),
          wins: Number(p.wins) || 0,
          rounds: Number(p.rounds) || 0,
          totalWon: parseBigIntSafe(p.totalWon, 0n),
          totalBet: parseBigIntSafe(p.totalBet, 0n),
          bestWin: parseBigIntSafe(p.bestWin, 0n),
          lastPlayedAt: String(p.lastPlayedAt || new Date().toISOString()),
        });
      }
    }
    if (raw.perGamePlayers && typeof raw.perGamePlayers === 'object') {
      for (const [gid, list] of Object.entries(raw.perGamePlayers)) {
        if (!Array.isArray(list)) continue;
        const m = new Map<string, MiniGamePlayerStat>();
        for (const p of list as Array<Record<string, unknown>>) {
          if (!p?.uid) continue;
          const uid = String(p.uid);
          m.set(uid, {
            uid,
            displayName: String(p.displayName || 'لاعب طفران').slice(0, 60),
            avatarUrl: String(p.avatarUrl || '').slice(0, 500),
            wins: Number(p.wins) || 0,
            rounds: Number(p.rounds) || 0,
            totalWon: parseBigIntSafe(p.totalWon, 0n),
            totalBet: parseBigIntSafe(p.totalBet, 0n),
            bestWin: parseBigIntSafe(p.bestWin, 0n),
            lastPlayedAt: String(p.lastPlayedAt || new Date().toISOString()),
          });
        }
        miniGamePerGamePlayers.set(gid, m);
      }
    }
  } catch {
    // start fresh cleanly
  }
}

let miniGamesSaveTimer: NodeJS.Timeout | null = null;
function scheduleMiniGamesSave() {
  if (miniGamesSaveTimer) return;
  miniGamesSaveTimer = setTimeout(() => {
    miniGamesSaveTimer = null;
    try {
      if (!fs.existsSync(GREEDY_STATE_DIR)) fs.mkdirSync(GREEDY_STATE_DIR, { recursive: true });
      const perGameObj: Record<string, unknown[]> = {};
      for (const [gid, m] of miniGamePerGamePlayers.entries()) {
        perGameObj[gid] = Array.from(m.values()).map((p) => ({
          ...p,
          totalWon: p.totalWon.toString(),
          totalBet: p.totalBet.toString(),
          bestWin: p.bestWin.toString(),
        }));
      }
      fs.writeFileSync(
        MINI_GAMES_FILE,
        JSON.stringify({
          jackpotPool: jackpotPool.toString(),
          history: miniGameHistory,
          players: Array.from(miniGamePlayers.values()).map((p) => ({
            ...p,
            totalWon: p.totalWon.toString(),
            totalBet: p.totalBet.toString(),
            bestWin: p.bestWin.toString(),
          })),
          perGamePlayers: perGameObj,
        }),
        'utf-8',
      );
    } catch {
      // ignore read-only fs
    }
  }, 350);
}

loadMiniGamesState();

function serializeMiniGamesState() {
  const leaderboards: Record<string, Array<{ uid: string; displayName: string; avatarUrl: string; wins: number; rounds: number; totalWon: string; bestWin: string }>> = {};
  for (const cfg of gameConfigs) {
    if (cfg.id === 'greedy-cat') continue;
    const m = miniGamePerGamePlayers.get(cfg.id);
    if (!m) {
      leaderboards[cfg.id] = [];
      continue;
    }
    leaderboards[cfg.id] = Array.from(m.values())
      .sort((a, b) => (b.totalWon > a.totalWon ? 1 : b.totalWon < a.totalWon ? -1 : 0))
      .slice(0, 15)
      .map((p) => ({
        uid: p.uid,
        displayName: p.displayName,
        avatarUrl: p.avatarUrl,
        wins: p.wins,
        rounds: p.rounds,
        totalWon: p.totalWon.toString(),
        bestWin: p.bestWin.toString(),
      }));
  }
  return {
    jackpotPool: jackpotPool.toString(),
    gameConfigs,
    history: miniGameHistory,
    leaderboards,
  };
}

function resolveMiniGameOutcome(gameId: string, bet: bigint, choice?: string) {
  const roll = crypto.randomInt(0, 10000); // 0..9999 fair CSPRNG
  if (gameId === 'supercar') {
    // Exact 9 car multipliers requested: 2, 5, 8, 10, 20, 30, 50, 88, 100
    const cars = [
      { id: 'car_2', label: 'BMW', symbol: '🚙', mult: 2, chance: 2200 },
      { id: 'car_5', label: 'Mercedes', symbol: '🚘', mult: 5, chance: 1100 },
      { id: 'car_8', label: 'Land Rover', symbol: '🚐', mult: 8, chance: 680 },
      { id: 'car_10', label: 'Audi R8', symbol: '🚗', mult: 10, chance: 540 },
      { id: 'car_20', label: 'Bentley', symbol: '🚕', mult: 20, chance: 280 },
      { id: 'car_30', label: 'Porsche', symbol: '🏎️', mult: 30, chance: 190 },
      { id: 'car_50', label: 'Ferrari', symbol: '🏁', mult: 50, chance: 110 },
      { id: 'car_88', label: 'Lamborghini', symbol: '👑', mult: 88, chance: 60 },
      { id: 'car_100', label: 'Bugatti', symbol: '💎', mult: 100, chance: 40 },
    ];
    let acc = 0;
    const hit = cars.find((c) => { acc += c.chance; return roll < acc; });
    if (hit) {
      const targetMatch = !choice || choice === 'any' || choice === hit.id || choice === String(hit.mult);
      if (targetMatch) return { won: true, multiplier: hit.mult, win: bet * BigInt(hit.mult), outcomeLabel: `${hit.label} ×${hit.mult}`, outcomeSymbol: hit.symbol, outcomeId: hit.id };
      return { won: false, multiplier: 0, win: 0n, outcomeLabel: `${hit.label} ×${hit.mult}`, outcomeSymbol: hit.symbol, outcomeId: hit.id };
    }
    return { won: false, multiplier: 0, win: 0n, outcomeLabel: 'خسارة السباق', outcomeSymbol: '🏁', outcomeId: 'miss' };
  }
  if (gameId === 'box') {
    if (roll < 150) return { won: true, multiplier: 20, win: bet * 20n, outcomeLabel: 'الصندوق الملكي الأسطوري', outcomeSymbol: '👑', outcomeId: 'royal' };
    if (roll < 700) return { won: true, multiplier: 8, win: bet * 8n, outcomeLabel: 'صندوق الذهب', outcomeSymbol: '💰', outcomeId: 'gold' };
    if (roll < 2200) return { won: true, multiplier: 3, win: bet * 3n, outcomeLabel: 'صندوق الفضة', outcomeSymbol: '🎁', outcomeId: 'silver' };
    if (roll < 4200) return { won: true, multiplier: 2, win: bet * 2n, outcomeLabel: 'صندوق الكونز', outcomeSymbol: '📦', outcomeId: 'bronze' };
    return { won: false, multiplier: 0, win: 0n, outcomeLabel: 'صندوق فارغ', outcomeSymbol: '📭', outcomeId: 'empty' };
  }
  if (gameId === 'fruit') {
    const fruits = [
      { id: 'tomato', label: 'طماطم', symbol: '🍅', mult: 5, chance: 1100 },
      { id: 'kiwi', label: 'كيوي', symbol: '🥝', mult: 5, chance: 1100 },
      { id: 'orange', label: 'برتقال', symbol: '🍊', mult: 5, chance: 1100 },
      { id: 'lemon', label: 'ليمون', symbol: '🍋', mult: 5, chance: 1100 },
      { id: 'cherry', label: 'كرز', symbol: '🍒', mult: 10, chance: 550 },
      { id: 'strawberry', label: 'فراولة', symbol: '🍓', mult: 15, chance: 350 },
      { id: 'grapes', label: 'عنب', symbol: '🍇', mult: 25, chance: 200 },
      { id: 'watermelon', label: 'بطيخ', symbol: '🍉', mult: 40, chance: 120 },
    ];
    let acc = 0;
    const hit = fruits.find((f) => { acc += f.chance; return roll < acc; });
    if (hit) {
      const targetMatch = !choice || choice === 'any' || choice === hit.id;
      if (targetMatch) return { won: true, multiplier: hit.mult, win: bet * BigInt(hit.mult), outcomeLabel: hit.label, outcomeSymbol: hit.symbol, outcomeId: hit.id };
      return { won: false, multiplier: 0, win: 0n, outcomeLabel: `ظهرت ${hit.label}`, outcomeSymbol: hit.symbol, outcomeId: hit.id };
    }
    return { won: false, multiplier: 0, win: 0n, outcomeLabel: 'حاول مرة أخرى', outcomeSymbol: '🍊', outcomeId: 'miss' };
  }
  if (gameId === 'delicious') {
    const dishes = [
      { id: 'tomato', label: 'طماطم', symbol: '🍅', mult: 5, group: 'veg', chance: 1050 },
      { id: 'lettuce', label: 'خس', symbol: '🥬', mult: 5, group: 'veg', chance: 1050 },
      { id: 'corn', label: 'ذرة', symbol: '🌽', mult: 5, group: 'veg', chance: 1050 },
      { id: 'carrot', label: 'جزر', symbol: '🥕', mult: 5, group: 'veg', chance: 1050 },
      { id: 'hotdog', label: 'هوت دوج', symbol: '🌭', mult: 10, group: 'meat', chance: 550 },
      { id: 'kebab', label: 'مشويات', symbol: '🍢', mult: 15, group: 'meat', chance: 350 },
      { id: 'chicken', label: 'دجاج مشوي', symbol: '🍗', mult: 25, group: 'meat', chance: 200 },
      { id: 'steak', label: 'ستيك فاخر', symbol: '🥩', mult: 45, group: 'meat', chance: 110 },
    ];
    let acc = 0;
    const hit = dishes.find((d) => { acc += d.chance; return roll < acc; });
    if (hit) {
      const targetMatch =
        !choice || choice === 'any' || choice === hit.id || (choice === 'veg' && hit.group === 'veg') || (choice === 'meat' && hit.group === 'meat');
      const finalMult = choice === 'veg' || choice === 'meat' ? (hit.group === 'veg' ? 2 : 3) : hit.mult;
      if (targetMatch) return { won: true, multiplier: finalMult, win: bet * BigInt(finalMult), outcomeLabel: hit.label, outcomeSymbol: hit.symbol, outcomeId: hit.id };
      return { won: false, multiplier: 0, win: 0n, outcomeLabel: `النتيجة: ${hit.label}`, outcomeSymbol: hit.symbol, outcomeId: hit.id };
    }
    return { won: false, multiplier: 0, win: 0n, outcomeLabel: 'لم يحالفك الحظ', outcomeSymbol: '🍽️', outcomeId: 'miss' };
  }
  if (gameId === 'lucky-777') {
    const slotSyms = ['7️⃣', '💎', '👑', '🔔', '🍒', '⭐'];
    if (roll < 70) return { won: true, multiplier: 77, win: bet * 77n, outcomeLabel: '🔥 جاكبوت ثلاث سبعات 777! ×77', outcomeSymbol: '7️⃣', outcomeId: '777', reels: ['7️⃣', '7️⃣', '7️⃣'] };
    if (roll < 360) return { won: true, multiplier: 20, win: bet * 20n, outcomeLabel: 'ثلاث ماسات ملكية ×20', outcomeSymbol: '💎', outcomeId: 'diamond', reels: ['💎', '💎', '💎'] };
    if (roll < 820) return { won: true, multiplier: 12, win: bet * 12n, outcomeLabel: 'ثلاث تيجان ذهبية ×12', outcomeSymbol: '👑', outcomeId: 'crown', reels: ['👑', '👑', '👑'] };
    if (roll < 1550) return { won: true, multiplier: 6, win: bet * 6n, outcomeLabel: 'أجراس الحظ الثلاثة ×6', outcomeSymbol: '🔔', outcomeId: 'bell', reels: ['🔔', '🔔', '🔔'] };
    if (roll < 2600) return { won: true, multiplier: 3, win: bet * 3n, outcomeLabel: 'ثلاث حبات كرز ×3', outcomeSymbol: '🍒', outcomeId: 'cherry', reels: ['🍒', '🍒', '🍒'] };
    if (roll < 3900) return { won: true, multiplier: 2, win: bet * 2n, outcomeLabel: 'تطابق نجمتين ×2', outcomeSymbol: '⭐', outcomeId: 'star', reels: ['⭐', '⭐', slotSyms[crypto.randomInt(0, 5)]] };
    const r1 = slotSyms[crypto.randomInt(0, slotSyms.length)];
    const r2 = slotSyms[(slotSyms.indexOf(r1) + 1) % slotSyms.length];
    const r3 = slotSyms[(slotSyms.indexOf(r1) + 2) % slotSyms.length];
    return { won: false, multiplier: 0, win: 0n, outcomeLabel: 'دورة بدون تطابق', outcomeSymbol: r1, outcomeId: 'miss', reels: [r1, r2, r3] };
  }
  if (gameId === 'olympus') {
    if (roll < 90) return { won: true, multiplier: 50, win: bet * 50n, outcomeLabel: 'صاعقة أولمبوس الكبرى ×50', outcomeSymbol: '⚡', outcomeId: 'zeus50' };
    if (roll < 500) return { won: true, multiplier: 12, win: bet * 12n, outcomeLabel: 'تاج السماء ×12', outcomeSymbol: '👑', outcomeId: 'crown12' };
    if (roll < 1600) return { won: true, multiplier: 4, win: bet * 4n, outcomeLabel: 'كرة البرق ×4', outcomeSymbol: '🔮', outcomeId: 'orb4' };
    if (roll < 3800) return { won: true, multiplier: 2, win: bet * 2n, outcomeLabel: 'شرارة أولمبوس ×2', outcomeSymbol: '✨', outcomeId: 'spark2' };
    return { won: false, multiplier: 0, win: 0n, outcomeLabel: 'هدأت العاصفة', outcomeSymbol: '🌩️', outcomeId: 'miss' };
  }
  if (gameId === 'lucky-box') {
    if (roll < 120) return { won: true, multiplier: 30, win: bet * 30n, outcomeLabel: 'صندوق طفران الملكي', outcomeSymbol: '💎', outcomeId: 'royal' };
    if (roll < 600) return { won: true, multiplier: 10, win: bet * 10n, outcomeLabel: 'صندوق الحظ الذهبي', outcomeSymbol: '🏆', outcomeId: 'gold' };
    if (roll < 2000) return { won: true, multiplier: 3, win: bet * 3n, outcomeLabel: 'صندوق الحظ الفضي', outcomeSymbol: '🎀', outcomeId: 'silver' };
    if (roll < 4000) return { won: true, multiplier: 2, win: bet * 2n, outcomeLabel: 'صندوق الحظ البرونزي', outcomeSymbol: '🎁', outcomeId: 'bronze' };
    return { won: false, multiplier: 0, win: 0n, outcomeLabel: 'صندوق فارغ', outcomeSymbol: '🎊', outcomeId: 'empty' };
  }
  if (gameId === 'jackpot') {
    if (roll < 35) {
      const bonus = jackpotPool > 0n ? jackpotPool : 10_000_000n;
      const total = bonus + bet * 10n;
      jackpotPool = 50_000_000n; // reset seeded entertainment pool
      return { won: true, multiplier: 100, win: total, outcomeLabel: '💥 فزت بوعاء الجاكبوت الكامل!', outcomeSymbol: '🏆', outcomeId: 'mega' };
    }
    if (roll < 320) return { won: true, multiplier: 15, win: bet * 15n, outcomeLabel: 'جاكبوت فرعي ذهبي ×15', outcomeSymbol: '💰', outcomeId: 'mini' };
    if (roll < 1600) return { won: true, multiplier: 3, win: bet * 3n, outcomeLabel: 'جائزة سريعة ×3', outcomeSymbol: '🪙', outcomeId: 'quick' };
    if (roll < 3600) return { won: true, multiplier: 2, win: bet * 2n, outcomeLabel: 'مضاعفة ×2', outcomeSymbol: '✨', outcomeId: 'double' };
    return { won: false, multiplier: 0, win: 0n, outcomeLabel: 'أضيفت مساهمة لوعاء الجاكبوت', outcomeSymbol: '🎯', outcomeId: 'miss' };
  }
  if (gameId === 'group-lucky') {
    const teams = [
      { id: 'gold', label: 'فريق الذهب', symbol: '🟡', mult: 3 },
      { id: 'purple', label: 'فريق البنفسجي', symbol: '🟣', mult: 3 },
      { id: 'emerald', label: 'فريق الزمرد', symbol: '🟢', mult: 4 },
      { id: 'ruby', label: 'فريق الياقوت', symbol: '🔴', mult: 12 },
    ];
    const r = roll;
    const winnerTeam = r < 3400 ? teams[0] : r < 6800 ? teams[1] : r < 9100 ? teams[2] : teams[3];
    const picked = choice || 'gold';
    if (picked === winnerTeam.id) {
      return { won: true, multiplier: winnerTeam.mult, win: bet * BigInt(winnerTeam.mult), outcomeLabel: `فاز ${winnerTeam.label}`, outcomeSymbol: winnerTeam.symbol, outcomeId: winnerTeam.id };
    }
    return { won: false, multiplier: 0, win: 0n, outcomeLabel: `الفائز كان ${winnerTeam.label}`, outcomeSymbol: winnerTeam.symbol, outcomeId: winnerTeam.id };
  }
  // Custom admin-created games wheel outcome
  if (roll < 120) return { won: true, multiplier: 50, win: bet * 50n, outcomeLabel: 'جائزة التاج الكبرى ×50', outcomeSymbol: '👑', outcomeId: 'crown50' };
  if (roll < 550) return { won: true, multiplier: 15, win: bet * 15n, outcomeLabel: 'ماسة الحظ ×15', outcomeSymbol: '💎', outcomeId: 'gem15' };
  if (roll < 1700) return { won: true, multiplier: 5, win: bet * 5n, outcomeLabel: 'نجمة المضاعفة ×5', outcomeSymbol: '⭐', outcomeId: 'star5' };
  if (roll < 4000) return { won: true, multiplier: 2, win: bet * 2n, outcomeLabel: 'فوز سريع ×2', outcomeSymbol: '🎯', outcomeId: 'win2' };
  return { won: false, multiplier: 0, win: 0n, outcomeLabel: 'حظ أوفر في الدورة القادمة', outcomeSymbol: '🔥', outcomeId: 'miss' };
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    onlineSockets: wss.clients.size,
    roomCount: rooms.size,
    totalSupply: TOTAL_SUPPLY.toString(),
    centralReserve: centralReserve.toString(),
  });
});

app.get('/api/rooms', (_req, res) => {
  res.json({
    rooms: Array.from(rooms.values()).map(serializeRoomSummary),
    onlineSockets: wss.clients.size,
  });
});

app.get('/api/config/vip', (_req, res) => {
  res.json({
    tiers: vipTiers,
    overridesCount: userVipOverrides.size,
  });
});

app.get('/api/app-version', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.json({ version: getAppBuildVersion() });
});

function findSignedApkPath(): string | null {
  const candidates = [
    path.resolve(__dirname, 'public', 'tafran-chat.apk'),
    path.join(GREEDY_STATE_DIR, 'tafran-chat.apk'),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p) && fs.statSync(p).size > 10_000) return p;
    } catch {
      // ignore
    }
  }
  return null;
}

app.get('/api/app/apk-status', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const apkPath = findSignedApkPath();
  if (!apkPath) {
    res.json({ available: false, pwaSupported: true });
    return;
  }
  const stat = fs.statSync(apkPath);
  res.json({
    available: true,
    pwaSupported: true,
    sizeBytes: stat.size,
    downloadUrl: '/api/app/download-apk',
    updatedAt: stat.mtime.toISOString(),
  });
});

app.get('/api/app/download-apk', (_req, res) => {
  const apkPath = findSignedApkPath();
  if (!apkPath) {
    res.status(404).json({
      error: 'ملف APK الموقّع غير مرفوع على الخادم حالياً. يمكنك تثبيت تطبيق طفران شات مباشرة من المتصفح (PWA) بضغطة واحدة مع تحديثات تلقائية.',
      pwaSupported: true,
    });
    return;
  }
  const stat = fs.statSync(apkPath);
  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  res.setHeader('Content-Disposition', 'attachment; filename="TafranChat.apk"');
  res.setHeader('Content-Length', String(stat.size));
  res.setHeader('Cache-Control', 'no-cache');
  fs.createReadStream(apkPath).pipe(res);
});

// Serve uploaded videos & images with full HTTP Range support (required by iOS Safari & Android Chrome!)
app.get('/api/uploads/:filename', (req, res) => {
  const safeName = path.basename(String(req.params.filename || ''));
  if (!safeName || safeName.includes('..') || !/^[a-zA-Z0-9_.-]+$/.test(safeName)) {
    res.status(400).json({ error: 'Invalid filename' });
    return;
  }
  const fullPath = path.join(UPLOADS_DIR, safeName);
  if (!fs.existsSync(fullPath)) {
    res.status(404).json({ error: 'File not found' });
    return;
  }
  const stat = fs.statSync(fullPath);
  const ext = path.extname(safeName).toLowerCase();
  const contentType = EXT_TO_MIME[ext] || 'application/octet-stream';
  const total = stat.size;
  const range = req.headers.range;
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.setHeader('Content-Type', contentType);
  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = Math.max(0, parseInt(parts[0], 10) || 0);
    const end = parts[1] ? Math.min(total - 1, parseInt(parts[1], 10)) : total - 1;
    if (start >= total || end < start) {
      res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
      return;
    }
    const chunkSize = end - start + 1;
    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
    res.setHeader('Content-Length', String(chunkSize));
    fs.createReadStream(fullPath, { start, end }).pipe(res);
    return;
  }
  res.setHeader('Content-Length', String(total));
  fs.createReadStream(fullPath).pipe(res);
});

// Direct image / animated GIF / WebP upload endpoint (videos removed to keep app under 250 MB)
app.post(
  '/api/admin/upload-media',
  requireAuth,
  express.raw({ type: '*/*', limit: '8mb' }),
  (req: AuthedRequest, res) => {
    const user = req.user!;
    if (!user.isAdmin) {
      res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' });
      return;
    }
    const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (buf.length === 0) {
      res.status(400).json({ error: 'لم يتم استلام أي ملف.' });
      return;
    }
    const rawMime = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
    const rawExt = path.extname(String(req.headers['x-file-name'] || '')).toLowerCase();
    const isVideo = rawMime === 'video/mp4' || rawMime === 'video/webm' || rawExt === '.mp4' || rawExt === '.webm';
    if ((rawMime.startsWith('video/') || ['.mov', '.avi', '.mkv'].includes(rawExt)) && !isVideo) {
      res.status(400).json({ error: 'صيغة الفيديو غير مدعومة. المسموح: MP4 أو WebM فقط (حتى 8 ميجا ومُدة ≤ 10 ثوانٍ).' });
      return;
    }
    if (isVideo && buf.length > 8 * 1024 * 1024) {
      res.status(400).json({ error: 'حجم فيديو الـ VIP يجب ألا يتجاوز 8 ميجابايت.' });
      return;
    }
    const ext =
      MIME_TO_EXT[rawMime] ||
      (EXT_TO_MIME[rawExt] ? rawExt : '') ||
      (rawMime.startsWith('image/') ? '.jpg' : '');
    if (!ext) {
      res.status(400).json({ error: 'الصيغة غير مدعومة. المسموح: PNG, JPG, GIF, WebP, MP4, WebM.' });
      return;
    }
    if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    const filePrefix = isVideo ? 'vipvid' : 'img';
    const fileName = `${filePrefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${ext}`;
    const fullPath = path.join(UPLOADS_DIR, fileName);
    fs.writeFileSync(fullPath, buf);
    res.json({ ok: true, url: `/api/uploads/${fileName}`, sizeBytes: buf.length, isVideo });
  },
);

// --- Persistent Admin-Only Banners (NO default/hardcoded banners) ---
interface DynamicBannerItem {
  id: string;
  imageUrl: string;
  title?: string;
  subtitle?: string;
  linkTab?: string;
  linkSubView?: string;
  createdAt: string;
}

const BANNERS_STATE_FILE = path.join(GREEDY_STATE_DIR, 'banners_state.json');
let dynamicBanners: DynamicBannerItem[] = [];

function loadDynamicBanners() {
  try {
    if (!fs.existsSync(BANNERS_STATE_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(BANNERS_STATE_FILE, 'utf-8'));
    if (Array.isArray(raw?.banners)) {
      dynamicBanners = raw.banners
        .filter((b: unknown): b is DynamicBannerItem => Boolean(b && typeof b === 'object' && typeof (b as DynamicBannerItem).id === 'string' && typeof (b as DynamicBannerItem).imageUrl === 'string' && (b as DynamicBannerItem).imageUrl.trim()))
        .slice(0, 30);
    }
  } catch {
    dynamicBanners = [];
  }
}

function saveDynamicBanners() {
  try {
    if (!fs.existsSync(GREEDY_STATE_DIR)) fs.mkdirSync(GREEDY_STATE_DIR, { recursive: true });
    fs.writeFileSync(BANNERS_STATE_FILE, JSON.stringify({ banners: dynamicBanners }), 'utf-8');
  } catch {
    // ignore read-only fs
  }
}

loadDynamicBanners();

app.get('/api/config/banners', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ banners: dynamicBanners });
});

app.post('/api/admin/banners', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) { res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' }); return; }
  let imageUrl = String(req.body?.imageUrl || '').trim();
  if (!imageUrl) { res.status(400).json({ error: 'يرجى رفع صورة البانر أولاً.' }); return; }
  const isAllowedUrl =
    /^https:\/\//i.test(imageUrl) ||
    /^\/api\/uploads\//i.test(imageUrl) ||
    /^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(imageUrl);
  if (!isAllowedUrl) {
    res.status(400).json({ error: 'رابط أو صيغة صورة البانر غير صالحة.' });
    return;
  }
  if (imageUrl.startsWith('data:')) {
    imageUrl = persistDataUrlToUpload(imageUrl, 'banner');
    if (!imageUrl) { res.status(400).json({ error: 'فشل حفظ صورة البانر.' }); return; }
  }
  const existingId = typeof req.body?.id === 'string' ? req.body.id.trim() : '';
  const item: DynamicBannerItem = {
    id: existingId || `bn_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    imageUrl,
    title: String(req.body?.title || '').trim().slice(0, 80) || undefined,
    subtitle: String(req.body?.subtitle || '').trim().slice(0, 140) || undefined,
    linkTab: typeof req.body?.linkTab === 'string' ? req.body.linkTab.trim().slice(0, 32) || undefined : undefined,
    linkSubView: typeof req.body?.linkSubView === 'string' ? req.body.linkSubView.trim().slice(0, 40) || undefined : undefined,
    createdAt: new Date().toISOString(),
  };
  const idx = dynamicBanners.findIndex((b) => b.id === item.id);
  if (idx >= 0) {
    dynamicBanners[idx] = { ...dynamicBanners[idx], ...item };
  } else {
    dynamicBanners.push(item);
  }
  saveDynamicBanners();
  recordAdminAudit(user.email, idx >= 0 ? 'تعديل بانر' : 'إضافة بانر', item.title || item.id, item.imageUrl);
  broadcastGlobal({ type: 'banners:updated', banners: dynamicBanners });
  res.json({ ok: true, banner: item, banners: dynamicBanners });
});

app.put('/api/admin/banners/reorder', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) { res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' }); return; }
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map((x: unknown) => String(x)) : [];
  if (ids.length === 0) { res.status(400).json({ error: 'قائمة الترتيب فارغة.' }); return; }
  const byId = new Map(dynamicBanners.map((b) => [b.id, b]));
  const ordered: DynamicBannerItem[] = [];
  for (const id of ids) {
    const found = byId.get(id);
    if (found) {
      ordered.push(found);
      byId.delete(id);
    }
  }
  for (const rest of byId.values()) ordered.push(rest);
  dynamicBanners = ordered;
  saveDynamicBanners();
  broadcastGlobal({ type: 'banners:updated', banners: dynamicBanners });
  res.json({ ok: true, banners: dynamicBanners });
});

app.delete('/api/admin/banners/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) { res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' }); return; }
  const id = String(req.params.id || '');
  dynamicBanners = dynamicBanners.filter((b) => b.id !== id);
  saveDynamicBanners();
  recordAdminAudit(user.email, 'حذف بانر', id, '');
  broadcastGlobal({ type: 'banners:updated', banners: dynamicBanners });
  res.json({ ok: true, banners: dynamicBanners });
});

app.get('/api/config/gifts', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ gifts: getEffectiveGiftsList() });
});

app.get('/api/config/games', (_req, res) => {
  res.json({ games: gameConfigs, jackpotPool: jackpotPool.toString() });
});

app.get('/api/config/settings', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ settings: appSettings, dailyRewardAmount: Number(dailyRewardAmount), transferLimit: Number(transferLimit) });
});

app.get('/api/games/mini/state', (_req, res) => {
  res.json(serializeMiniGamesState());
});

app.post('/api/games/mini/play', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (bannedUsers.has(user.uid)) {
    res.status(403).json({ error: 'تم حظر هذا الحساب مؤقتاً من قبل الإدارة.' });
    return;
  }
  const gameId = String(req.body?.gameId || '').trim();
  const cfg = gameConfigs.find((g) => g.id === gameId && g.id !== 'greedy-cat');
  if (!cfg) {
    res.status(404).json({ error: 'اللعبة غير موجودة.' });
    return;
  }
  if (!cfg.enabled) {
    res.status(403).json({ error: 'هذه اللعبة مغلقة مؤقتاً من الإدارة.' });
    return;
  }
  const rawBet = normalizeDigits(String(req.body?.bet ?? '')).replace(/[,\s_]/g, '').trim();
  if (!/^[0-9]+$/.test(rawBet)) {
    res.status(400).json({ error: 'أدخل قيمة لعب صحيحة بالكونز.' });
    return;
  }
  const bet = BigInt(rawBet);
  const minBet = parseBigIntSafe(cfg.minBet, 1000n);
  const maxBet = parseBigIntSafe(cfg.maxBet, 500_000_000n);
  if (bet < minBet || bet > maxBet) {
    res.status(400).json({ error: `قيمة اللعب يجب أن تكون بين ${minBet.toLocaleString('en-US')} و ${maxBet.toLocaleString('en-US')} كونز.` });
    return;
  }
  const playerName = String(req.body?.playerName || user.displayName || 'لاعب طفران').trim().slice(0, 60) || user.displayName;
  const avatarUrl = typeof req.body?.avatarUrl === 'string' ? req.body.avatarUrl.slice(0, 500) : '';
  const choice = typeof req.body?.choice === 'string' ? req.body.choice.slice(0, 32) : undefined;

  const wallet = ensureWallet(user.uid, playerName);
  if (wallet.balance < bet) {
    res.status(400).json({ error: 'رصيد الكونز غير كافٍ للعب بهذه القيمة.' });
    return;
  }

  wallet.balance -= bet;
  wallet.totalSent += bet;
  // Add 10% of every play into the progressive entertainment Jackpot pool
  const poolAdd = bet / 10n;
  jackpotPool += poolAdd > 0n ? poolAdd : 1n;

  const outcome = resolveMiniGameOutcome(gameId, bet, choice);
  if (outcome.won && outcome.win > 0n) {
    wallet.balance += outcome.win;
    wallet.totalReceived += outcome.win;
    recordTx({
      type: 'game_reward',
      fromUid: `GAME_${gameId.toUpperCase()}`,
      fromName: cfg.nameAr,
      toUid: user.uid,
      toName: wallet.displayName,
      amount: outcome.win.toString(),
      note: `فوز في ${cfg.nameAr}: ${outcome.outcomeLabel}`,
    });
  }

  // Update persistent player stats (global & per-game)
  let globalStat = miniGamePlayers.get(user.uid);
  if (!globalStat) {
    globalStat = { uid: user.uid, displayName: playerName, avatarUrl, wins: 0, rounds: 0, totalWon: 0n, totalBet: 0n, bestWin: 0n, lastPlayedAt: new Date().toISOString() };
    miniGamePlayers.set(user.uid, globalStat);
  }
  globalStat.displayName = playerName;
  if (avatarUrl) globalStat.avatarUrl = avatarUrl;
  globalStat.rounds += 1;
  globalStat.totalBet += bet;
  if (outcome.won) {
    globalStat.wins += 1;
    globalStat.totalWon += outcome.win;
    if (outcome.win > globalStat.bestWin) globalStat.bestWin = outcome.win;
  }
  globalStat.lastPlayedAt = new Date().toISOString();

  let gameMap = miniGamePerGamePlayers.get(gameId);
  if (!gameMap) {
    gameMap = new Map();
    miniGamePerGamePlayers.set(gameId, gameMap);
  }
  let gStat = gameMap.get(user.uid);
  if (!gStat) {
    gStat = { uid: user.uid, displayName: playerName, avatarUrl, wins: 0, rounds: 0, totalWon: 0n, totalBet: 0n, bestWin: 0n, lastPlayedAt: new Date().toISOString() };
    gameMap.set(user.uid, gStat);
  }
  gStat.displayName = playerName;
  if (avatarUrl) gStat.avatarUrl = avatarUrl;
  gStat.rounds += 1;
  gStat.totalBet += bet;
  if (outcome.won) {
    gStat.wins += 1;
    gStat.totalWon += outcome.win;
    if (outcome.win > gStat.bestWin) gStat.bestWin = outcome.win;
  }
  gStat.lastPlayedAt = new Date().toISOString();

  const sortedForRank = Array.from(gameMap.values()).sort((a, b) => (b.totalWon > a.totalWon ? 1 : b.totalWon < a.totalWon ? -1 : 0));
  const rank = Math.max(1, sortedForRank.findIndex((p) => p.uid === user.uid) + 1);

  const histItem: MiniGameHistoryItem = {
    id: `mg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    gameId,
    uid: user.uid,
    displayName: playerName,
    avatarUrl,
    bet: bet.toString(),
    win: outcome.win.toString(),
    multiplier: outcome.multiplier,
    outcomeLabel: outcome.won ? outcome.outcomeLabel : 'حظ أوفر، حاول من جديد',
    outcomeSymbol: outcome.outcomeSymbol,
    won: outcome.won,
    rank,
    createdAt: new Date().toISOString(),
  };
  if (!miniGameHistory[gameId]) miniGameHistory[gameId] = [];
  miniGameHistory[gameId].unshift(histItem);
  if (miniGameHistory[gameId].length > 30) miniGameHistory[gameId].length = 30;

  scheduleEconomySave();
  awardXp(wallet, 10);
  scheduleMiniGamesSave();
  pushWalletToUser(wallet, wallet.tafranId);
  broadcastGlobal({ type: 'mini-game:update', gameId, jackpotPool: jackpotPool.toString(), latest: histItem });

  res.json({
    ok: true,
    result: {
      ...histItem,
      outcomeId: outcome.outcomeId,
      rawLabel: outcome.outcomeLabel,
      reels: (outcome as { reels?: string[] }).reels,
    },
    wallet: serializeWallet(wallet),
    state: serializeMiniGamesState(),
  });
});

app.get('/api/leaderboards', (_req, res) => {
  const walletList = Array.from(wallets.values());
  const richest = [...walletList]
    .sort((a, b) => (b.balance > a.balance ? 1 : b.balance < a.balance ? -1 : 0))
    .slice(0, 20)
    .map((w, idx) => ({
      rank: idx + 1,
      uid: w.uid,
      tafranId: w.tafranId,
      displayName: w.displayName,
      avatarUrl: greedyPlayers.get(w.uid)?.avatarUrl || miniGamePlayers.get(w.uid)?.avatarUrl || '',
      vipLevel: userVipOverrides.get(w.uid)?.vipLevel || 0,
      value: w.balance.toString(),
    }));

  const giftSenders = [...walletList]
    .sort((a, b) => (b.totalSent > a.totalSent ? 1 : b.totalSent < a.totalSent ? -1 : 0))
    .slice(0, 20)
    .map((w, idx) => ({
      rank: idx + 1,
      uid: w.uid,
      tafranId: w.tafranId,
      displayName: w.displayName,
      avatarUrl: greedyPlayers.get(w.uid)?.avatarUrl || miniGamePlayers.get(w.uid)?.avatarUrl || '',
      vipLevel: userVipOverrides.get(w.uid)?.vipLevel || 0,
      value: w.totalSent.toString(),
    }));

  const giftReceivers = [...walletList]
    .sort((a, b) => (b.totalReceived > a.totalReceived ? 1 : b.totalReceived < a.totalReceived ? -1 : 0))
    .slice(0, 20)
    .map((w, idx) => ({
      rank: idx + 1,
      uid: w.uid,
      tafranId: w.tafranId,
      displayName: w.displayName,
      avatarUrl: greedyPlayers.get(w.uid)?.avatarUrl || miniGamePlayers.get(w.uid)?.avatarUrl || '',
      vipLevel: userVipOverrides.get(w.uid)?.vipLevel || 0,
      value: w.totalReceived.toString(),
    }));

  const combinedWinners = new Map<string, { uid: string; displayName: string; avatarUrl: string; totalWon: bigint; wins: number }>();
  for (const p of greedyPlayers.values()) {
    combinedWinners.set(p.uid, { uid: p.uid, displayName: p.displayName, avatarUrl: p.avatarUrl, totalWon: p.totalReward, wins: p.totalWins });
  }
  for (const p of miniGamePlayers.values()) {
    const cur = combinedWinners.get(p.uid);
    if (cur) {
      cur.totalWon += p.totalWon;
      cur.wins += p.wins;
      if (p.displayName) cur.displayName = p.displayName;
      if (p.avatarUrl) cur.avatarUrl = p.avatarUrl;
    } else {
      combinedWinners.set(p.uid, { uid: p.uid, displayName: p.displayName, avatarUrl: p.avatarUrl, totalWon: p.totalWon, wins: p.wins });
    }
  }
  const gameWinners = Array.from(combinedWinners.values())
    .sort((a, b) => (b.totalWon > a.totalWon ? 1 : b.totalWon < a.totalWon ? -1 : 0))
    .slice(0, 20)
    .map((p, idx) => ({
      rank: idx + 1,
      uid: p.uid,
      tafranId: wallets.get(p.uid)?.tafranId || deriveTafranId(p.uid),
      displayName: p.displayName,
      avatarUrl: p.avatarUrl,
      vipLevel: userVipOverrides.get(p.uid)?.vipLevel || 0,
      value: p.totalWon.toString(),
      wins: p.wins,
    }));

  res.json({ richest, giftSenders, giftReceivers, gameWinners });
});

app.get('/api/economy/overview', async (req: AuthedRequest, res) => {
  let isAdminCaller = false;
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (match) {
    const verified = await verifyFirebaseIdToken(match[1]);
    isAdminCaller = Boolean(verified?.isAdmin);
  }
  res.json({
    totalSupply: TOTAL_SUPPLY.toString(),
    centralReserve: centralReserve.toString(),
    circulating: circulating.toString(),
    treasuryFromGifts: treasuryFromGifts.toString(),
    dailyRewardAmount: Number(dailyRewardAmount),
    transferLimit: Number(transferLimit),
    minRechargeAmount: Number(parseBigIntSafe(appSettings.minRechargeAmount, MIN_RECHARGE_AMOUNT)),
    transactionCount: transactions.length,
    // Never leak user UIDs, names, or admin notes to unauthenticated callers
    recentTransactions: isAdminCaller ? transactions.slice(0, 40) : [],
  });
});

app.post('/api/economy/wallet/init', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const providedTafranId = typeof req.body?.tafranId === 'string' ? normalizeDigits(req.body.tafranId.trim()) : undefined;
  const wallet = ensureWallet(user.uid, user.displayName, providedTafranId, { isOwner: user.isAdmin });
  const claimedPending = claimPendingIdWallet(wallet, [wallet.tafranId, providedTafranId || '']);
  if (claimedPending > 0n) {
    saveEconomyPersistence();
  }
  const override = userVipOverrides.get(user.uid) || null;
  res.json({
    wallet: serializeWallet(wallet),
    vipOverride: override,
    claimedPending: claimedPending.toString(),
  });
});

app.get('/api/economy/wallet', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const wallet = ensureWallet(user.uid, user.displayName, undefined, { isOwner: user.isAdmin });
  const claimedPending = claimPendingIdWallet(wallet, [wallet.tafranId]);
  if (claimedPending > 0n) {
    saveEconomyPersistence();
  }
  res.json({
    wallet: serializeWallet(wallet),
    vipOverride: userVipOverrides.get(user.uid) || null,
    claimedPending: claimedPending.toString(),
  });
});

// --- Central Cloud Hydration & Cross-Device Event Sync (uses caller's Bearer token — no Admin SDK needed) ---
app.post('/api/economy/cloud-hydrate', requireAuth, async (req: AuthedRequest, res) => {
  const user = req.user!;
  const idToken = req.idToken || '';
  const providedTafranId = typeof req.body?.tafranId === 'string' ? normalizeDigits(req.body.tafranId.trim()) : undefined;
  const wallet = ensureWallet(user.uid, user.displayName, providedTafranId, { isOwner: user.isAdmin });
  const cloud = await fetchFirestoreDocWithToken('userWallets', user.uid, idToken);

  if (!cloud) {
    res.json({
      ok: true,
      hydrated: false,
      shouldPushToCloud: true,
      wallet: serializeWallet(wallet),
      vipOverride: userVipOverrides.get(user.uid) || null,
    });
    return;
  }

  const NON_ADMIN_MAX_CLOUD_BALANCE = 99_999_999_999_999n; // Strictly below owner's 19-digit reserve
  const cloudBalRaw = parseBigIntSafe(cloud.balance, 0n);
  const cloudEarnRaw = parseBigIntSafe(cloud.earningsBalance, 0n);
  const cloudSentRaw = parseBigIntSafe(cloud.totalSent, 0n);
  const cloudRecvRaw = parseBigIntSafe(cloud.totalReceived, 0n);

  const cloudBal = !user.isAdmin && cloudBalRaw > NON_ADMIN_MAX_CLOUD_BALANCE ? wallet.balance : cloudBalRaw;
  const cloudEarn = !user.isAdmin && cloudEarnRaw > NON_ADMIN_MAX_CLOUD_BALANCE ? wallet.earningsBalance : cloudEarnRaw;
  const cloudSent = !user.isAdmin && cloudSentRaw > NON_ADMIN_MAX_CLOUD_BALANCE ? wallet.totalSent : cloudSentRaw;
  const cloudRecv = !user.isAdmin && cloudRecvRaw > NON_ADMIN_MAX_CLOUD_BALANCE ? wallet.totalReceived : cloudRecvRaw;

  const cloudTid = typeof cloud.tafranId === 'string' ? normalizeDigits(cloud.tafranId.trim()) : '';
  const cloudName = typeof cloud.displayName === 'string' ? cloud.displayName.trim().slice(0, 60) : '';
  const cloudLastClaim = typeof cloud.lastDailyClaim === 'string' && cloud.lastDailyClaim ? cloud.lastDailyClaim : null;

  // A wallet is considered fresh (e.g. immediately after a server container restart) when it has no local history yet.
  const isLocalFresh = wallet.totalSent === 0n && wallet.totalReceived === 0n && wallet.earningsBalance === 0n;
  const hasCloudMoreProgress =
    cloudRecv > wallet.totalReceived ||
    cloudSent > wallet.totalSent ||
    cloudEarn > wallet.earningsBalance ||
    (!user.isAdmin && isLocalFresh && cloudBal !== wallet.balance && cloudBal > 0n);
  const shouldAdoptCloud = !user.isAdmin
    ? (isLocalFresh || hasCloudMoreProgress || Boolean(req.body?.preferCloud))
    : (hasCloudMoreProgress && cloudBal >= wallet.balance);

  const cloudLevel = typeof cloud.level === 'number' && Number.isFinite(cloud.level) ? Math.max(1, Math.min(200, Math.floor(cloud.level))) : 0;
  const cloudXp = typeof cloud.xp === 'number' && Number.isFinite(cloud.xp) ? Math.max(0, Math.floor(cloud.xp)) : 0;

  let mutated = false;
  if (shouldAdoptCloud) {
    const oldBal = wallet.balance;
    wallet.balance = user.isAdmin && cloudBal < wallet.balance ? wallet.balance : cloudBal;
    // Lifetime support points: NEVER drop or expire! Always keep the higher authoritative value unless explicitly redeemed.
    wallet.earningsBalance = cloudEarn > wallet.earningsBalance || isLocalFresh ? cloudEarn : wallet.earningsBalance;
    wallet.totalSent = cloudSent > wallet.totalSent || isLocalFresh ? cloudSent : wallet.totalSent;
    wallet.totalReceived = cloudRecv > wallet.totalReceived || isLocalFresh ? cloudRecv : wallet.totalReceived;
    if (cloudLevel > (wallet.level || 1)) {
      wallet.level = cloudLevel;
    }
    if (cloudXp > (wallet.xp || 0)) {
      wallet.xp = cloudXp;
    }
    if (cloudLastClaim && (!wallet.lastDailyClaim || cloudLastClaim > wallet.lastDailyClaim)) {
      wallet.lastDailyClaim = cloudLastClaim;
    }
    if (cloudName && !isGenericName(cloudName)) {
      wallet.displayName = cloudName;
    }
    if (cloudTid && isValidTafranId(cloudTid) && (user.isAdmin || cloudTid !== OWNER_CONTROL_ID)) {
      const ownerOfTid = tafranIdToUid.get(cloudTid);
      if (!ownerOfTid || ownerOfTid === user.uid) {
        if (wallet.tafranId !== cloudTid) {
          if (tafranIdToUid.get(wallet.tafranId) === user.uid) tafranIdToUid.delete(wallet.tafranId);
          wallet.tafranId = cloudTid;
          tafranIdToUid.set(cloudTid, user.uid);
        }
      }
    }
    if (wallet.balance > oldBal) {
      circulating += wallet.balance - oldBal;
    }
    mutated = true;
  } else {
    if (cloudEarn > wallet.earningsBalance) {
      wallet.earningsBalance = cloudEarn;
      mutated = true;
    }
    if (cloudLevel > (wallet.level || 1)) {
      wallet.level = cloudLevel;
      mutated = true;
    }
    if (cloudXp > (wallet.xp || 0)) {
      wallet.xp = cloudXp;
      mutated = true;
    }
  }

  // SECURITY: NEVER allow non-admin users to self-grant VIP from their own writable userWallets document!
  // Only verified admin accounts restore VIP from userWallets; non-admins receive VIP solely via
  // server-side /api/vip/purchase, /api/admin/assign-vip, or admin-only cloudEvents(kind='vip_grant').
  if (user.isAdmin && typeof cloud.vipLevel === 'number' && cloud.vipLevel >= 0 && cloud.vipLevel <= 5) {
    const curOv = userVipOverrides.get(user.uid);
    if (!curOv || cloud.vipLevel > curOv.vipLevel) {
      const lvl = Math.floor(cloud.vipLevel);
      const tier = vipTiers.find((t) => t.level === lvl);
      userVipOverrides.set(user.uid, {
        vipLevel: lvl,
        frameId: typeof cloud.frameId === 'string' && cloud.frameId ? cloud.frameId : tier?.frameId || 'none',
        entranceId: typeof cloud.entranceId === 'string' && cloud.entranceId ? cloud.entranceId : tier?.entranceId || 'none',
        expiresAt: typeof cloud.vipExpiresAt === 'string' && cloud.vipExpiresAt ? cloud.vipExpiresAt : undefined,
      });
      if (typeof cloud.avatarUrl === 'string' && cloud.avatarUrl) {
        userAvatarOverrides.set(user.uid, cloud.avatarUrl);
      }
      savePlatformConfig();
    }
  }

  if (mutated) saveEconomyPersistence();
  // NEVER instruct client to overwrite a richer Firestore wallet with an uninitialized default balance!
  const shouldPushToCloud =
    (wallet.balance > cloudBal && (!isLocalFresh || cloudBal === 0n)) ||
    wallet.earningsBalance > cloudEarn ||
    wallet.totalSent > cloudSent ||
    wallet.totalReceived > cloudRecv;

  res.json({
    ok: true,
    hydrated: mutated,
    shouldPushToCloud,
    wallet: serializeWallet(wallet),
    vipOverride: userVipOverrides.get(user.uid) || null,
  });
});

app.post('/api/economy/apply-cloud-events', requireAuth, async (req: AuthedRequest, res) => {
  const user = req.user!;
  const idToken = req.idToken || '';
  const rawIds = Array.isArray(req.body?.eventIds) ? req.body.eventIds.slice(0, 25) : [];
  if (rawIds.length === 0) {
    res.json({ ok: true, appliedIds: [], wallet: serializeWallet(ensureWallet(user.uid, user.displayName, undefined, { isOwner: user.isAdmin })) });
    return;
  }

  const wallet = ensureWallet(user.uid, user.displayName, undefined, { isOwner: user.isAdmin });
  const knownAdminUid = tafranIdToUid.get(OWNER_CONTROL_ID) || '';
  const appliedIds: string[] = [];
  let vipChanged = false;
  let totalSupportAdded = 0n;
  let totalCoinsAdded = 0n;

  for (const rawId of rawIds) {
    const eventId = String(rawId || '').trim();
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(eventId)) continue;
    const idemKey = `ev:${eventId}`;
    if (usedIdempotencyKeys.has(idemKey)) {
      appliedIds.push(eventId);
      continue;
    }
    const ev = await fetchFirestoreDocWithToken('cloudEvents', eventId, idToken);
    if (!ev || String(ev.toUid || '') !== user.uid) continue;
    if (ev.claimed === true) {
      usedIdempotencyKeys.add(idemKey);
      appliedIds.push(eventId);
      continue;
    }

    const fromUid = String(ev.fromUid || '');
    // Reject self-directed events to prevent self-minting loops
    if (!fromUid || fromUid === user.uid) continue;

    const kind = String(ev.kind || '');
    const amt = parseBigIntSafe(ev.amount, 0n);
    const fromName = String(ev.fromName || 'عضو طفران').slice(0, 60);
    const note = String(ev.note || '').slice(0, 160);
    const isFromKnownAdmin = Boolean(knownAdminUid && fromUid === knownAdminUid);

    if (kind === 'gift_support' && amt > 0n) {
      if (!isFromKnownAdmin && amt > MAX_TRANSFER_LIMIT) continue;
      wallet.earningsBalance += amt;
      wallet.totalReceived += amt;
      totalSupportAdded += amt;
      recordTx({
        type: 'gift',
        fromUid,
        fromName,
        toUid: user.uid,
        toName: wallet.displayName,
        amount: amt.toString(),
        note: note || `دعم هدية مستلم من ${fromName}`,
      });
    } else if (kind === 'coin_transfer' && amt > 0n) {
      if (!isFromKnownAdmin && amt > MAX_TRANSFER_LIMIT) continue;
      wallet.balance += amt;
      wallet.totalReceived += amt;
      totalCoinsAdded += amt;
      recordTx({
        type: 'transfer',
        fromUid,
        fromName,
        toUid: user.uid,
        toName: wallet.displayName,
        amount: amt.toString(),
        note: note || `تحويل مستلم من ${fromName}`,
      });
    } else if (kind === 'admin_recharge' && amt > 0n) {
      // Firestore rules already restrict admin_recharge creation strictly to isAdmin();
      // also verify against knownAdminUid whenever initialized on this server instance.
      if (knownAdminUid && fromUid !== knownAdminUid) continue;
      wallet.balance += amt;
      wallet.totalReceived += amt;
      totalCoinsAdded += amt;
      recordTx({
        type: 'admin_recharge',
        fromUid,
        fromName,
        toUid: user.uid,
        toName: wallet.displayName,
        amount: amt.toString(),
        note: note || `شحن إداري`,
      });
    } else if (kind === 'vip_grant') {
      // Firestore rules already restrict vip_grant creation strictly to isAdmin();
      // also verify against knownAdminUid whenever initialized on this server instance.
      if (knownAdminUid && fromUid !== knownAdminUid) continue;
      const lvl = Math.min(5, Math.max(0, Math.floor(Number(ev.vipLevel) || 0)));
      const tier = vipTiers.find((t) => t.level === lvl);
      userVipOverrides.set(user.uid, {
        vipLevel: lvl,
        frameId: typeof ev.frameId === 'string' && ev.frameId ? ev.frameId : tier?.frameId || 'none',
        entranceId: typeof ev.entranceId === 'string' && ev.entranceId ? ev.entranceId : tier?.entranceId || 'none',
        expiresAt: lvl > 0 ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString() : undefined,
      });
      if (typeof ev.avatarUrl === 'string' && ev.avatarUrl) {
        userAvatarOverrides.set(user.uid, ev.avatarUrl);
      }
      vipChanged = true;
      if (amt > 0n) {
        wallet.balance += amt;
        wallet.totalReceived += amt;
        totalCoinsAdded += amt;
      }
    } else {
      continue;
    }

    usedIdempotencyKeys.add(idemKey);
    appliedIds.push(eventId);
  }

  if (appliedIds.length > 0) saveEconomyPersistence();
  if (vipChanged) savePlatformConfig();

  res.json({
    ok: true,
    appliedIds,
    totalSupportAdded: totalSupportAdded.toString(),
    totalCoinsAdded: totalCoinsAdded.toString(),
    wallet: serializeWallet(wallet),
    vipOverride: userVipOverrides.get(user.uid) || null,
  });
});

app.post('/api/rooms/cloud-hydrate', requireAuth, (req: AuthedRequest, res) => {
  const list = Array.isArray(req.body?.rooms) ? req.body.rooms.slice(0, 60) : [];
  const knownAdminUid = tafranIdToUid.get(OWNER_CONTROL_ID) || '';
  let added = 0;
  for (const r of list) {
    if (!r || typeof r.roomId !== 'string' || typeof r.ownerUid !== 'string') continue;
    const roomId = normalizeDigits(r.roomId.trim()).slice(0, 32);
    const ownerUid = r.ownerUid.trim().slice(0, 128);
    if (!roomId || !ownerUid) continue;
    // Prevent non-owners from registering or hijacking the protected owner control roomId
    if (roomId === OWNER_CONTROL_ID && knownAdminUid && ownerUid !== knownAdminUid) continue;
    if (rooms.has(roomId) || findRoomByOwner(ownerUid)) continue;
    const seatCount = Math.min(16, Math.max(8, Math.floor(Number(r.seatCount) || 8)));
    const cat = ['popular', 'new', 'featured', 'golden', 'agency', 'games'].includes(String(r.category))
      ? (String(r.category) as ServerRoom['category'])
      : 'new';
    const theme = ['royal', 'palace', 'desert', 'obsidian', 'emerald', 'crimson', 'sapphire', 'gold', 'midnight'].includes(String(r.theme))
      ? (String(r.theme) as ServerRoom['theme'])
      : 'royal';
    const trophyStr = typeof r.trophyTotal === 'string' && /^[0-9]+$/.test(r.trophyTotal) ? r.trophyTotal : '0';
    const room: ServerRoom = {
      id: roomId,
      ownerId: ownerUid,
      ownerName: String(r.ownerName || 'طفران').slice(0, 60),
      title: String(r.title || 'غرفة صوتية').slice(0, 80),
      description: String(r.description || '').slice(0, 300),
      category: cat,
      theme,
      customImageUrl: typeof r.customImageUrl === 'string' && r.customImageUrl
        ? r.customImageUrl.slice(0, 500)
        : DEFAULT_FALLBACK_ROOM_IMAGES[cat] || DEFAULT_FALLBACK_ROOM_IMAGES.new,
      seatCount,
      isPrivate: Boolean(r.isPrivate),
      passwordHash: null,
      isGolden: Boolean(r.isGolden) || cat === 'golden',
      kingName: String(r.ownerName || 'طفران').slice(0, 60),
      pinnedNotice: typeof r.pinnedNotice === 'string' ? r.pinnedNotice.slice(0, 300) : '',
      autoWelcomeMessage: typeof r.autoWelcomeMessage === 'string' ? r.autoWelcomeMessage.slice(0, 300) : '',
      coOwners: new Set(),
      moderators: new Set(),
      bannedUsers: new Set(),
      seats: createEmptySeats(seatCount),
      members: new Map(),
      micRequests: [],
      messages: [],
      trophyTotalBigInt: BigInt(trophyStr),
      rocketProgress: Math.min(100, Math.max(0, Math.floor(Number(r.rocketProgress) || 0))),
      createdAt: new Date().toISOString(),
    };
    rooms.set(roomId, room);
    added += 1;
  }
  if (added > 0) {
    saveRoomsPersistence();
    broadcastGlobal({
      type: 'rooms:summary',
      rooms: Array.from(rooms.values()).map(serializeRoomSummary),
      onlineSockets: wss.clients.size,
    });
  }
  res.json({ ok: true, added, totalRooms: rooms.size });
});

app.post('/api/config/cloud-hydrate', requireAuth, async (req: AuthedRequest, res) => {
  const idToken = req.idToken || '';
  const updated: string[] = [];

  const [settingsDoc, giftsDoc, discoverDoc, superAdminsDoc] = await Promise.all([
    fetchFirestoreDocWithToken('appConfig', 'settings', idToken),
    fetchFirestoreDocWithToken('appConfig', 'gifts', idToken),
    fetchFirestoreDocWithToken('appConfig', 'discover', idToken),
    fetchFirestoreDocWithToken('appConfig', 'superAdmins', idToken),
  ]);

  if (settingsDoc && typeof settingsDoc.payloadJson === 'string') {
    try {
      const parsed = JSON.parse(settingsDoc.payloadJson) as Record<string, unknown>;
      if (parsed && typeof parsed === 'object') {
        appSettings = { ...appSettings, ...parsed };
        updated.push('settings');
      }
    } catch {
      // ignore malformed
    }
  }
  if (giftsDoc && typeof giftsDoc.payloadJson === 'string') {
    try {
      const parsed = JSON.parse(giftsDoc.payloadJson) as {
        customGifts?: Array<CustomGiftConfig>;
        giftOverrides?: Record<string, GiftOverride>;
      };
      if (Array.isArray(parsed.customGifts)) {
        for (const cg of parsed.customGifts) {
          if (cg && typeof cg === 'object' && typeof cg.id === 'string' && cg.id) {
            customGifts.set(cg.id, cg);
          }
        }
        updated.push('gifts');
      }
      if (parsed.giftOverrides && typeof parsed.giftOverrides === 'object') {
        for (const [gid, ov] of Object.entries(parsed.giftOverrides)) {
          if (ov && typeof ov === 'object') {
            giftOverrides.set(gid, ov);
          }
        }
      }
    } catch {
      // ignore malformed
    }
  }
  if (discoverDoc && typeof discoverDoc.payloadJson === 'string') {
    try {
      const parsed = JSON.parse(discoverDoc.payloadJson);
      if (Array.isArray(parsed)) {
        discoverItems.splice(0, discoverItems.length, ...(parsed as DiscoverCardItem[]));
        updated.push('discover');
      }
    } catch {
      // ignore malformed
    }
  }
  if (superAdminsDoc && typeof superAdminsDoc.payloadJson === 'string') {
    try {
      const parsed = JSON.parse(superAdminsDoc.payloadJson);
      if (hydrateSuperAdminsFromPayload(parsed)) {
        updated.push('superAdmins');
      }
    } catch {
      // ignore malformed
    }
  }

  if (updated.length > 0) savePlatformConfig();
  res.json({
    ok: true,
    updated,
    gifts: getEffectiveGiftsList(),
    settings: appSettings,
    discoverItems,
    superAdmins: Array.from(superAdmins.values()),
  });
});

app.get('/api/admin/config-snapshot', requireAuth, (req: AuthedRequest, res) => {
  if (!req.user!.isAdmin) {
    res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' });
    return;
  }
  res.json({
    gifts: {
      customGifts: Array.from(customGifts.values()).filter((g) => !(g.videoUrl && g.videoUrl.startsWith('data:')) && !(g.imageUrl && g.imageUrl.startsWith('data:'))),
      giftOverrides: Object.fromEntries(giftOverrides.entries()),
    },
    settings: appSettings,
    discover: discoverItems.filter((d) => !(d.imageUrl && d.imageUrl.startsWith('data:'))),
    vipTiers,
    superAdmins: {
      superAdmins: Array.from(superAdmins.values()),
      phoneBannedUsers: Array.from(phoneBannedUsers),
    },
  });
});

app.post('/api/economy/daily-reward', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (bannedUsers.has(user.uid)) {
    res.status(403).json({ error: 'تم حظر هذا الحساب مؤقتاً من قبل الإدارة.' });
    return;
  }
  const wallet = ensureWallet(user.uid, user.displayName);
  const today = new Date().toISOString().slice(0, 10);
  if (wallet.lastDailyClaim === today) {
    res.status(409).json({ error: 'تم استلام مكافأة اليوم مسبقاً. عد غداً!' });
    return;
  }
  if (centralReserve < dailyRewardAmount) {
    res.status(400).json({ error: 'المخزون المركزي غير كافٍ حالياً.' });
    return;
  }
  centralReserve -= dailyRewardAmount;
  circulating += dailyRewardAmount;
  wallet.balance += dailyRewardAmount;
  wallet.totalReceived += dailyRewardAmount;
  wallet.lastDailyClaim = today;
  wallet.lastDailyClaimAt = new Date().toISOString();
  awardXp(wallet, 25);
  const tx = recordTx({
    type: 'daily_reward',
    fromUid: 'CENTRAL_VAULT',
    fromName: 'الخزينة المركزية',
    toUid: user.uid,
    toName: wallet.displayName,
    amount: dailyRewardAmount.toString(),
    note: `مكافأة تسجيل الدخول اليومي (${today})`,
  });
  saveEconomyPersistence();
  res.json({ wallet: serializeWallet(wallet), transaction: tx, claimed: Number(dailyRewardAmount) });
});

app.get('/api/economy/lookup', requireAuth, (req: AuthedRequest, res) => {
  const raw = normalizeDigits(String(req.query?.id || '').trim());
  if (!raw) {
    res.status(400).json({ error: 'أدخل رقم الآيدي للبحث.' });
    return;
  }
  const uid = resolveTargetUid(raw);
  const w = wallets.get(uid);
  if (!w) {
    res.status(404).json({ error: 'لم يتم العثور على عضو بهذا الآيدي.' });
    return;
  }
  res.json({
    found: true,
    uid: w.uid,
    tafranId: w.tafranId,
    displayName: w.displayName,
    isOnline: isUserOnline(w.uid, w.tafranId),
  });
});

// --- Social Directory, Search by ID, Friends & Live Room Tracking ---
app.get('/api/users/directory', requireAuth, (req: AuthedRequest, res) => {
  const me = req.user!;
  const qRaw = normalizeDigits(String(req.query?.q || '').trim()).toLowerCase();
  const myFriends = userFriends.get(me.uid) || new Set<string>();
  const myFollowing = userFollowing.get(me.uid) || new Set<string>();

  const list = Array.from(wallets.values())
    .filter((w) => {
      if (!w.uid || w.uid.startsWith('pending_') || w.uid === 'ROOM_HOST' || w.uid === 'CENTRAL_RESERVE' || w.uid === 'GREEDY_CAT_ENGINE') {
        return false;
      }
      if (!qRaw) return true;
      return (
        w.tafranId.toLowerCase().includes(qRaw) ||
        w.displayName.toLowerCase().includes(qRaw) ||
        w.uid.toLowerCase().includes(qRaw)
      );
    })
    .map((w) => {
      const p = getUserPresence(w.uid, w.tafranId);
      const friendsSet = userFriends.get(w.uid);
      return {
        uid: w.uid,
        tafranId: w.tafranId,
        displayName: w.displayName,
        avatarUrl: p.avatarUrl,
        vipLevel: p.vipLevel,
        level: p.level,
        isOnline: p.isOnline,
        currentRoomId: p.currentRoomId,
        currentRoomTitle: p.currentRoomTitle,
        isFriend: myFriends.has(w.uid),
        isFollowing: myFollowing.has(w.uid),
        isSelf: w.uid === me.uid,
        friendsCount: friendsSet ? friendsSet.size : 0,
        followersCount: getFollowerCount(w.uid),
      };
    });

  list.sort((a, b) => {
    if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
    if (Boolean(a.currentRoomId) !== Boolean(b.currentRoomId)) return a.currentRoomId ? -1 : 1;
    if (a.isFriend !== b.isFriend) return a.isFriend ? -1 : 1;
    if (a.tafranId === OWNER_CONTROL_ID) return -1;
    if (b.tafranId === OWNER_CONTROL_ID) return 1;
    return a.displayName.localeCompare(b.displayName, 'ar');
  });

  res.json({ users: list.slice(0, 120), total: list.length });
});

app.get('/api/users/:targetId/profile', requireAuth, (req: AuthedRequest, res) => {
  const me = req.user!;
  const rawId = normalizeDigits(String(req.params.targetId || '').trim());
  const uid = resolveTargetUid(rawId);
  const w = wallets.get(uid);
  if (!w || w.uid.startsWith('pending_')) {
    res.status(404).json({ error: 'لم يتم العثور على هذا العضو.' });
    return;
  }
  const p = getUserPresence(w.uid, w.tafranId);
  const myFriends = userFriends.get(me.uid) || new Set<string>();
  const myFollowing = userFollowing.get(me.uid) || new Set<string>();
  const targetFriends = userFriends.get(w.uid) || new Set<string>();
  const ownerUid = tafranIdToUid.get(OWNER_CONTROL_ID) || '';
  const isOwner = Boolean((ownerUid && w.uid === ownerUid) || w.tafranId === OWNER_CONTROL_ID);
  res.json({
    user: {
      uid: w.uid,
      tafranId: w.tafranId,
      displayName: w.displayName,
      avatarUrl: p.avatarUrl,
      vipLevel: p.vipLevel,
      level: p.level,
      isOnline: p.isOnline,
      currentRoomId: p.currentRoomId,
      currentRoomTitle: p.currentRoomTitle,
      isFriend: myFriends.has(w.uid),
      isFollowing: myFollowing.has(w.uid),
      isSelf: w.uid === me.uid,
      isOwner,
      isSuperAdmin: isSuperAdminActive(w.uid),
      friendsCount: targetFriends.size,
      followersCount: getFollowerCount(w.uid),
      totalReceived: w.totalReceived.toString(),
    },
  });
});

app.post('/api/friends/toggle', requireAuth, (req: AuthedRequest, res) => {
  const me = req.user!;
  const rawTarget = normalizeDigits(String(req.body?.targetId || '').trim());
  const action = String(req.body?.action || 'add').trim();
  const targetUid = resolveTargetUid(rawTarget);
  if (!targetUid || !wallets.has(targetUid)) {
    res.status(404).json({ error: 'لم يتم العثور على العضو.' });
    return;
  }
  if (targetUid === me.uid) {
    res.status(400).json({ error: 'لا يمكنك إضافة أو متابعة نفسك.' });
    return;
  }

  let myFriends = userFriends.get(me.uid);
  if (!myFriends) { myFriends = new Set(); userFriends.set(me.uid, myFriends); }
  let theirFriends = userFriends.get(targetUid);
  if (!theirFriends) { theirFriends = new Set(); userFriends.set(targetUid, theirFriends); }
  let myFollowing = userFollowing.get(me.uid);
  if (!myFollowing) { myFollowing = new Set(); userFollowing.set(me.uid, myFollowing); }

  if (action === 'add') {
    myFriends.add(targetUid);
    theirFriends.add(me.uid);
    myFollowing.add(targetUid);
  } else if (action === 'remove') {
    myFriends.delete(targetUid);
    theirFriends.delete(me.uid);
  } else if (action === 'follow') {
    myFollowing.add(targetUid);
  } else if (action === 'unfollow') {
    myFollowing.delete(targetUid);
  } else {
    res.status(400).json({ error: 'إجراء غير صالح.' });
    return;
  }
  saveSocialState();
  res.json({
    ok: true,
    targetUid,
    isFriend: myFriends.has(targetUid),
    isFollowing: myFollowing.has(targetUid),
    friendsCount: theirFriends.size,
    followersCount: getFollowerCount(targetUid),
  });
});

app.post('/api/economy/exchange', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (bannedUsers.has(user.uid)) {
    res.status(403).json({ error: 'تم حظر هذا الحساب مؤقتاً من قبل الإدارة.' });
    return;
  }
  const idempotencyKey = String(req.body?.idempotencyKey || '').trim().slice(0, 128);
  if (idempotencyKey && usedIdempotencyKeys.has(`ex:${idempotencyKey}`)) {
    res.status(409).json({ error: 'تم تنفيذ عملية الاستبدال هذه مسبقاً.' });
    return;
  }
  const wallet = ensureWallet(user.uid, user.displayName);
  const rawAmount = normalizeDigits(String(req.body?.amount ?? '').trim()).replace(/[^0-9]/g, '');
  if (!rawAmount || !/^[0-9]+$/.test(rawAmount)) {
    res.status(400).json({ error: 'أدخل مبلغ دعم صحيح للاستبدال.' });
    return;
  }
  const amount = BigInt(rawAmount);
  if (amount < 2n) {
    res.status(400).json({ error: 'الحد الأدنى للاستبدال هو 2 كونز.' });
    return;
  }
  if (amount > wallet.earningsBalance) {
    res.status(400).json({ error: 'رصيد الدعم المستلم لا يكفي للاستبدال بهذا المبلغ.' });
    return;
  }
  const payout = amount / 2n; // Exact 50% (half value) exchange rate
  const retained = amount - payout;

  wallet.earningsBalance -= amount;
  wallet.balance += payout;
  if (idempotencyKey) usedIdempotencyKeys.add(`ex:${idempotencyKey}`);
  awardXp(wallet, 15);
  treasuryFromGifts += retained;
  centralReserve += retained;
  circulating = circulating >= retained ? circulating - retained : 0n;

  const tx = recordTx({
    type: 'exchange',
    fromUid: user.uid,
    fromName: wallet.displayName,
    toUid: user.uid,
    toName: wallet.displayName,
    amount: payout.toString(),
    note: `استبدال رصيد دعم (${amount.toLocaleString('en-US')}) بنصف القيمة (50%) = ${payout.toLocaleString('en-US')} كونز`,
  });
  saveEconomyPersistence();
  pushWalletToUser(wallet, wallet.tafranId, `تم استبدال الدعم إلى ${payout.toLocaleString('en-US')} كونز (50%)!`);
  res.json({
    ok: true,
    exchanged: amount.toString(),
    credited: payout.toString(),
    wallet: serializeWallet(wallet),
    transaction: tx,
  });
});

app.post('/api/economy/transfer', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (bannedUsers.has(user.uid)) {
    res.status(403).json({ error: 'تم حظر هذا الحساب مؤقتاً من قبل الإدارة.' });
    return;
  }
  const sender = ensureWallet(user.uid, user.displayName, undefined, { isOwner: user.isAdmin });
  const rawTarget = normalizeDigits(String(req.body?.toUid || '').trim());
  const toUid = resolveTargetUid(rawTarget);
  const toName = String(req.body?.toName || 'مستخدم طفران').trim().slice(0, 60);
  const note = String(req.body?.note || 'تحويل كونز فوري عبر الآيدي').trim().slice(0, 160);
  const idempotencyKey = String(req.body?.idempotencyKey || '').trim().slice(0, 128);

  if (idempotencyKey && usedIdempotencyKeys.has(idempotencyKey)) {
    res.status(409).json({ error: 'تم تنفيذ هذه العملية مسبقاً.' });
    return;
  }
  let amount: bigint;
  try {
    const rawStr = normalizeDigits(String(req.body?.amount ?? '')).replace(/[,\s_]/g, '').trim();
    if (!/^[0-9]+$/.test(rawStr)) {
      res.status(400).json({ error: 'المبلغ يجب أن يكون عدداً صحيحاً موجباً.' });
      return;
    }
    amount = BigInt(rawStr);
    if (amount <= 0n) {
      res.status(400).json({ error: 'المبلغ يجب أن يكون أكبر من صفر.' });
      return;
    }
  } catch {
    res.status(400).json({ error: 'قيمة المبلغ غير صالحة.' });
    return;
  }
  if (!rawTarget || (!isValidTafranId(rawTarget) && !/^[a-zA-Z0-9_\-]{3,128}$/.test(rawTarget))) {
    res.status(400).json({ error: 'أدخل آيدي الصديق بشكل صحيح (مثال: طفران أو 12345678).' });
    return;
  }
  if (toUid === user.uid || rawTarget.toLowerCase() === sender.tafranId.toLowerCase()) {
    res.status(400).json({ error: 'لا يمكنك التحويل إلى نفس حسابك.' });
    return;
  }
  if (!user.isAdmin && amount > transferLimit) {
    res.status(400).json({ error: `الحد الأقصى للتحويل هو ${transferLimit.toLocaleString('en-US')} كونز.` });
    return;
  }
  if (sender.balance < amount) {
    res.status(400).json({ error: 'رصيد الكونز غير كافٍ لإتمام التحويل.' });
    return;
  }

  const recipient = ensureWallet(
    toUid,
    toName,
    isValidTafranId(rawTarget) ? rawTarget : undefined,
    { preserveExistingName: true },
  );
  sender.balance -= amount;
  sender.totalSent += amount;
  recipient.balance += amount;
  recipient.totalReceived += amount;
  if (idempotencyKey) usedIdempotencyKeys.add(idempotencyKey);

  const tx = recordTx({
    type: 'transfer',
    fromUid: user.uid,
    fromName: `${sender.displayName} (ID: ${sender.tafranId})`,
    toUid: recipient.uid,
    toName: `${recipient.displayName} (ID: ${recipient.tafranId})`,
    amount: amount.toString(),
    note,
  });

  saveEconomyPersistence();

  // Instant real-time balance push to ALL active sessions of the recipient AND sender!
  const deliveredLiveCount = pushWalletToUser(
    recipient,
    rawTarget,
    `تم استلام +${amount.toLocaleString('en-US')} كونز فوراً من ${sender.displayName} (${sender.tafranId}) وأُضيفت مباشرة إلى رصيدك!`,
  );
  pushWalletToUser(sender, sender.tafranId);

  res.json({
    wallet: serializeWallet(sender),
    transaction: tx,
    deliveredLive: deliveredLiveCount > 0,
    recipient: {
      uid: recipient.uid,
      tafranId: recipient.tafranId,
      displayName: recipient.displayName,
      balance: recipient.balance.toString(),
      isOnline: deliveredLiveCount > 0,
    },
  });
});

app.post('/api/economy/gift', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (bannedUsers.has(user.uid)) {
    res.status(403).json({ error: 'تم حظر هذا الحساب مؤقتاً من قبل الإدارة.' });
    return;
  }
  const idempotencyKey = String(req.body?.idempotencyKey || '').trim().slice(0, 128);
  if (idempotencyKey && usedIdempotencyKeys.has(`gift:${idempotencyKey}`)) {
    res.status(409).json({ error: 'تم احتساب عملية الدعم هذه مسبقاً.' });
    return;
  }
  const sender = ensureWallet(user.uid, user.displayName, undefined, { isOwner: user.isAdmin });
  const giftId = String(req.body?.giftId || '').trim();
  const gift = getEffectiveGift(giftId);
  if (!gift) {
    res.status(404).json({ error: 'الهدية غير موجودة.' });
    return;
  }
  if (!gift.enabled) {
    res.status(403).json({ error: 'هذه الهدية متوقفة حالياً من الإدارة.' });
    return;
  }
  const roomId = req.body?.roomId ? String(req.body.roomId).trim() : '';
  const rawRecipientUid = String(req.body?.targetId || req.body?.recipientUid || 'ROOM_HOST').trim().slice(0, 128);
  const recipientUid = rawRecipientUid === 'ROOM_HOST' ? 'ROOM_HOST' : resolveTargetUid(rawRecipientUid);
  const recipientName = String(req.body?.recipientName || 'أعضاء الغرفة').trim().slice(0, 60);
  const isGroupGift = Boolean(req.body?.isGroupGift);
  const count = Math.min(520, Math.max(1, Math.floor(Number(req.body?.count) || 1)));
  const totalCost = gift.price * BigInt(count);

  if (sender.balance < totalCost) {
    res.status(400).json({ error: 'رصيد الكونز لا يكفي لإرسال هذه الهدية.' });
    return;
  }

  sender.balance -= totalCost;
  sender.totalSent += totalCost;
  if (idempotencyKey) usedIdempotencyKeys.add(`gift:${idempotencyKey}`);
  awardXp(sender, 20);

  const room = roomId && rooms.has(roomId) ? rooms.get(roomId)! : null;

  // Determine exact support beneficiaries:
  // 1) Group gift: split evenly across all seated non-sender members (fallback: room owner if seated list is empty).
  // 2) Single gift targeting 'ROOM_HOST': resolve actual room owner so support ALWAYS arrives in their account!
  // 3) Single gift targeting a specific user UID/ID: credit that user directly.
  const beneficiaries: Array<{ uid: string; tafranId: string; displayName: string; amount: string }> = [];
  const rawTargets: Array<{ uid: string; name: string }> = [];

  if (isGroupGift && room) {
    const seen = new Set<string>();
    for (const s of room.seats) {
      if (s.userId && s.userId !== user.uid && !seen.has(s.userId)) {
        seen.add(s.userId);
        rawTargets.push({ uid: s.userId, name: s.displayName || 'عضو الغرفة' });
      }
    }
    if (rawTargets.length === 0 && room.ownerId && room.ownerId !== user.uid) {
      rawTargets.push({ uid: room.ownerId, name: room.ownerName || 'صاحب الغرفة' });
    }
  } else if (recipientUid === 'ROOM_HOST' && room && room.ownerId && room.ownerId !== user.uid) {
    rawTargets.push({ uid: room.ownerId, name: room.ownerName || recipientName || 'صاحب الغرفة' });
  } else if (recipientUid !== 'ROOM_HOST' && recipientUid !== user.uid) {
    rawTargets.push({ uid: recipientUid, name: recipientName });
  }

  if (rawTargets.length > 0) {
    const targetCount = BigInt(rawTargets.length);
    const baseShare = totalCost / targetCount;
    const remainder = totalCost - baseShare * targetCount;

    for (let i = 0; i < rawTargets.length; i++) {
      const t = rawTargets[i];
      const share = i === 0 ? baseShare + remainder : baseShare;
      if (share <= 0n) continue;
      // Full gifted support value is credited to beneficiary earningsBalance;
      // ANY user can exchange received support to spendable COINS (50%) via /api/economy/exchange.
      const recipient = ensureWallet(t.uid, t.name, undefined, { preserveExistingName: true });
      recipient.earningsBalance += share;
      recipient.totalReceived += share;
      awardXp(recipient, 15, gift.fullScreen ? 'مدعوم VIP' : undefined);
      pushWalletToUser(
        recipient,
        recipient.tafranId,
        `استلمت دعم هدية بقيمة ${share.toLocaleString('en-US')}! يمكنك استبداله إلى كونز من محفظتك.`,
      );
      beneficiaries.push({
        uid: recipient.uid,
        tafranId: recipient.tafranId,
        displayName: recipient.displayName,
        amount: share.toString(),
      });
    }
  } else {
    treasuryFromGifts += totalCost;
    centralReserve += totalCost;
    circulating = circulating >= totalCost ? circulating - totalCost : 0n;
  }

  const effectiveToUid = beneficiaries.length === 1 ? beneficiaries[0].uid : recipientUid;
  const effectiveToName = beneficiaries.length === 1 ? beneficiaries[0].displayName : recipientName;

  const tx = recordTx({
    type: 'gift',
    fromUid: user.uid,
    fromName: sender.displayName,
    toUid: effectiveToUid,
    toName: effectiveToName,
    amount: totalCost.toString(),
    note: `إرسال هدية: ${gift.nameAr}${count > 1 ? ` ×${count}` : ''}`,
  });

  if (room) {
    const msg: ServerChatMessage = {
      id: `gift_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      roomId,
      senderId: user.uid,
      senderName: sender.displayName,
      senderVip: userVipOverrides.get(user.uid)?.vipLevel || 0,
      text: `أرسل ${gift.nameAr}${count > 1 ? ` ×${count}` : ''} إلى ${effectiveToName} (${totalCost.toLocaleString('en-US')} كونز)`,
      kind: 'gift',
      giftName: gift.nameAr,
      giftValue: Number(totalCost),
      createdAt: new Date().toISOString(),
    };
    room.messages.push(msg);
    if (room.messages.length > 150) room.messages.shift();

    // Update PERMANENT room trophy total (never expires), per-mic seat support counter, and room supporters list
    room.trophyTotalBigInt = (room.trophyTotalBigInt || 0n) + totalCost;
    room.groupSupportTotal = Number(room.trophyTotalBigInt > 9_000_000_000_000_000n ? 9_000_000_000_000_000n : room.trophyTotalBigInt);
    if (!room.seatSupportMap) room.seatSupportMap = new Map<string, bigint>();
    if (beneficiaries.length > 0) {
      for (const b of beneficiaries) {
        const bAmt = BigInt(b.amount);
        room.seatSupportMap.set(b.uid, (room.seatSupportMap.get(b.uid) || 0n) + bAmt);
      }
    } else if (recipientUid !== 'ROOM_HOST') {
      room.seatSupportMap.set(recipientUid, (room.seatSupportMap.get(recipientUid) || 0n) + totalCost);
    }
    if (!room.supportersMap) room.supportersMap = new Map();
    const prevSup = room.supportersMap.get(user.uid);
    room.supportersMap.set(user.uid, {
      uid: user.uid,
      displayName: sender.displayName,
      total: (prevSup?.total || 0n) + totalCost,
    });

    // Fix Rocket progress: ALWAYS increment rocket when gifts are sent inside the room!
    const boostPct = totalCost >= 1_000_000n ? 35 : totalCost >= 200_000n ? 20 : totalCost >= 50_000n ? 12 : totalCost >= 5_000n ? 6 : 3;
    const prevRocket = room.rocketProgress || 0;
    const rawNextRocket = prevRocket + boostPct;
    const rocketLaunched = rawNextRocket >= 100;
    room.rocketProgress = rocketLaunched ? 0 : Math.min(100, rawNextRocket);
    if (rocketLaunched) {
      appendRoomActivity(room, sender.displayName, '🚀 انطلق صاروخ الغرفة إلى 100%!');
      room.messages.push({
        id: `rkt_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
        roomId,
        senderId: 'SYSTEM',
        senderName: 'صاروخ طفران',
        senderVip: 5,
        text: `🚀 مبروك! أطلق ${sender.displayName} صاروخ الغرفة بالكامل!`,
        kind: 'system',
        createdAt: new Date().toISOString(),
      });
    }
    saveRoomsPersistence();

    const seatSupportObj = Object.fromEntries(Array.from(room.seatSupportMap.entries()).map(([k, v]) => [k, v.toString()]));
    const supportersArr = Array.from(room.supportersMap.values())
      .sort((a, b) => (b.total > a.total ? 1 : b.total < a.total ? -1 : 0))
      .slice(0, 20)
      .map((s) => ({ uid: s.uid, displayName: s.displayName, total: s.total.toString() }));

    broadcastToRoom(roomId, {
      type: 'room:gift',
      roomId,
      message: msg,
      trophyTotal: room.trophyTotalBigInt.toString(),
      seatSupport: seatSupportObj,
      supporters: supportersArr,
      rocketProgress: room.rocketProgress,
      rocketLaunched,
      giftEvent: {
        id: msg.id,
        roomId,
        gift: {
          id: giftId,
          nameAr: gift.nameAr,
          nameEn: gift.nameEn,
          category: gift.category,
          rarity: gift.rarity,
          priceCoins: Number(gift.price),
          fullScreen: gift.fullScreen,
          iconKey: gift.iconKey,
          accentHex: gift.accentHex,
          emoji: gift.emoji,
          flagCode: gift.flagCode,
          badgeLabel: gift.badgeLabel,
          imageUrl: gift.imageUrl,
          videoUrl: gift.videoUrl,
          videoDurationSec: gift.videoDurationSec,
          designedForId: gift.designedForId,
          vipLevel: gift.vipLevel,
          videoDurationDays: gift.videoDurationDays,
        },
        senderName: sender.displayName,
        recipientName: effectiveToName,
        isGroupGift,
        // All non-video gifts disappear strictly after 3 seconds; uploaded video gifts capped at <=10s
        durationMs: gift.videoUrl ? Math.min(10000, Math.max(2000, Math.round((gift.videoDurationSec || 10) * 1000))) : 3000,
        createdAt: msg.createdAt,
      },
    });
    if (rocketLaunched) {
      broadcastToRoom(roomId, {
        type: 'room:rocket:launch',
        roomId,
        senderName: sender.displayName,
        createdAt: new Date().toISOString(),
      });
    }
  }

  // Real-time push for Video Gifts (both inside rooms AND directly to recipient by ID outside rooms!)
  if (gift.category === 'video' || gift.videoUrl) {
    const videoPayload = {
      type: 'gift:video',
      id: `vg_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      roomId: roomId || null,
      gift: {
        id: giftId,
        nameAr: gift.nameAr,
        nameEn: gift.nameEn,
        category: gift.category,
        rarity: gift.rarity,
        priceCoins: Number(gift.price),
        fullScreen: false,
        iconKey: gift.iconKey,
        accentHex: gift.accentHex,
        emoji: gift.emoji,
        flagCode: gift.flagCode,
        badgeLabel: gift.badgeLabel,
        imageUrl: gift.imageUrl,
        videoUrl: gift.videoUrl,
        durationSec: Math.min(10, Math.max(1, Number(gift.videoDurationSec) || 10)),
      },
      senderUid: user.uid,
      senderName: sender.displayName,
      senderTafranId: sender.tafranId,
      recipientUid: effectiveToUid,
      recipientName: effectiveToName,
      count,
      createdAt: new Date().toISOString(),
    };
    if (room) {
      broadcastToRoom(roomId, videoPayload);
    } else if (beneficiaries.length > 0) {
      for (const b of beneficiaries) {
        for (const c of clients.values()) {
          if ((c.userId === b.uid || (b.tafranId && c.tafranId.toUpperCase() === b.tafranId.toUpperCase())) && c.ws.readyState === WebSocket.OPEN) {
            sendJson(c.ws, videoPayload);
          }
        }
      }
      // Also confirm visually to sender
      for (const c of clients.values()) {
        if (c.userId === user.uid && c.ws.readyState === WebSocket.OPEN) {
          sendJson(c.ws, videoPayload);
        }
      }
    }
  }

  saveEconomyPersistence();
  res.json({ wallet: serializeWallet(sender), transaction: tx, beneficiaries });
});

// --- Synchronized 20s Fruit (لعبة الفواكه — 9-Cell Purple & Gold Arcade) ---
interface ServerFruitItem {
  id: string;
  nameAr: string;
  nameEn: string;
  emoji: string;
  multiplier: number;
  weight: number;
}

const FRUIT_ITEMS: ServerFruitItem[] = [
  { id: 'apple', nameAr: 'التفاح', nameEn: 'Apple', emoji: '🍎', multiplier: 5, weight: 22 },
  { id: 'pear', nameAr: 'الكمثرى', nameEn: 'Pear', emoji: '🍐', multiplier: 5, weight: 22 },
  { id: 'watermelon', nameAr: 'البطيخ', nameEn: 'Watermelon', emoji: '🍉', multiplier: 10, weight: 12 },
  { id: 'lemon', nameAr: 'الليمون', nameEn: 'Lemon', emoji: '🍋', multiplier: 5, weight: 22 },
  { id: 'grapes', nameAr: 'العنب', nameEn: 'Grapes', emoji: '🍇', multiplier: 15, weight: 9 },
  { id: 'strawberry', nameAr: 'الفراولة', nameEn: 'Strawberry', emoji: '🍓', multiplier: 25, weight: 5 },
  { id: 'kiwi', nameAr: 'الكيوي', nameEn: 'Kiwi', emoji: '🥝', multiplier: 10, weight: 12 },
  { id: 'cherry', nameAr: 'الكرز', nameEn: 'Cherry', emoji: '🍒', multiplier: 45, weight: 3 },
];

const FRUIT_ALLOWED_CHIPS = new Set([1000, 10000, 100000, 1000000, 10000000]);
const FRUIT_BETTING_MS = 15_000;
const FRUIT_RESULT_MS = 5_000;

interface UnifiedRoundRankEntry {
  rank: number;
  uid: string;
  tafranId: string;
  displayName: string;
  picks: Array<{ id: string; label: string; amount: string }>;
  totalBet: string;
  totalPayout: string;
  netProfit: string;
  loss: string;
  won: boolean;
}

interface UnifiedRoundHistoryItem {
  roundNumber: number;
  winningId: string;
  winningLabel: string;
  multiplier: number;
  picks: Array<{ id: string; label: string; amount: string }>;
  totalBet: string;
  totalPayout: string;
  netProfit: string;
  loss: string;
  rank: number;
  won: boolean;
  settledAt: string;
}

interface ServerUnifiedPlayerStats {
  uid: string;
  tafranId: string;
  displayName: string;
  roundsPlayed: number;
  totalStaked: bigint;
  totalWon: bigint;
  totalLost: bigint;
  netResult: bigint;
  winsCount: number;
  lossesCount: number;
  bestWin: bigint;
  highestBet: bigint;
  history: UnifiedRoundHistoryItem[];
}

function buildTopOneSnapshot(statsMap: Map<string, ServerUnifiedPlayerStats>) {
  let highestBet: { displayName: string; tafranId: string; amount: string; big: bigint } | null = null;
  let biggestWin: { displayName: string; tafranId: string; amount: string; big: bigint } | null = null;
  let totalBetsAllTime = 0n;
  const arr = Array.from(statsMap.values());
  for (const s of arr) {
    totalBetsAllTime += s.totalStaked;
    if (s.highestBet > 0n && (!highestBet || s.highestBet > highestBet.big)) {
      highestBet = { displayName: s.displayName, tafranId: s.tafranId, amount: s.highestBet.toString(), big: s.highestBet };
    }
    if (s.bestWin > 0n && (!biggestWin || s.bestWin > biggestWin.big)) {
      biggestWin = { displayName: s.displayName, tafranId: s.tafranId, amount: s.bestWin.toString(), big: s.bestWin };
    }
  }
  arr.sort((a, b) => (b.totalWon > a.totalWon ? 1 : b.totalWon < a.totalWon ? -1 : b.netResult > a.netResult ? 1 : b.netResult < a.netResult ? -1 : 0));
  return {
    topPlayers: arr.slice(0, 10).map((s, idx) => ({
      rank: idx + 1,
      uid: s.uid,
      tafranId: s.tafranId,
      displayName: s.displayName,
      totalWon: s.totalWon.toString(),
      totalStaked: s.totalStaked.toString(),
      netResult: s.netResult.toString(),
      bestWin: s.bestWin.toString(),
      highestBet: s.highestBet.toString(),
      winsCount: s.winsCount,
      roundsPlayed: s.roundsPlayed,
    })),
    highestBet: highestBet ? { displayName: highestBet.displayName, tafranId: highestBet.tafranId, amount: highestBet.amount } : null,
    biggestWin: biggestWin ? { displayName: biggestWin.displayName, tafranId: biggestWin.tafranId, amount: biggestWin.amount } : null,
    totalBetsAllTime: totalBetsAllTime.toString(),
  };
}

function serializeUnifiedPlayerStats(s: ServerUnifiedPlayerStats | undefined) {
  if (!s) return null;
  return {
    uid: s.uid,
    tafranId: s.tafranId,
    displayName: s.displayName,
    roundsPlayed: s.roundsPlayed,
    totalStaked: s.totalStaked.toString(),
    totalWon: s.totalWon.toString(),
    totalLost: s.totalLost.toString(),
    netResult: s.netResult.toString(),
    winsCount: s.winsCount,
    lossesCount: s.lossesCount,
    bestWin: s.bestWin.toString(),
    highestBet: s.highestBet.toString(),
    history: s.history.slice(0, 25),
  };
}

function recordUnifiedPlayerRound(
  statsMap: Map<string, ServerUnifiedPlayerStats>,
  entry: UnifiedRoundRankEntry,
  meta: { roundNumber: number; winningId: string; winningLabel: string; multiplier: number; settledAt: string },
) {
  const stakeBig = BigInt(entry.totalBet);
  const payoutBig = BigInt(entry.totalPayout);
  const lossBig = BigInt(entry.loss);
  const netBig = payoutBig - stakeBig;
  const curr = statsMap.get(entry.uid) || {
    uid: entry.uid,
    tafranId: entry.tafranId,
    displayName: entry.displayName,
    roundsPlayed: 0,
    totalStaked: 0n,
    totalWon: 0n,
    totalLost: 0n,
    netResult: 0n,
    winsCount: 0,
    lossesCount: 0,
    bestWin: 0n,
    highestBet: 0n,
    history: [],
  };
  curr.displayName = entry.displayName;
  curr.tafranId = entry.tafranId;
  curr.roundsPlayed += 1;
  curr.totalStaked += stakeBig;
  curr.totalWon += payoutBig;
  curr.totalLost += lossBig;
  curr.netResult += netBig;
  if (entry.won) curr.winsCount += 1;
  else curr.lossesCount += 1;
  if (payoutBig > curr.bestWin) curr.bestWin = payoutBig;
  if (stakeBig > curr.highestBet) curr.highestBet = stakeBig;
  curr.history.unshift({
    roundNumber: meta.roundNumber,
    winningId: meta.winningId,
    winningLabel: meta.winningLabel,
    multiplier: meta.multiplier,
    picks: entry.picks,
    totalBet: entry.totalBet,
    totalPayout: entry.totalPayout,
    netProfit: entry.netProfit,
    loss: entry.loss,
    rank: entry.rank,
    won: entry.won,
    settledAt: meta.settledAt,
  });
  if (curr.history.length > 25) curr.history.length = 25;
  statsMap.set(entry.uid, curr);
}

interface FruitPlayerBet {
  uid: string;
  displayName: string;
  bets: Record<string, bigint>;
  totalStake: bigint;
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
  rankings: UnifiedRoundRankEntry[];
}

let fruitRoundNumber = 1;
let fruitPhase: 'betting' | 'result' = 'betting';
let fruitPhaseEndsAt = Date.now() + FRUIT_BETTING_MS;
const fruitCurrentBets = new Map<string, FruitPlayerBet>();
const fruitSettledRounds = new Set<number>();
const fruitPlayerStats = new Map<string, ServerUnifiedPlayerStats>();
const fruitHistory: Array<{ roundNumber: number; fruitId: string; emoji: string; nameAr: string; multiplier: number }> = [];
let fruitLastResult: FruitRoundResult | null = null;
const fruitLastPlayerOutcome = new Map<
  string,
  {
    roundNumber: number;
    won: boolean;
    payout: string;
    stake: string;
    loss: string;
    netProfit: string;
    winningEmoji: string;
    winningNameAr: string;
    winningNameEn: string;
    multiplier: number;
  }
>();

function pickWeightedFruit(): ServerFruitItem {
  const total = FRUIT_ITEMS.reduce((acc, f) => acc + f.weight, 0);
  let r = Math.floor(Math.random() * total);
  for (const f of FRUIT_ITEMS) {
    if (r < f.weight) return f;
    r -= f.weight;
  }
  return FRUIT_ITEMS[0];
}

function advanceFruitRoundIfNeeded() {
  const now = Date.now();
  let guard = 0;
  while (now >= fruitPhaseEndsAt && guard < 10) {
    guard += 1;
    if (fruitPhase === 'betting') {
      // Double-payout guard: never settle the same round twice
      if (!fruitSettledRounds.has(fruitRoundNumber)) {
        fruitSettledRounds.add(fruitRoundNumber);
        if (fruitSettledRounds.size > 500) {
          const first = fruitSettledRounds.values().next().value;
          if (first !== undefined) fruitSettledRounds.delete(first);
        }
        const winner = pickWeightedFruit();
        const settledAt = new Date().toISOString();
        const rawEntries: Array<{
          uid: string;
          tafranId: string;
          displayName: string;
          picks: Array<{ id: string; label: string; amount: string }>;
          stakeBig: bigint;
          payoutBig: bigint;
          netProfitBig: bigint;
          lossBig: bigint;
        }> = [];
        let totalPayout = 0n;
        let winnersCount = 0;

        for (const pb of fruitCurrentBets.values()) {
          const winningStake = pb.bets[winner.id] || 0n;
          const payout = winningStake > 0n ? winningStake * BigInt(winner.multiplier) : 0n;
          const loss = pb.totalStake > payout ? pb.totalStake - payout : 0n;
          const netProfit = payout > pb.totalStake ? payout - pb.totalStake : 0n;
          const w = ensureWallet(pb.uid, pb.displayName);
          const picks = Object.entries(pb.bets)
            .filter(([, amt]) => amt > 0n)
            .map(([fid, amt]) => {
              const meta = FRUIT_ITEMS.find((x) => x.id === fid);
              return { id: fid, label: meta ? `${meta.emoji} ${meta.nameAr}` : fid, amount: amt.toString() };
            });

          fruitLastPlayerOutcome.set(pb.uid, {
            roundNumber: fruitRoundNumber,
            won: payout > 0n,
            payout: payout.toString(),
            stake: pb.totalStake.toString(),
            loss: loss.toString(),
            netProfit: netProfit.toString(),
            winningEmoji: winner.emoji,
            winningNameAr: winner.nameAr,
            winningNameEn: winner.nameEn,
            multiplier: winner.multiplier,
          });
          if (payout > 0n) {
            winnersCount += 1;
            totalPayout += payout;
            w.balance += payout;
            w.xp = Math.max(0, Number(w.xp) || 0) + 15;
            recordTx({
              type: 'game_reward',
              fromUid: 'system',
              fromName: 'Fruit Game',
              toUid: w.uid,
              toName: w.displayName,
              amount: payout.toString(),
              note: `فوز في لعبة Fruit جولة #${fruitRoundNumber} (${winner.emoji} ${winner.nameAr} ×${winner.multiplier})`,
            });
            pushWalletToUser(w, w.tafranId, `🍓 مبروك! فزت بمبلغ ${payout.toLocaleString('en-US')} كونز في لعبة Fruit!`);
          }
          rawEntries.push({
            uid: pb.uid,
            tafranId: w.tafranId,
            displayName: w.displayName || pb.displayName,
            picks,
            stakeBig: pb.totalStake,
            payoutBig: payout,
            netProfitBig: netProfit,
            lossBig: loss,
          });
        }

        rawEntries.sort((a, b) =>
          b.payoutBig > a.payoutBig
            ? 1
            : b.payoutBig < a.payoutBig
              ? -1
              : b.netProfitBig > a.netProfitBig
                ? 1
                : b.netProfitBig < a.netProfitBig
                  ? -1
                  : b.stakeBig > a.stakeBig
                    ? 1
                    : b.stakeBig < a.stakeBig
                      ? -1
                      : 0,
        );
        const rankings: UnifiedRoundRankEntry[] = rawEntries.map((r, idx) => ({
          rank: idx + 1,
          uid: r.uid,
          tafranId: r.tafranId,
          displayName: r.displayName,
          picks: r.picks,
          totalBet: r.stakeBig.toString(),
          totalPayout: r.payoutBig.toString(),
          netProfit: r.netProfitBig.toString(),
          loss: r.lossBig.toString(),
          won: r.payoutBig > 0n,
        }));
        for (const r of rankings) {
          recordUnifiedPlayerRound(fruitPlayerStats, r, {
            roundNumber: fruitRoundNumber,
            winningId: winner.id,
            winningLabel: `${winner.emoji} ${winner.nameAr}`,
            multiplier: winner.multiplier,
            settledAt,
          });
        }

        if (fruitCurrentBets.size > 0) {
          saveEconomyPersistence();
        }

        fruitLastResult = {
          roundNumber: fruitRoundNumber,
          winningFruitId: winner.id,
          winningEmoji: winner.emoji,
          winningNameAr: winner.nameAr,
          winningNameEn: winner.nameEn,
          multiplier: winner.multiplier,
          settledAt,
          winnersCount,
          totalPayout: totalPayout.toString(),
          topWinners: rankings.filter((r) => r.won).slice(0, 5).map(({ uid, displayName, totalPayout: payout }) => ({ uid, displayName, payout })),
          rankings,
        };
        fruitHistory.unshift({
          roundNumber: fruitRoundNumber,
          fruitId: winner.id,
          emoji: winner.emoji,
          nameAr: winner.nameAr,
          multiplier: winner.multiplier,
        });
        if (fruitHistory.length > 16) fruitHistory.length = 16;
      }

      fruitPhase = 'result';
      fruitPhaseEndsAt = fruitPhaseEndsAt + FRUIT_RESULT_MS;
    } else {
      // Start next round
      fruitCurrentBets.clear();
      fruitRoundNumber += 1;
      fruitPhase = 'betting';
      fruitPhaseEndsAt = fruitPhaseEndsAt + FRUIT_BETTING_MS;
    }
  }
  if (fruitPhaseEndsAt < now) {
    fruitPhase = 'betting';
    fruitPhaseEndsAt = now + FRUIT_BETTING_MS;
  }
}

setInterval(() => {
  try {
    advanceFruitRoundIfNeeded();
  } catch {
    // ignore background fruit tick error
  }
}, 500);

function serializeFruitState(viewerUid?: string) {
  advanceFruitRoundIfNeeded();
  const fruitTotals: Record<string, string> = {};
  for (const f of FRUIT_ITEMS) fruitTotals[f.id] = '0';
  for (const pb of fruitCurrentBets.values()) {
    for (const [fid, amt] of Object.entries(pb.bets)) {
      fruitTotals[fid] = (BigInt(fruitTotals[fid] || '0') + amt).toString();
    }
  }
  const myEntry = viewerUid ? fruitCurrentBets.get(viewerUid) : undefined;
  const myBets: Record<string, string> = {};
  if (myEntry) {
    for (const [fid, amt] of Object.entries(myEntry.bets)) {
      if (amt > 0n) myBets[fid] = amt.toString();
    }
  }
  const myLastOutcome = viewerUid ? fruitLastPlayerOutcome.get(viewerUid) || null : null;
  return {
    roundNumber: fruitRoundNumber,
    phase: fruitPhase,
    endsAt: fruitPhaseEndsAt,
    serverNow: Date.now(),
    items: FRUIT_ITEMS.map(({ id, nameAr, nameEn, emoji, multiplier }) => ({ id, nameAr, nameEn, emoji, multiplier })),
    fruitTotals,
    playersCount: fruitCurrentBets.size,
    myBets,
    myTotalStake: myEntry ? myEntry.totalStake.toString() : '0',
    lastResult: fruitLastResult,
    myLastOutcome,
    topOne: buildTopOneSnapshot(fruitPlayerStats),
    myStats: viewerUid ? serializeUnifiedPlayerStats(fruitPlayerStats.get(viewerUid)) : null,
    history: fruitHistory.slice(0, 12),
  };
}

app.get('/api/games/fruit/state', async (req: AuthedRequest, res) => {
  let viewerUid: string | undefined;
  const authHeader = String(req.headers.authorization || '');
  if (authHeader.startsWith('Bearer ')) {
    try {
      const token = authHeader.slice(7).trim();
      const verified = await verifyFirebaseIdToken(token);
      if (verified?.uid) viewerUid = verified.uid;
    } catch {
      // unauthenticated read still works
    }
  }
  const state = serializeFruitState(viewerUid);
  const wallet = viewerUid && wallets.has(viewerUid) ? serializeWallet(wallets.get(viewerUid)!) : undefined;
  res.json({ ok: true, state, wallet });
});

app.post('/api/games/fruit/bet', requireAuth, (req: AuthedRequest, res) => {
  advanceFruitRoundIfNeeded();
  const user = req.user!;
  if (bannedUsers.has(user.uid)) {
    res.status(403).json({ error: 'تم حظر هذا الحساب مؤقتاً من قبل الإدارة.' });
    return;
  }
  if (fruitPhase !== 'betting') {
    res.status(400).json({ error: 'تم إغلاق الرهان لهذه الجولة! انتظر الجولة القادمة.' });
    return;
  }
  const rawBets = req.body?.bets;
  if (!rawBets || typeof rawBets !== 'object') {
    res.status(400).json({ error: 'اختر فاكهة ومبلغ رهان أولاً.' });
    return;
  }
  const validIds = new Set(FRUIT_ITEMS.map((f) => f.id));
  const sanitized: Record<string, bigint> = {};
  let totalAdd = 0n;
  for (const [fid, val] of Object.entries(rawBets as Record<string, unknown>)) {
    if (!validIds.has(fid)) continue;
    const rawAmt = normalizeDigits(String(val ?? '')).replace(/[,\s_]/g, '').trim();
    if (!/^[0-9]+$/.test(rawAmt)) continue;
    const amtBig = BigInt(rawAmt);
    if (amtBig <= 0n) continue;
    // Ensure sane upper cap per bet
    if (amtBig > 100_000_000_000n) {
      res.status(400).json({ error: 'مبلغ الرهان تجاوز الحد المسموح.' });
      return;
    }
    sanitized[fid] = amtBig;
    totalAdd += amtBig;
  }
  if (totalAdd <= 0n) {
    res.status(400).json({ error: 'اختر فاكهة واحدة على الأقل مع مبلغ رهان صحيح.' });
    return;
  }
  // Ensure minimum allowed chip
  for (const amt of Object.values(sanitized)) {
    if (amt < 1000n && !FRUIT_ALLOWED_CHIPS.has(Number(amt))) {
      res.status(400).json({ error: 'الحد الأدنى للرهان هو 1,000 كونز.' });
      return;
    }
  }
  const w = ensureWallet(user.uid, user.displayName);
  if (w.balance < totalAdd) {
    res.status(400).json({ error: 'رصيد الكونز غير كافٍ لتأكيد هذا الرهان.' });
    return;
  }

  w.balance -= totalAdd;
  w.xp = Math.max(0, Number(w.xp) || 0) + 5;
  const existing = fruitCurrentBets.get(user.uid) || {
    uid: user.uid,
    displayName: w.displayName || user.displayName,
    bets: {},
    totalStake: 0n,
  };
  for (const [fid, amt] of Object.entries(sanitized)) {
    existing.bets[fid] = (existing.bets[fid] || 0n) + amt;
    existing.totalStake += amt;
  }
  fruitCurrentBets.set(user.uid, existing);

  recordTx({
    type: 'game_reward',
    fromUid: w.uid,
    fromName: w.displayName,
    toUid: 'system',
    toName: 'Fruit Game',
    amount: totalAdd.toString(),
    note: `رهان في لعبة Fruit جولة #${fruitRoundNumber}`,
  });
  saveEconomyPersistence();

  res.json({
    ok: true,
    wallet: serializeWallet(w),
    state: serializeFruitState(user.uid),
  });
});

app.post('/api/games/fruit/clear', requireAuth, (req: AuthedRequest, res) => {
  advanceFruitRoundIfNeeded();
  const user = req.user!;
  if (fruitPhase !== 'betting') {
    res.status(400).json({ error: 'لا يمكن إلغاء الرهان بعد إغلاق الجولة.' });
    return;
  }
  const existing = fruitCurrentBets.get(user.uid);
  if (!existing || existing.totalStake <= 0n) {
    res.json({ ok: true, state: serializeFruitState(user.uid) });
    return;
  }
  const refund = existing.totalStake;
  fruitCurrentBets.delete(user.uid);
  const w = ensureWallet(user.uid, user.displayName);
  w.balance += refund;
  recordTx({
    type: 'game_reward',
    fromUid: 'system',
    fromName: 'Fruit Game',
    toUid: w.uid,
    toName: w.displayName,
    amount: refund.toString(),
    note: `إرجاع رهان لعبة Fruit جولة #${fruitRoundNumber}`,
  });
  saveEconomyPersistence();
  res.json({
    ok: true,
    wallet: serializeWallet(w),
    state: serializeFruitState(user.uid),
  });
});

// --- Synchronized 20s Cars / SUPERCAR (لعبة السيارات) Engine ---
interface ServerCarItem {
  id: string;
  nameAr: string;
  nameEn: string;
  shortLabel: string;
  multiplier: number;
  weight: number;
}

const CARS_ITEMS: ServerCarItem[] = [
  { id: 'mercedes', nameAr: 'مرسيدس', nameEn: 'Mercedes-Benz', shortLabel: 'MB', multiplier: 2, weight: 76 },
  { id: 'bmw', nameAr: 'بي إم دبليو', nameEn: 'BMW', shortLabel: 'BMW', multiplier: 5, weight: 48 },
  { id: 'bugatti', nameAr: 'بوغاتي', nameEn: 'Bugatti', shortLabel: 'EB', multiplier: 8, weight: 32 },
  { id: 'lamborghini', nameAr: 'لامبورغيني', nameEn: 'Lamborghini', shortLabel: 'LMB', multiplier: 18, weight: 18 },
  { id: 'ferrari', nameAr: 'فيراري', nameEn: 'Ferrari', shortLabel: 'FER', multiplier: 66, weight: 4 },
  { id: 'porsche', nameAr: 'بورش', nameEn: 'Porsche', shortLabel: 'POR', multiplier: 50, weight: 6 },
  { id: 'rolls-royce', nameAr: 'رولز رويس', nameEn: 'Rolls-Royce', shortLabel: 'RR', multiplier: 100, weight: 2 },
  { id: 'bentley', nameAr: 'بنتلي', nameEn: 'Bentley', shortLabel: 'B', multiplier: 88, weight: 3 },
  { id: 'land-rover', nameAr: 'لاند روفر', nameEn: 'Land Rover', shortLabel: 'LR', multiplier: 30, weight: 10 },
  { id: 'maybach', nameAr: 'مايباخ', nameEn: 'Maybach', shortLabel: 'MM', multiplier: 20, weight: 16 },
];

const CARS_ALLOWED_CHIPS = new Set([1000, 10000, 100000, 1000000, 10000000]);
const CARS_BETTING_MS = 15_000;
const CARS_RESULT_MS = 5_000;

interface CarPlayerBet {
  uid: string;
  displayName: string;
  bets: Record<string, bigint>;
  totalStake: bigint;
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
  rankings: UnifiedRoundRankEntry[];
}

let carsRoundNumber = 1;
let carsPhase: 'betting' | 'result' = 'betting';
let carsPhaseEndsAt = Date.now() + CARS_BETTING_MS;
const carsCurrentBets = new Map<string, CarPlayerBet>();
const carsSettledRounds = new Set<number>();
const carsPlayerStats = new Map<string, ServerUnifiedPlayerStats>();
const carsHistory: Array<{ roundNumber: number; carId: string; nameAr: string; nameEn: string; shortLabel: string; multiplier: number }> = [];
let carsLastResult: CarRoundResult | null = null;
const carsLastPlayerOutcome = new Map<
  string,
  {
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
  }
>();

function pickWeightedCar(): ServerCarItem {
  const total = CARS_ITEMS.reduce((acc, c) => acc + c.weight, 0);
  let r = Math.floor(Math.random() * total);
  for (const c of CARS_ITEMS) {
    if (r < c.weight) return c;
    r -= c.weight;
  }
  return CARS_ITEMS[0];
}

function advanceCarsRoundIfNeeded() {
  const now = Date.now();
  let guard = 0;
  while (now >= carsPhaseEndsAt && guard < 10) {
    guard += 1;
    if (carsPhase === 'betting') {
      if (!carsSettledRounds.has(carsRoundNumber)) {
        carsSettledRounds.add(carsRoundNumber);
        if (carsSettledRounds.size > 500) {
          const first = carsSettledRounds.values().next().value;
          if (first !== undefined) carsSettledRounds.delete(first);
        }
        const winner = pickWeightedCar();
        const settledAt = new Date().toISOString();
        const rawEntries: Array<{
          uid: string;
          tafranId: string;
          displayName: string;
          picks: Array<{ id: string; label: string; amount: string }>;
          stakeBig: bigint;
          payoutBig: bigint;
          netProfitBig: bigint;
          lossBig: bigint;
        }> = [];
        let totalPayout = 0n;
        let winnersCount = 0;

        for (const pb of carsCurrentBets.values()) {
          const winningStake = pb.bets[winner.id] || 0n;
          const payout = winningStake > 0n ? winningStake * BigInt(winner.multiplier) : 0n;
          const loss = pb.totalStake > payout ? pb.totalStake - payout : 0n;
          const netProfit = payout > pb.totalStake ? payout - pb.totalStake : 0n;
          const w = ensureWallet(pb.uid, pb.displayName);
          const picks = Object.entries(pb.bets)
            .filter(([, amt]) => amt > 0n)
            .map(([cid, amt]) => {
              const meta = CARS_ITEMS.find((x) => x.id === cid);
              return { id: cid, label: meta ? `🚘 ${meta.nameAr}` : cid, amount: amt.toString() };
            });

          carsLastPlayerOutcome.set(pb.uid, {
            roundNumber: carsRoundNumber,
            won: payout > 0n,
            payout: payout.toString(),
            stake: pb.totalStake.toString(),
            loss: loss.toString(),
            netProfit: netProfit.toString(),
            winningCarId: winner.id,
            winningNameAr: winner.nameAr,
            winningNameEn: winner.nameEn,
            multiplier: winner.multiplier,
          });
          if (payout > 0n) {
            winnersCount += 1;
            totalPayout += payout;
            w.balance += payout;
            w.xp = Math.max(0, Number(w.xp) || 0) + 15;
            recordTx({
              type: 'game_reward',
              fromUid: 'system',
              fromName: 'CARS Game',
              toUid: w.uid,
              toName: w.displayName,
              amount: payout.toString(),
              note: `فوز في لعبة السيارات جولة #${carsRoundNumber} (🚘 ${winner.nameAr} X${winner.multiplier})`,
            });
            pushWalletToUser(w, w.tafranId, `🚘 مبروك! فزت بمبلغ ${payout.toLocaleString('en-US')} كونز في لعبة السيارات!`);
          }
          rawEntries.push({
            uid: pb.uid,
            tafranId: w.tafranId,
            displayName: w.displayName || pb.displayName,
            picks,
            stakeBig: pb.totalStake,
            payoutBig: payout,
            netProfitBig: netProfit,
            lossBig: loss,
          });
        }

        rawEntries.sort((a, b) =>
          b.payoutBig > a.payoutBig
            ? 1
            : b.payoutBig < a.payoutBig
              ? -1
              : b.netProfitBig > a.netProfitBig
                ? 1
                : b.netProfitBig < a.netProfitBig
                  ? -1
                  : b.stakeBig > a.stakeBig
                    ? 1
                    : b.stakeBig < a.stakeBig
                      ? -1
                      : 0,
        );
        const rankings: UnifiedRoundRankEntry[] = rawEntries.map((r, idx) => ({
          rank: idx + 1,
          uid: r.uid,
          tafranId: r.tafranId,
          displayName: r.displayName,
          picks: r.picks,
          totalBet: r.stakeBig.toString(),
          totalPayout: r.payoutBig.toString(),
          netProfit: r.netProfitBig.toString(),
          loss: r.lossBig.toString(),
          won: r.payoutBig > 0n,
        }));
        for (const r of rankings) {
          recordUnifiedPlayerRound(carsPlayerStats, r, {
            roundNumber: carsRoundNumber,
            winningId: winner.id,
            winningLabel: `🚘 ${winner.nameAr}`,
            multiplier: winner.multiplier,
            settledAt,
          });
        }

        if (carsCurrentBets.size > 0) {
          saveEconomyPersistence();
        }

        carsLastResult = {
          roundNumber: carsRoundNumber,
          winningCarId: winner.id,
          winningNameAr: winner.nameAr,
          winningNameEn: winner.nameEn,
          shortLabel: winner.shortLabel,
          multiplier: winner.multiplier,
          settledAt,
          winnersCount,
          totalPayout: totalPayout.toString(),
          topWinners: rankings.filter((r) => r.won).slice(0, 5).map(({ uid, displayName, totalPayout: payout }) => ({ uid, displayName, payout })),
          rankings,
        };
        carsHistory.unshift({
          roundNumber: carsRoundNumber,
          carId: winner.id,
          nameAr: winner.nameAr,
          nameEn: winner.nameEn,
          shortLabel: winner.shortLabel,
          multiplier: winner.multiplier,
        });
        if (carsHistory.length > 16) carsHistory.length = 16;
      }

      carsPhase = 'result';
      carsPhaseEndsAt = carsPhaseEndsAt + CARS_RESULT_MS;
    } else {
      carsCurrentBets.clear();
      carsRoundNumber += 1;
      carsPhase = 'betting';
      carsPhaseEndsAt = carsPhaseEndsAt + CARS_BETTING_MS;
    }
  }
  if (carsPhaseEndsAt < now) {
    carsPhase = 'betting';
    carsPhaseEndsAt = now + CARS_BETTING_MS;
  }
}

setInterval(() => {
  try {
    advanceCarsRoundIfNeeded();
  } catch {
    // ignore background cars tick error
  }
}, 500);

function serializeCarsState(viewerUid?: string) {
  advanceCarsRoundIfNeeded();
  const carTotals: Record<string, string> = {};
  for (const c of CARS_ITEMS) carTotals[c.id] = '0';
  for (const pb of carsCurrentBets.values()) {
    for (const [cid, amt] of Object.entries(pb.bets)) {
      carTotals[cid] = (BigInt(carTotals[cid] || '0') + amt).toString();
    }
  }
  const myEntry = viewerUid ? carsCurrentBets.get(viewerUid) : undefined;
  const myBets: Record<string, string> = {};
  if (myEntry) {
    for (const [cid, amt] of Object.entries(myEntry.bets)) {
      if (amt > 0n) myBets[cid] = amt.toString();
    }
  }
  const myLastOutcome = viewerUid ? carsLastPlayerOutcome.get(viewerUid) || null : null;
  return {
    roundNumber: carsRoundNumber,
    phase: carsPhase,
    endsAt: carsPhaseEndsAt,
    serverNow: Date.now(),
    items: CARS_ITEMS.map(({ id, nameAr, nameEn, shortLabel, multiplier }) => ({ id, nameAr, nameEn, shortLabel, multiplier })),
    carTotals,
    playersCount: carsCurrentBets.size,
    myBets,
    myTotalStake: myEntry ? myEntry.totalStake.toString() : '0',
    lastResult: carsLastResult,
    myLastOutcome,
    topOne: buildTopOneSnapshot(carsPlayerStats),
    myStats: viewerUid ? serializeUnifiedPlayerStats(carsPlayerStats.get(viewerUid)) : null,
    history: carsHistory.slice(0, 12),
  };
}

app.get('/api/games/cars/state', async (req: AuthedRequest, res) => {
  let viewerUid: string | undefined;
  const authHeader = String(req.headers.authorization || '');
  if (authHeader.startsWith('Bearer ')) {
    try {
      const token = authHeader.slice(7).trim();
      const verified = await verifyFirebaseIdToken(token);
      if (verified?.uid) viewerUid = verified.uid;
    } catch {
      // unauthenticated read still works
    }
  }
  const state = serializeCarsState(viewerUid);
  const wallet = viewerUid && wallets.has(viewerUid) ? serializeWallet(wallets.get(viewerUid)!) : undefined;
  res.json({ ok: true, state, wallet });
});

app.post('/api/games/cars/bet', requireAuth, (req: AuthedRequest, res) => {
  advanceCarsRoundIfNeeded();
  const user = req.user!;
  if (bannedUsers.has(user.uid)) {
    res.status(403).json({ error: 'تم حظر هذا الحساب مؤقتاً من قبل الإدارة.' });
    return;
  }
  if (carsPhase !== 'betting') {
    res.status(400).json({ error: 'تم إغلاق الرهان لهذه الجولة! انتظر الجولة القادمة.' });
    return;
  }
  const rawBets = req.body?.bets;
  if (!rawBets || typeof rawBets !== 'object') {
    res.status(400).json({ error: 'اختر سيارة ومبلغ رهان أولاً.' });
    return;
  }
  const validIds = new Set(CARS_ITEMS.map((c) => c.id));
  const sanitized: Record<string, bigint> = {};
  let totalAdd = 0n;
  for (const [cid, val] of Object.entries(rawBets as Record<string, unknown>)) {
    if (!validIds.has(cid)) continue;
    const rawAmt = normalizeDigits(String(val ?? '')).replace(/[,\s_]/g, '').trim();
    if (!/^[0-9]+$/.test(rawAmt)) continue;
    const amtBig = BigInt(rawAmt);
    if (amtBig <= 0n) continue;
    if (amtBig > 100_000_000_000n) {
      res.status(400).json({ error: 'مبلغ الرهان تجاوز الحد المسموح.' });
      return;
    }
    sanitized[cid] = amtBig;
    totalAdd += amtBig;
  }
  if (totalAdd <= 0n) {
    res.status(400).json({ error: 'اختر سيارة واحدة على الأقل مع مبلغ رهان صحيح.' });
    return;
  }
  for (const amt of Object.values(sanitized)) {
    if (amt < 1000n && !CARS_ALLOWED_CHIPS.has(Number(amt))) {
      res.status(400).json({ error: 'الحد الأدنى للرهان هو 1,000 كونز.' });
      return;
    }
  }
  const w = ensureWallet(user.uid, user.displayName);
  if (w.balance < totalAdd) {
    res.status(400).json({ error: 'رصيد الكونز غير كافٍ لتأكيد هذا الرهان.' });
    return;
  }

  w.balance -= totalAdd;
  w.xp = Math.max(0, Number(w.xp) || 0) + 5;
  const existing = carsCurrentBets.get(user.uid) || {
    uid: user.uid,
    displayName: w.displayName || user.displayName,
    bets: {},
    totalStake: 0n,
  };
  for (const [cid, amt] of Object.entries(sanitized)) {
    existing.bets[cid] = (existing.bets[cid] || 0n) + amt;
    existing.totalStake += amt;
  }
  carsCurrentBets.set(user.uid, existing);

  recordTx({
    type: 'game_reward',
    fromUid: w.uid,
    fromName: w.displayName,
    toUid: 'system',
    toName: 'CARS Game',
    amount: totalAdd.toString(),
    note: `رهان في لعبة السيارات جولة #${carsRoundNumber}`,
  });
  saveEconomyPersistence();

  res.json({
    ok: true,
    wallet: serializeWallet(w),
    state: serializeCarsState(user.uid),
  });
});

app.post('/api/games/cars/clear', requireAuth, (req: AuthedRequest, res) => {
  advanceCarsRoundIfNeeded();
  const user = req.user!;
  if (carsPhase !== 'betting') {
    res.status(400).json({ error: 'لا يمكن إلغاء الرهان بعد إغلاق الجولة.' });
    return;
  }
  const existing = carsCurrentBets.get(user.uid);
  if (!existing || existing.totalStake <= 0n) {
    res.json({ ok: true, state: serializeCarsState(user.uid) });
    return;
  }
  const refund = existing.totalStake;
  carsCurrentBets.delete(user.uid);
  const w = ensureWallet(user.uid, user.displayName);
  w.balance += refund;
  recordTx({
    type: 'game_reward',
    fromUid: 'system',
    fromName: 'CARS Game',
    toUid: w.uid,
    toName: w.displayName,
    amount: refund.toString(),
    note: `إرجاع رهان لعبة السيارات جولة #${carsRoundNumber}`,
  });
  saveEconomyPersistence();
  res.json({
    ok: true,
    wallet: serializeWallet(w),
    state: serializeCarsState(user.uid),
  });
});

// --- Synchronized 20s Greedy Cat (القط الجشع / لعبة المزرعة) Endpoints ---
app.get('/api/games/greedy-cat/state', (_req, res) => {
  res.json(serializeGreedyState());
});

app.post('/api/games/greedy-cat/name', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const cleanName = String(req.body?.playerName || user.displayName || '').trim().slice(0, 60);
  if (cleanName.length < 2) {
    res.status(400).json({ error: 'يجب أن يكون اسم اللاعب حرفين على الأقل.' });
    return;
  }
  const avatarUrl = typeof req.body?.avatarUrl === 'string' ? req.body.avatarUrl.slice(0, 500) : '';
  const stats = ensureGreedyPlayer(user.uid, cleanName, avatarUrl);
  ensureWallet(user.uid, cleanName);
  const activeBet = currentRoundBets.get(user.uid);
  if (activeBet) activeBet.displayName = stats.displayName;
  saveGreedyPersistence();
  broadcastGreedyState();
  res.json({ ok: true, playerName: stats.displayName, totalFeathers: stats.totalFeathers, state: serializeGreedyState() });
});

app.post('/api/games/greedy-cat/bet', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (bannedUsers.has(user.uid)) {
    res.status(403).json({ error: 'تم حظر هذا الحساب مؤقتاً من قبل الإدارة.' });
    return;
  }
  if (greedyPhase !== 'betting' || Date.now() >= greedyPhaseEndsAt) {
    res.status(409).json({ error: 'انتهى وقت هذه الجولة! انتظر لحظات لبدء الجولة الجديدة.' });
    return;
  }

  const rawBets = req.body?.bets;
  if (!rawBets || typeof rawBets !== 'object') {
    res.status(400).json({ error: 'يرجى وضع شريحة على أحد عناصر المزرعة أولاً.' });
    return;
  }

  const playerName = String(req.body?.playerName || user.displayName || 'لاعب طفران').trim().slice(0, 60) || user.displayName;
  const avatarUrl = typeof req.body?.avatarUrl === 'string' ? req.body.avatarUrl.slice(0, 500) : '';
  const roomId = typeof req.body?.roomId === 'string' ? req.body.roomId.slice(0, 128) : '';

  const stats = ensureGreedyPlayer(user.uid, playerName, avatarUrl);
  const wallet = ensureWallet(user.uid, stats.displayName);

  const deltaBets: Record<string, bigint> = {};
  let deltaTotal = 0n;
  const rawRecord = rawBets as Record<string, unknown>;

  const parsePositiveBigInt = (rawVal: unknown): bigint | null => {
    if (rawVal === undefined || rawVal === null || rawVal === '') return 0n;
    if (typeof rawVal === 'bigint') return rawVal >= 0n ? rawVal : null;
    if (typeof rawVal === 'number') {
      if (!Number.isFinite(rawVal) || rawVal < 0 || !Number.isInteger(rawVal)) return null;
      return BigInt(rawVal);
    }
    if (typeof rawVal === 'string') {
      const cleaned = rawVal.replace(/[,\s_]/g, '').trim();
      if (cleaned === '') return 0n;
      if (!/^\d+$/.test(cleaned)) return null;
      try {
        return BigInt(cleaned);
      } catch {
        return null;
      }
    }
    return null;
  };

  // Pizza & Salad options are permanently disabled
  const pizzaVal = parsePositiveBigInt(rawRecord.pizza);
  const saladVal = parsePositiveBigInt(rawRecord.salad);
  if ((pizzaVal !== null && pizzaVal > 0n) || (saladVal !== null && saladVal > 0n)) {
    res.status(400).json({ error: 'تم إيقاف خيارات البيتزا والسلطة نهائياً من اللعبة.' });
    return;
  }

  // Validate bets across ALL 8 permanently unlocked wheel slots
  for (const slot of GREEDY_CAT_SLOTS) {
    const val = parsePositiveBigInt(rawRecord[slot.id]);
    if (val === null) {
      res.status(400).json({ error: 'قيمة الرهان غير صالحة.' });
      return;
    }
    if (val > 0n) {
      deltaBets[slot.id] = (deltaBets[slot.id] || 0n) + val;
      deltaTotal += val;
    }
  }

  if (deltaTotal <= 0n) {
    res.status(400).json({ error: 'اختر شريحة واضغط على أحد الخيارات الـ 8 أولاً.' });
    return;
  }
  if (deltaTotal < GREEDY_MIN_BET) {
    res.status(400).json({ error: 'الحد الأدنى للرهان هو 1,000 كونز.' });
    return;
  }
  if (wallet.balance < deltaTotal) {
    res.status(400).json({ error: 'رصيد الكونز لا يكفي لتغطية قيمة الرهان.' });
    return;
  }

  // Atomically lock bet in central vault for the active 30s round
  wallet.balance -= deltaTotal;
  wallet.totalSent += deltaTotal;
  centralReserve += deltaTotal;

  let entry = currentRoundBets.get(user.uid);
  if (!entry) {
    entry = {
      uid: user.uid,
      displayName: stats.displayName,
      avatarUrl: stats.avatarUrl,
      roomId,
      bets: {},
      totalBet: 0n,
    };
    currentRoundBets.set(user.uid, entry);
  } else {
    entry.displayName = stats.displayName;
    if (avatarUrl) entry.avatarUrl = avatarUrl;
    if (roomId) entry.roomId = roomId;
  }

  for (const [k, v] of Object.entries(deltaBets)) {
    entry.bets[k] = (entry.bets[k] || 0n) + v;
  }
  entry.totalBet += deltaTotal;

  scheduleGreedySave();
  broadcastGreedyState();
  scheduleEconomySave();

  res.json({
    ok: true,
    wallet: serializeWallet(wallet),
    state: serializeGreedyState(),
  });
});

app.post('/api/games/greedy-cat/clear', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (greedyPhase !== 'betting' || Date.now() >= greedyPhaseEndsAt) {
    res.status(409).json({ error: 'لا يمكن إلغاء الرهان بعد انتهاء عداد الجولة.' });
    return;
  }
  const entry = currentRoundBets.get(user.uid);
  const wallet = ensureWallet(user.uid, user.displayName);
  if (entry && entry.totalBet > 0n) {
    const refund = centralReserve >= entry.totalBet ? entry.totalBet : centralReserve;
    centralReserve -= refund;
    wallet.balance += refund;
    wallet.totalSent = wallet.totalSent >= refund ? wallet.totalSent - refund : 0n;
    currentRoundBets.delete(user.uid);
    broadcastGreedyState();
  }
  scheduleEconomySave();
  res.json({
    ok: true,
    wallet: serializeWallet(wallet),
    state: serializeGreedyState(),
  });
});

// --- Admin Recharge to Tafran ID or UID (Strict Minimum 100,000,000 COINS) ---
app.post('/api/economy/admin/recharge', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) {
    res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة للشحن.' });
    return;
  }
  const rawTarget = normalizeDigits(String(req.body?.targetId || '').trim());
  const targetName = String(req.body?.targetName || 'عضو طفران').trim().slice(0, 60);
  const note = String(req.body?.note || 'شحن إداري فوري إلى الآيدي').trim().slice(0, 160);
  if (!rawTarget || (!isValidTafranId(rawTarget) && !/^[a-zA-Z0-9_\-]{3,128}$/.test(rawTarget))) {
    res.status(400).json({ error: 'أدخل آيدي طفران صحيحاً (مثال: طفران أو رقم الآيدي).' });
    return;
  }

  let amt: bigint;
  try {
    const rawStr = normalizeDigits(String(req.body?.amount ?? '')).replace(/[,\s_]/g, '').trim();
    if (!/^[0-9]+$/.test(rawStr)) {
      res.status(400).json({ error: 'مبلغ الشحن يجب أن يكون رقماً صحيحاً.' });
      return;
    }
    amt = BigInt(rawStr);
  } catch {
    res.status(400).json({ error: 'مبلغ الشحن غير صالح.' });
    return;
  }

  const minAllowed = parseBigIntSafe(appSettings.minRechargeAmount, 1n);
  if (amt <= 0n || amt < minAllowed) {
    res.status(400).json({ error: `الحد الأدنى للشحن هو ${minAllowed.toLocaleString('en-US')} كونز.` });
    return;
  }
  if (centralReserve < amt) {
    res.status(400).json({ error: 'رصيد الخزينة الإدارية غير كافٍ.' });
    return;
  }

  const targetUid = resolveTargetUid(rawTarget);
  const w = ensureWallet(
    targetUid,
    targetName,
    isValidTafranId(rawTarget) ? rawTarget : undefined,
    { preserveExistingName: true },
  );
  claimPendingIdWallet(w, [rawTarget, w.tafranId]);
  centralReserve -= amt;
  circulating += amt;
  w.balance += amt;
  w.totalReceived += amt;

  const tx = recordTx({
    type: 'admin_recharge',
    fromUid: 'CENTRAL_VAULT',
    fromName: `إدارة طفران (${user.email})`,
    toUid: w.uid,
    toName: `${w.displayName} (ID: ${w.tafranId})`,
    amount: amt.toString(),
    note,
  });
  saveEconomyPersistence();

  // Notify ALL live connected sessions of target client immediately!
  const deliveredLiveCount = pushWalletToUser(
    w,
    rawTarget,
    `تم شحن حسابك فوراً بمبلغ +${amt.toLocaleString('en-US')} كونز من الإدارة!`,
  );

  res.json({
    ok: true,
    deliveredLive: deliveredLiveCount > 0,
    target: {
      uid: w.uid,
      tafranId: w.tafranId,
      displayName: w.displayName,
      balance: w.balance.toString(),
      isOnline: deliveredLiveCount > 0,
    },
    transaction: tx,
    overview: {
      totalSupply: TOTAL_SUPPLY.toString(),
      centralReserve: centralReserve.toString(),
      circulating: circulating.toString(),
      treasuryFromGifts: treasuryFromGifts.toString(),
      dailyRewardAmount: Number(dailyRewardAmount),
      transferLimit: Number(transferLimit),
      minRechargeAmount: Number(MIN_RECHARGE_AMOUNT),
      transactionCount: transactions.length,
      recentTransactions: transactions.slice(0, 25),
    },
  });
});

// --- Admin Vault Settings ---
app.post('/api/economy/admin/adjust', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) {
    res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' });
    return;
  }
  const rawDaily = req.body?.dailyRewardAmount;
  const rawLimit = req.body?.transferLimit;
  if (rawDaily !== undefined) {
    const n = Number(rawDaily);
    if (Number.isInteger(n) && n >= 0 && n <= 100_000_000_000) dailyRewardAmount = BigInt(n);
  }
  if (rawLimit !== undefined) {
    const n = Number(rawLimit);
    if (Number.isInteger(n) && n >= 1000 && n <= 100_000_000_000) transferLimit = BigInt(n);
  }
  saveEconomyPersistence();
  res.json({
    ok: true,
    overview: {
      totalSupply: TOTAL_SUPPLY.toString(),
      centralReserve: centralReserve.toString(),
      circulating: circulating.toString(),
      treasuryFromGifts: treasuryFromGifts.toString(),
      dailyRewardAmount: Number(dailyRewardAmount),
      transferLimit: Number(transferLimit),
      minRechargeAmount: Number(MIN_RECHARGE_AMOUNT),
      transactionCount: transactions.length,
      recentTransactions: transactions.slice(0, 25),
    },
  });
});

// --- User VIP 1-5 Self-Purchase & Daily Bonus Claim ---
app.post('/api/vip/purchase', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (bannedUsers.has(user.uid)) {
    res.status(403).json({ error: 'تم حظر هذا الحساب مؤقتاً من قبل الإدارة.' });
    return;
  }
  const level = Math.floor(Number(req.body?.level));
  const tier = vipTiers.find((t) => t.level === level);
  if (!tier) {
    res.status(400).json({ error: 'مستوى VIP غير صالح (المتاح من 1 إلى 5 فقط).' });
    return;
  }
  const wallet = ensureWallet(user.uid, user.displayName, undefined, { isOwner: user.isAdmin });
  const cost = BigInt(tier.requiredPoints);
  if (wallet.balance < cost) {
    res.status(400).json({ error: `رصيدك غير كافٍ لتفعيل VIP ${level}. المطلوب ${cost.toLocaleString('en-US')} كونز.` });
    return;
  }

  wallet.balance -= cost;
  wallet.totalSent += cost;
  circulating = circulating >= cost ? circulating - cost : 0n;
  centralReserve += cost;

  const existing = getActiveVipOverride(user.uid);
  const baseMs =
    existing && existing.vipLevel === level && existing.expiresAt
      ? Math.max(Date.now(), new Date(existing.expiresAt).getTime())
      : Date.now();
  const expiresAt = new Date(baseMs + 30 * 24 * 60 * 60 * 1000).toISOString();
  const override: UserVipOverride = {
    vipLevel: level,
    frameId: tier.frameId,
    entranceId: tier.entranceId,
    expiresAt,
    lastDailyClaim: existing?.lastDailyClaim,
  };
  userVipOverrides.set(user.uid, override);

  recordTx({
    type: 'vip_purchase',
    fromUid: wallet.uid,
    fromName: wallet.displayName,
    toUid: 'ADMIN_RESERVE',
    toName: `تفعيل VIP ${level} (30 يوم)`,
    amount: cost.toString(),
    note: `اشتراك ${tier.nameAr} لمدة 30 يوماً`,
  });
  saveEconomyPersistence();
  savePlatformConfig();
  pushWalletToUser(wallet, undefined, `مبروك! تم تفعيل VIP ${level} لمدة 30 يوماً بنجاح!`);

  for (const c of clients.values()) {
    if (c.userId === user.uid) {
      c.vipLevel = level;
      c.frameId = tier.frameId;
      c.entranceId = tier.entranceId;
      sendJson(c.ws, {
        type: 'vip:assigned',
        vipLevel: level,
        frameId: tier.frameId,
        entranceId: tier.entranceId,
        expiresAt,
        message: `مبروك! تم تفعيل ${tier.nameAr} لمدة 30 يوماً!`,
      });
    }
  }
  broadcastGlobal({
    type: 'room:broadcast',
    event: {
      id: `vip_${Date.now()}`,
      roomId: '',
      roomTitle: 'طفران شات',
      senderName: wallet.displayName,
      message: `👑 مبروك! قام ${wallet.displayName} بتفعيل ${tier.nameAr} لمدة 30 يوماً!`,
      createdAt: new Date().toISOString(),
    },
  });

  res.json({ ok: true, wallet: serializeWallet(wallet), vipOverride: override });
});

app.post('/api/vip/daily-claim', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (bannedUsers.has(user.uid)) {
    res.status(403).json({ error: 'تم حظر هذا الحساب مؤقتاً من قبل الإدارة.' });
    return;
  }
  const ov = getActiveVipOverride(user.uid);
  if (!ov || ov.vipLevel < 1) {
    res.status(400).json({ error: 'فعّل أحد مستويات VIP (1–5) أولاً لاستلام المكافأة اليومية.' });
    return;
  }
  const tier = vipTiers.find((t) => t.level === ov.vipLevel);
  if (!tier) {
    res.status(400).json({ error: 'مستوى VIP غير صالح.' });
    return;
  }
  const today = new Date().toISOString().slice(0, 10);
  if (ov.lastDailyClaim === today) {
    res.status(400).json({ error: 'تم استلام مكافأة VIP اليومية بالفعل. عُد غداً!' });
    return;
  }
  const reward = BigInt(tier.dailyBonusCoins);
  const wallet = ensureWallet(user.uid, user.displayName, undefined, { isOwner: user.isAdmin });
  if (centralReserve >= reward) {
    centralReserve -= reward;
    circulating += reward;
  }
  wallet.balance += reward;
  wallet.totalReceived += reward;
  ov.lastDailyClaim = today;
  userVipOverrides.set(user.uid, ov);

  recordTx({
    type: 'vip_daily',
    fromUid: 'ADMIN_RESERVE',
    fromName: `مكافأة VIP ${tier.level} اليومية`,
    toUid: wallet.uid,
    toName: wallet.displayName,
    amount: reward.toString(),
    note: `عملات يومية حصرية لمستوى ${tier.nameAr}`,
  });
  saveEconomyPersistence();
  savePlatformConfig();
  pushWalletToUser(wallet, undefined, `تم استلام +${reward.toLocaleString('en-US')} كونز (مكافأة VIP ${tier.level} اليومية)!`);

  res.json({ ok: true, reward: reward.toString(), wallet: serializeWallet(wallet), vipOverride: ov });
});

// --- Admin VIP 1-5 Tier Control ---
app.post('/api/admin/vip-config', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) {
    res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' });
    return;
  }
  const level = Math.floor(Number(req.body?.level));
  const tier = vipTiers.find((t) => t.level === level);
  if (!tier) {
    res.status(404).json({ error: 'مستوى VIP غير صالح (1-5).' });
    return;
  }
  if (typeof req.body?.nameAr === 'string' && req.body.nameAr.trim()) tier.nameAr = req.body.nameAr.trim().slice(0, 60);
  if (typeof req.body?.nameEn === 'string' && req.body.nameEn.trim()) tier.nameEn = req.body.nameEn.trim().slice(0, 60);
  if (typeof req.body?.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(req.body.color)) tier.color = req.body.color;
  if (typeof req.body?.frameId === 'string') tier.frameId = req.body.frameId.slice(0, 64);
  if (typeof req.body?.entranceId === 'string') tier.entranceId = req.body.entranceId.slice(0, 64);
  if (req.body?.requiredPoints !== undefined) {
    const pts = Math.floor(Number(req.body.requiredPoints));
    if (Number.isFinite(pts) && pts >= 0) tier.requiredPoints = pts;
  }
  if (Array.isArray(req.body?.perksAr)) {
    tier.perksAr = req.body.perksAr.map((x: unknown) => String(x).trim().slice(0, 80)).filter(Boolean).slice(0, 12);
  }
  broadcastGlobal({ type: 'vip:config', tiers: vipTiers });
  res.json({ ok: true, tiers: vipTiers });
});

app.post('/api/admin/assign-vip', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) {
    res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' });
    return;
  }
  const rawTarget = String(req.body?.targetId || '').trim();
  const targetUid = resolveTargetUid(rawTarget);
  const vipLevel = Math.min(5, Math.max(0, Math.floor(Number(req.body?.vipLevel) || 0)));
  const tier = vipTiers.find((t) => t.level === vipLevel);
  const frameId = typeof req.body?.frameId === 'string' && req.body.frameId ? req.body.frameId : tier?.frameId || 'none';
  const entranceId = typeof req.body?.entranceId === 'string' && req.body.entranceId ? req.body.entranceId : tier?.entranceId || 'none';
  const customAvatarUrl = typeof req.body?.avatarUrl === 'string' ? req.body.avatarUrl.trim() : '';
  const coinsRaw = normalizeDigits(String(req.body?.coinsAmount ?? '')).replace(/[,\s_]/g, '').trim();

  if (!targetUid) {
    res.status(400).json({ error: 'يرجى إدخال الآيدي أو UID للمستخدم.' });
    return;
  }
  const expiresAt = vipLevel > 0 ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString() : undefined;
  const override: UserVipOverride = { vipLevel, frameId, entranceId, expiresAt };
  userVipOverrides.set(targetUid, override);

  if (customAvatarUrl && (/^https?:\/\//i.test(customAvatarUrl) || /^\/api\/uploads\//i.test(customAvatarUrl) || /^data:image\//i.test(customAvatarUrl))) {
    const savedAvatar = customAvatarUrl.startsWith('data:')
      ? persistDataUrlToUpload(customAvatarUrl, 'avatar')
      : customAvatarUrl;
    if (savedAvatar) userAvatarOverrides.set(targetUid, savedAvatar);
  }

  let creditedCoins = '0';
  if (/^[0-9]+$/.test(coinsRaw) && BigInt(coinsRaw) > 0n) {
    const amt = BigInt(coinsRaw);
    if (centralReserve >= amt) {
      const w = ensureWallet(targetUid, 'عضو طفران', isValidTafranId(rawTarget) ? rawTarget : undefined, { preserveExistingName: true });
      centralReserve -= amt;
      circulating += amt;
      w.balance += amt;
      w.totalReceived += amt;
      creditedCoins = amt.toString();
      recordTx({
        type: 'admin_recharge',
        fromUid: 'ADMIN_RESERVE',
        fromName: `إدارة طفران (${user.email})`,
        toUid: w.uid,
        toName: `${w.displayName} (VIP ${vipLevel})`,
        amount: amt.toString(),
        note: `منحة عملات مرافقة لترقية VIP ${vipLevel}`,
      });
      saveEconomyPersistence();
      pushWalletToUser(w, rawTarget, `تهانينا! حصلت على VIP ${vipLevel} و +${amt.toLocaleString('en-US')} كونز!`);
    }
  }
  savePlatformConfig();

  // Sync live clients immediately
  for (const c of clients.values()) {
    if (c.userId === targetUid || c.tafranId === rawTarget) {
      c.vipLevel = vipLevel;
      c.frameId = frameId;
      c.entranceId = entranceId;
      if (customAvatarUrl) c.avatarUrl = customAvatarUrl;
      sendJson(c.ws, {
        type: 'vip:assigned',
        vipLevel,
        frameId,
        entranceId,
        avatarUrl: customAvatarUrl || undefined,
        message: creditedCoins !== '0'
          ? `تمت ترقيتك إلى VIP ${vipLevel} وإضافة ${BigInt(creditedCoins).toLocaleString('en-US')} كونز!`
          : `تم تحديث مستواك إلى VIP ${vipLevel} من إدارة طفران شات!`,
      });
    }
  }
  res.json({ ok: true, targetUid, override, creditedCoins, avatarUrl: customAvatarUrl || undefined });
});

// --- Profile Display Name & Static/Animated Avatar Sync (ALL Users) ---
function sniffImageExtension(buf: Buffer): string {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return '.jpg';
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) return '.png';
  if (
    buf.length >= 6 &&
    buf[0] === 0x47 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x38 &&
    (buf[4] === 0x37 || buf[4] === 0x39) &&
    buf[5] === 0x61
  ) return '.gif';
  if (
    buf.length >= 12 &&
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) return '.webp';
  return '';
}

function broadcastGlobalAvatarAndName(userId: string, tafranId: string, displayName: string, resolvedAvatar?: string) {
  let slotsChanged = false;
  for (const list of phoneAccountSlots.values()) {
    for (const slot of list) {
      if (slot.uid === userId) {
        if (displayName.length >= 2 && slot.displayName !== displayName) {
          slot.displayName = displayName;
          slotsChanged = true;
        }
        if (resolvedAvatar !== undefined && slot.avatarUrl !== resolvedAvatar) {
          slot.avatarUrl = resolvedAvatar;
          slotsChanged = true;
        }
      }
    }
  }
  if (slotsChanged) saveAccountsState();

  let momentsChanged = false;
  for (const m of moments) {
    if (m.authorUid === userId) {
      if (displayName.length >= 2 && m.authorName !== displayName) {
        m.authorName = displayName;
        momentsChanged = true;
      }
      if (resolvedAvatar !== undefined && m.authorAvatar !== resolvedAvatar) {
        m.authorAvatar = resolvedAvatar;
        momentsChanged = true;
      }
    }
    if (Array.isArray(m.comments)) {
      for (const cm of m.comments) {
        if (cm.authorUid === userId) {
          if (displayName.length >= 2 && cm.authorName !== displayName) {
            cm.authorName = displayName;
            momentsChanged = true;
          }
          if (resolvedAvatar !== undefined && cm.authorAvatar !== resolvedAvatar) {
            cm.authorAvatar = resolvedAvatar;
            momentsChanged = true;
          }
        }
      }
    }
  }
  if (momentsChanged) saveMomentsPersistence();

  for (const c of clients.values()) {
    if (c.userId === userId) {
      if (displayName.length >= 2) c.displayName = displayName;
      if (resolvedAvatar !== undefined) c.avatarUrl = resolvedAvatar;
    }
  }
  for (const room of rooms.values()) {
    let changed = false;
    for (const m of room.members.values()) {
      if (m.userId === userId) {
        if (displayName.length >= 2) { m.displayName = displayName; changed = true; }
        if (resolvedAvatar !== undefined) { m.avatarUrl = resolvedAvatar; changed = true; }
      }
    }
    for (const s of room.seats) {
      if (s.userId === userId) {
        if (displayName.length >= 2) { s.displayName = displayName; changed = true; }
        if (resolvedAvatar !== undefined) { s.avatarUrl = resolvedAvatar; changed = true; }
      }
    }
    if (changed) broadcastToRoom(room.id, { type: 'room:updated', room: serializeRoom(room) });
  }
  if (resolvedAvatar !== undefined) {
    const payload = {
      type: 'user:avatar-updated',
      userId,
      tafranId,
      displayName,
      avatarUrl: resolvedAvatar,
    };
    for (const c of clients.values()) {
      if (c.ws.readyState === WebSocket.OPEN) {
        sendJson(c.ws, payload);
      }
    }
  }
}

app.post(
  '/api/profile/upload-avatar',
  requireAuth,
  express.raw({ type: '*/*', limit: '8mb' }),
  (req: AuthedRequest, res) => {
    const user = req.user!;
    const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (buf.length === 0) {
      res.status(400).json({ error: 'لم يتم استلام أي صورة. اختر صورة وحاول مجدداً.' });
      return;
    }
    if (buf.length > 7.5 * 1024 * 1024) {
      res.status(400).json({ error: 'حجم الصورة كبير جداً. الحد الأقصى هو 7 ميجابايت.' });
      return;
    }
    const rawMime = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
    const rawExt = path.extname(String(req.headers['x-file-name'] || '')).toLowerCase();
    if (rawMime.startsWith('video/') || ['.mp4', '.webm', '.mov', '.avi', '.mkv'].includes(rawExt)) {
      res.status(400).json({ error: 'مقاطع الفيديو غير مدعومة كصورة شخصية. يرجى اختيار صورة ثابتة أو متحركة (GIF أو WebP).' });
      return;
    }
    if (rawMime === 'image/svg+xml' || rawExt === '.svg') {
      res.status(400).json({ error: 'صيغة SVG غير مدعومة للرفع. يرجى اختيار PNG أو JPG أو GIF أو WebP.' });
      return;
    }
    const sniffedExt = sniffImageExtension(buf);
    const allowedExts = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);
    const ext =
      sniffedExt ||
      (allowedExts.has(MIME_TO_EXT[rawMime] || '') ? MIME_TO_EXT[rawMime] : '') ||
      (allowedExts.has(rawExt) ? (rawExt === '.jpeg' ? '.jpg' : rawExt) : '');
    if (!ext) {
      res.status(400).json({ error: 'صيغة الملف غير مدعومة. الصيغ المسموحة: JPG, PNG, WebP, GIF (بما في ذلك الصور المتحركة).' });
      return;
    }
    try {
      if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      const fileName = `avatar_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${ext}`;
      const fullPath = path.join(UPLOADS_DIR, fileName);
      fs.writeFileSync(fullPath, buf);
      const avatarUrl = `/api/uploads/${fileName}`;
      userAvatarOverrides.set(user.uid, avatarUrl);
      savePlatformConfig();
      const w = ensureWallet(user.uid, user.displayName, undefined, { preserveExistingName: true });
      broadcastGlobalAvatarAndName(user.uid, w.tafranId, w.displayName, avatarUrl);
      res.json({ ok: true, avatarUrl, sizeBytes: buf.length, ext });
    } catch {
      res.status(500).json({ error: 'تعذر حفظ الصورة على الخادم. حاول مرة أخرى.' });
    }
  },
);

app.post('/api/profile/update', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const newName = typeof req.body?.displayName === 'string' ? req.body.displayName.trim().slice(0, 40) : '';
  const newAvatar = typeof req.body?.avatarUrl === 'string' ? req.body.avatarUrl.trim() : undefined;

  const w = ensureWallet(user.uid, user.displayName, undefined, { preserveExistingName: true });
  if (newName.length >= 2) {
    w.displayName = newName;
    saveEconomyPersistence();
  }
  let resolvedAvatar = newAvatar;
  if (newAvatar !== undefined) {
    if (newAvatar === '') {
      // Preserve existing uploaded avatar unless explicitly reset to default
      resolvedAvatar = userAvatarOverrides.get(user.uid);
    } else if (/^\/(api\/uploads\/|default-avatar\.svg)/i.test(newAvatar) || (/^https?:\/\//i.test(newAvatar) && newAvatar.length <= 2000)) {
      userAvatarOverrides.set(user.uid, newAvatar);
      resolvedAvatar = newAvatar;
    } else if (/^data:image\/(png|jpe?g|gif|webp);base64,/i.test(newAvatar) && newAvatar.length <= 10_500_000) {
      resolvedAvatar = persistDataUrlToUpload(newAvatar, 'avatar');
      if (!resolvedAvatar) {
        res.status(400).json({ error: 'تعذر حفظ الصورة. تأكد من أن الصيغة JPG أو PNG أو GIF أو WebP وأن الحجم مناسب.' });
        return;
      }
      userAvatarOverrides.set(user.uid, resolvedAvatar);
    } else {
      res.status(400).json({ error: 'صيغة أو حجم الصورة غير مدعوم. المسموح: JPG, PNG, GIF, WebP (بحد أقصى 7 ميجابايت).' });
      return;
    }
    savePlatformConfig();
  }

  broadcastGlobalAvatarAndName(user.uid, w.tafranId, w.displayName, resolvedAvatar);
  res.json({ ok: true, displayName: w.displayName, avatarUrl: userAvatarOverrides.get(user.uid) || '' });
});

// --- Public Discover Cards (Agencies & Activities) ---
app.get('/api/discover', (_req, res) => {
  res.json({ items: discoverItems });
});

app.post('/api/admin/discover', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) { res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' }); return; }
  const kind = req.body?.kind === 'activity' ? 'activity' : 'agency';
  const title = String(req.body?.title || '').trim().slice(0, 80);
  const description = String(req.body?.description || '').trim().slice(0, 400);
  const roomId = String(req.body?.roomId || '').trim().slice(0, 120);
  const badge = String(req.body?.badge || '').trim().slice(0, 32);
  const imageUrl = String(req.body?.imageUrl || '').trim();
  if (!title) { res.status(400).json({ error: 'أدخل اسم الوكالة أو النشاط.' }); return; }
  if (imageUrl && !(/^https?:\/\//i.test(imageUrl) || /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(imageUrl)) ) {
    res.status(400).json({ error: 'رابط الصورة غير صالح.' });
    return;
  }
  if (imageUrl.length > 4_000_000) {
    res.status(400).json({ error: 'حجم الصورة كبير جداً.' });
    return;
  }
  const item: DiscoverCardItem = {
    id: String(req.body?.id || `disc_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`),
    kind,
    title,
    description,
    imageUrl,
    roomId,
    badge,
    createdAt: new Date().toISOString(),
  };
  const existingIdx = discoverItems.findIndex((x) => x.id === item.id);
  if (existingIdx >= 0) discoverItems[existingIdx] = item;
  else discoverItems.unshift(item);
  savePlatformConfig();
  broadcastGlobal({ type: 'discover:updated', items: discoverItems });
  res.json({ ok: true, item, items: discoverItems });
});

app.delete('/api/admin/discover/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) { res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' }); return; }
  const id = String(req.params.id || '');
  const idx = discoverItems.findIndex((x) => x.id === id);
  if (idx >= 0) discoverItems.splice(idx, 1);
  savePlatformConfig();
  broadcastGlobal({ type: 'discover:updated', items: discoverItems });
  res.json({ ok: true, items: discoverItems });
});

// --- Admin Custom VIP Gifts (Images / GIF / WebP — zero heavy video files) ---
app.post('/api/admin/custom-gifts', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) { res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' }); return; }
  const nameAr = String(req.body?.nameAr || '').trim().slice(0, 60);
  if (!nameAr) { res.status(400).json({ error: 'أدخل اسم الهدية.' }); return; }
  const rawPrice = normalizeDigits(String(req.body?.price || '100000')).replace(/[,\s_]/g, '').trim();
  if (!/^[0-9]+$/.test(rawPrice) || BigInt(rawPrice) <= 0n) {
    res.status(400).json({ error: 'السعر غير صالح.' });
    return;
  }
  const rawVideoUrl = String(req.body?.videoUrl || '').trim();
  let safeVideoUrl = '';
  if (rawVideoUrl) {
    // Allow short VIP video URLs: either HTTPS external video OR server-uploaded /api/uploads/vipvid_*.mp4|.webm (<=8MB)
    const okVideo =
      ((/^https:\/\//i.test(rawVideoUrl) && rawVideoUrl.length <= 600) ||
        /^\/api\/uploads\/[a-zA-Z0-9._-]+\.(mp4|webm)$/i.test(rawVideoUrl));
    if (okVideo) {
      safeVideoUrl = rawVideoUrl;
    } else {
      res.status(400).json({ error: 'رابط فيديو الـ VIP يجب أن يكون رابط https:// آمن أو ملف MP4/WebM مرفوع (≤10 ثوانٍ).' });
      return;
    }
  }
  let imageUrl = String(req.body?.imageUrl || '').trim();
  if (imageUrl) {
    const validImg =
      /^https?:\/\//i.test(imageUrl) ||
      /^\/api\/uploads\//i.test(imageUrl) ||
      /^data:image\//i.test(imageUrl);
    if (!validImg) {
      res.status(400).json({ error: 'صيغة صورة الهدية غير صالحة.' });
      return;
    }
    if (imageUrl.startsWith('data:')) {
      imageUrl = persistDataUrlToUpload(imageUrl, 'giftimg');
    }
  }
  const designedForId = normalizeDigits(String(req.body?.designedForId || '').trim()).slice(0, 24);
  const vipLevel = Math.min(5, Math.max(0, Math.floor(Number(req.body?.vipLevel) || 1)));
  const rawDays = Number(req.body?.videoDurationDays);
  const videoDurationDays: 10 | 20 | 30 = rawDays === 10 ? 10 : rawDays === 20 ? 20 : 30;
  const id = String(req.body?.id || `vip_gift_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`);
  const gift: CustomGiftConfig = {
    id,
    nameAr,
    nameEn: String(req.body?.nameEn || nameAr).trim().slice(0, 60),
    price: rawPrice,
    category: req.body?.category === 'video' || safeVideoUrl ? 'video' : 'vip',
    rarity: 'legendary',
    fullScreen: false,
    iconKey: 'crown',
    accentHex: String(req.body?.accentHex || '#D4AF37'),
    badgeLabel: safeVideoUrl ? 'VIDEO ≤10s' : (designedForId ? `ID:${designedForId}` : `VIP ${vipLevel}`),
    imageUrl: imageUrl || undefined,
    videoUrl: safeVideoUrl || undefined,
    videoDurationSec: safeVideoUrl ? Math.min(10, Math.max(1, Number(req.body?.videoDurationSec) || 10)) : undefined,
    ownerUid: user.uid,
    designedForId: designedForId || undefined,
    vipLevel,
    videoDurationDays,
    enabled: req.body?.enabled !== false,
    createdAt: new Date().toISOString(),
  };
  customGifts.set(id, gift);
  savePlatformConfig();
  recordAdminAudit(user.email, 'إنشاء هدية مخصصة', gift.nameAr, `السعر: ${rawPrice}${safeVideoUrl ? ' · فيديو ≤10 ثوانٍ' : ''}`);
  const list = getEffectiveGiftsList();
  broadcastGlobal({ type: 'gifts-config:updated', gifts: list });
  res.json({ ok: true, gift, gifts: list });
});

app.delete('/api/admin/custom-gifts/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) { res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' }); return; }
  const id = String(req.params.id || '');
  customGifts.delete(id);
  savePlatformConfig();
  const list = getEffectiveGiftsList();
  broadcastGlobal({ type: 'gifts-config:updated', gifts: list });
  res.json({ ok: true, gifts: list });
});

// --- User Custom Video Gifts (Strict <= 10 seconds, MP4/WebM <= 8 MB) ---
app.post(
  '/api/video-gifts/upload',
  requireAuth,
  express.raw({ type: '*/*', limit: '8mb' }),
  (req: AuthedRequest, res) => {
    const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (buf.length === 0) {
      res.status(400).json({ error: 'لم يتم استلام أي ملف فيديو.' });
      return;
    }
    if (buf.length > 8 * 1024 * 1024) {
      res.status(400).json({ error: 'حجم هدية الفيديو يجب ألا يتجاوز 8 ميجابايت.' });
      return;
    }
    const rawMime = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
    const rawExt = path.extname(String(req.headers['x-file-name'] || '')).toLowerCase();
    const isVideo = rawMime === 'video/mp4' || rawMime === 'video/webm' || rawExt === '.mp4' || rawExt === '.webm';
    if (!isVideo) {
      res.status(400).json({ error: 'الصيغة غير مدعومة. المسموح: MP4 أو WebM فقط.' });
      return;
    }
    const declaredDur = Number(req.headers['x-video-duration'] || 0);
    if (declaredDur > 10.2) {
      res.status(400).json({ error: 'مدة هدية الفيديو يجب ألا تتجاوز 10 ثوانٍ.' });
      return;
    }
    const ext = rawMime === 'video/webm' || rawExt === '.webm' ? '.webm' : '.mp4';
    if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    const fileName = `vgift_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${ext}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, fileName), buf);
    res.json({ ok: true, url: `/api/uploads/${fileName}`, sizeBytes: buf.length });
  },
);

app.post('/api/video-gifts', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const nameAr = String(req.body?.nameAr || '').trim().slice(0, 60);
  if (!nameAr) { res.status(400).json({ error: 'أدخل اسم هدية الفيديو.' }); return; }
  const rawPrice = normalizeDigits(String(req.body?.price || '50000')).replace(/[,\s_]/g, '').trim();
  if (!/^[0-9]+$/.test(rawPrice) || BigInt(rawPrice) <= 0n) {
    res.status(400).json({ error: 'سعر الهدية غير صالح.' });
    return;
  }
  const videoUrl = String(req.body?.videoUrl || '').trim();
  const okVideo = /^\/api\/uploads\/[a-zA-Z0-9._-]+\.(mp4|webm)$/i.test(videoUrl) || (/^https:\/\//i.test(videoUrl) && videoUrl.length <= 600);
  if (!okVideo) {
    res.status(400).json({ error: 'ارفع ملف فيديو MP4/WebM صالح أولاً.' });
    return;
  }
  const durationSec = Number(req.body?.durationSec || 0);
  if (!Number.isFinite(durationSec) || durationSec <= 0 || durationSec > 10.2) {
    res.status(400).json({ error: 'يجب ألا تتجاوز مدة هدية الفيديو 10 ثوانٍ.' });
    return;
  }
  const id = `vg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const gift: CustomGiftConfig = {
    id,
    nameAr,
    nameEn: nameAr,
    price: rawPrice,
    category: 'video',
    rarity: 'epic',
    fullScreen: false,
    iconKey: 'star',
    accentHex: '#D4AF37',
    emoji: '🎬',
    badgeLabel: `${Math.min(10, Math.max(1, Math.round(durationSec)))}s`,
    videoUrl,
    videoDurationSec: Math.min(10, Math.max(0.5, Number(durationSec.toFixed(1)))),
    ownerUid: user.uid,
    enabled: true,
    createdAt: new Date().toISOString(),
  };
  customGifts.set(id, gift);
  savePlatformConfig();
  const list = getEffectiveGiftsList();
  broadcastGlobal({ type: 'gifts-config:updated', gifts: list });
  res.json({ ok: true, gift, gifts: list });
});

app.delete('/api/video-gifts/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const id = String(req.params.id || '');
  const existing = customGifts.get(id);
  if (!existing) { res.status(404).json({ error: 'الهدية غير موجودة.' }); return; }
  if (!user.isAdmin && existing.ownerUid !== user.uid) {
    res.status(403).json({ error: 'يمكنك حذف هداياك فقط.' });
    return;
  }
  if (existing.videoUrl && existing.videoUrl.startsWith('/api/uploads/')) {
    const safeFile = path.basename(existing.videoUrl);
    const full = path.join(UPLOADS_DIR, safeFile);
    if (fs.existsSync(full)) {
      try { fs.unlinkSync(full); } catch { /* ignore */ }
    }
  }
  customGifts.delete(id);
  savePlatformConfig();
  const list = getEffectiveGiftsList();
  broadcastGlobal({ type: 'gifts-config:updated', gifts: list });
  res.json({ ok: true, gifts: list });
});

// --- Strict Friends-Only Direct Messages ---
app.get('/api/dm/list', requireAuth, (req: AuthedRequest, res) => {
  const me = req.user!;
  const myFriendsSet = userFriends.get(me.uid) || new Set<string>();
  const friends = Array.from(myFriendsSet)
    .map((fuid) => {
      const w = wallets.get(fuid);
      if (!w) return null;
      const p = getUserPresence(fuid, w.tafranId);
      return {
        uid: fuid,
        tafranId: w.tafranId,
        displayName: w.displayName,
        avatarUrl: p.avatarUrl,
        isOnline: p.isOnline,
        vipLevel: p.vipLevel,
      };
    })
    .filter(Boolean);
  const messages = dmMessages
    .filter((m) => m.senderId === me.uid || m.recipientId === me.uid)
    .slice(-150);
  res.json({ messages, friends });
});

app.get('/api/dm/can-message/:targetId', requireAuth, (req: AuthedRequest, res) => {
  const me = req.user!;
  const targetUid = resolveTargetUid(normalizeDigits(String(req.params.targetId || '').trim()));
  const myFriendsSet = userFriends.get(me.uid) || new Set<string>();
  res.json({ allowed: myFriendsSet.has(targetUid), targetUid });
});

app.post('/api/dm/send', requireAuth, (req: AuthedRequest, res) => {
  const me = req.user!;
  if (bannedUsers.has(me.uid)) { res.status(403).json({ error: 'حسابك محظور مؤقتاً من الإرسال.' }); return; }
  const rawTarget = normalizeDigits(String(req.body?.recipientId || '').trim());
  const text = String(req.body?.text || '').trim().slice(0, 1000);
  if (!rawTarget || !text) { res.status(400).json({ error: 'أدخل المستلم ونص الرسالة.' }); return; }
  const recipientUid = resolveTargetUid(rawTarget);
  if (recipientUid === me.uid) { res.status(400).json({ error: 'لا يمكنك مراسلة نفسك.' }); return; }
  if (!wallets.has(recipientUid)) { res.status(404).json({ error: 'المستخدم غير موجود.' }); return; }
  const myFriendsSet = userFriends.get(me.uid) || new Set<string>();
  if (!myFriendsSet.has(recipientUid)) {
    res.status(403).json({ error: 'لا يمكنك إرسال رسالة خاصة إلا للأصدقاء فقط! أضفه كصديق أولاً.' });
    return;
  }
  const senderWallet = wallets.get(me.uid);
  const msg: ServerDmMessage = {
    id: `dm_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    threadId: [me.uid, recipientUid].sort().join('__'),
    senderId: me.uid,
    recipientId: recipientUid,
    senderName: senderWallet?.displayName || me.displayName,
    senderAvatar: userAvatarOverrides.get(me.uid) || '',
    text,
    createdAt: new Date().toISOString(),
  };
  dmMessages.push(msg);
  if (dmMessages.length > 2000) dmMessages.splice(0, dmMessages.length - 2000);
  saveDmState();
  for (const c of clients.values()) {
    if (c.userId === recipientUid || c.userId === me.uid) {
      sendJson(c.ws, { type: 'dm:new', message: msg });
    }
  }
  res.json({ ok: true, message: msg });
});

app.delete('/api/dm/:id', requireAuth, (req: AuthedRequest, res) => {
  const me = req.user!;
  const id = String(req.params.id || '');
  const idx = dmMessages.findIndex((m) => m.id === id && (m.senderId === me.uid || m.recipientId === me.uid || me.isAdmin));
  if (idx === -1) { res.status(404).json({ error: 'الرسالة غير موجودة.' }); return; }
  dmMessages.splice(idx, 1);
  saveDmState();
  res.json({ ok: true });
});

// --- Admin Member Directory & Custom ID Editor ---
app.get('/api/admin/members', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) {
    res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' });
    return;
  }
  const onlineUids = new Set<string>();
  for (const c of clients.values()) {
    if (c.userId && !c.userId.startsWith('guest_')) onlineUids.add(c.userId);
  }
  const members = Array.from(wallets.values())
    .map((w) => {
      const ov = userVipOverrides.get(w.uid);
      return {
        uid: w.uid,
        tafranId: w.tafranId,
        displayName: w.displayName,
        balance: w.balance.toString(),
        vipLevel: ov?.vipLevel || 0,
        isOnline: onlineUids.has(w.uid),
        isPending: isPendingPlaceholderWallet(w),
        isBanned: bannedUsers.has(w.uid),
        totalSent: w.totalSent.toString(),
        totalReceived: w.totalReceived.toString(),
      };
    })
    .sort((a, b) => (BigInt(b.balance) > BigInt(a.balance) ? 1 : BigInt(b.balance) < BigInt(a.balance) ? -1 : 0));
  res.json({ members });
});

// --- Admin Exact Balance Control (Add / Deduct / Set) ---
app.post('/api/admin/balance', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) {
    res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' });
    return;
  }
  const rawTarget = normalizeDigits(String(req.body?.targetId || '').trim());
  const mode = String(req.body?.mode || 'add').trim();
  const note = String(req.body?.note || 'تعديل إداري للرصيد').trim().slice(0, 160);
  if (!rawTarget) {
    res.status(400).json({ error: 'حدد العضو أو أدخل الآيدي.' });
    return;
  }
  const rawAmount = normalizeDigits(String(req.body?.amount ?? '')).replace(/[,\s_]/g, '').trim();
  if (!/^[0-9]+$/.test(rawAmount)) {
    res.status(400).json({ error: 'المبلغ يجب أن يكون عدداً صحيحاً موجباً.' });
    return;
  }
  const amt = BigInt(rawAmount);
  const targetUid = resolveTargetUid(rawTarget);
  const w = ensureWallet(targetUid, String(req.body?.targetName || 'عضو طفران').slice(0, 60), isValidTafranId(rawTarget) ? rawTarget : undefined, { preserveExistingName: true });

  if (mode === 'add') {
    if (amt <= 0n) { res.status(400).json({ error: 'أدخل مبلغاً أكبر من صفر.' }); return; }
    if (centralReserve < amt) { res.status(400).json({ error: 'الرصيد الإداري غير كافٍ.' }); return; }
    centralReserve -= amt;
    circulating += amt;
    w.balance += amt;
    w.totalReceived += amt;
  } else if (mode === 'deduct') {
    if (amt <= 0n) { res.status(400).json({ error: 'أدخل مبلغاً أكبر من صفر.' }); return; }
    const taken = w.balance >= amt ? amt : w.balance;
    w.balance -= taken;
    centralReserve += taken;
    circulating = circulating >= taken ? circulating - taken : 0n;
  } else if (mode === 'set') {
    const prev = w.balance;
    w.balance = amt;
    if (amt > prev) {
      const diff = amt - prev;
      circulating += diff;
    } else {
      const diff = prev - amt;
      circulating = circulating >= diff ? circulating - diff : 0n;
    }
  } else {
    res.status(400).json({ error: 'نوع العملية غير صالح.' });
    return;
  }

  const tx = recordTx({
    type: 'admin_adjust',
    fromUid: mode === 'deduct' ? w.uid : 'ADMIN_RESERVE',
    fromName: mode === 'deduct' ? w.displayName : `إدارة طفران (${user.email})`,
    toUid: mode === 'deduct' ? 'ADMIN_RESERVE' : w.uid,
    toName: mode === 'deduct' ? 'الخزينة الإدارية' : `${w.displayName} (ID: ${w.tafranId})`,
    amount: amt.toString(),
    note: `${mode === 'add' ? 'إضافة رصيد' : mode === 'deduct' ? 'خصم رصيد' : 'ضبط رصيد'}: ${note}`,
  });
  saveEconomyPersistence();
  pushWalletToUser(w, rawTarget, mode === 'add' ? `تم إضافة +${amt.toLocaleString('en-US')} كونز إلى حسابك من الإدارة!` : mode === 'deduct' ? `تم خصم ${amt.toLocaleString('en-US')} كونز من حسابك بواسطة الإدارة.` : `تم تحديث رصيدك من الإدارة إلى ${w.balance.toLocaleString('en-US')} كونز.`);

  res.json({
    ok: true,
    member: { uid: w.uid, tafranId: w.tafranId, displayName: w.displayName, balance: w.balance.toString() },
    transaction: tx,
    centralReserve: centralReserve.toString(),
  });
});

// --- Admin Ban / Unban User + List Banned ---
app.get('/api/admin/bans', requireAuth, (req: AuthedRequest, res) => {
  if (!req.user!.isAdmin) { res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' }); return; }
  const list = Array.from(bannedUsers).map((uid) => {
    const w = wallets.get(uid);
    return {
      uid,
      tafranId: w?.tafranId || deriveTafranId(uid),
      displayName: w?.displayName || 'مستخدم محظور',
      balance: w?.balance?.toString() || '0',
    };
  });
  res.json({ ok: true, bans: list });
});

app.post('/api/admin/ban', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) { res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' }); return; }
  const rawTarget = String(req.body?.targetId || '').trim();
  const targetUid = resolveTargetUid(rawTarget);
  const banned = Boolean(req.body?.banned);
  if (!targetUid) { res.status(400).json({ error: 'حدد العضو.' }); return; }
  const targetWallet = wallets.get(targetUid);
  if (banned && (targetUid === user.baseUid || targetWallet?.tafranId === OWNER_CONTROL_ID)) {
    res.status(400).json({ error: 'لا يمكن حظر حساب مالك المنصة.' });
    return;
  }
  if (banned) {
    bannedUsers.add(targetUid);
    for (const c of clients.values()) {
      if (c.userId === targetUid) {
        sendJson(c.ws, { type: 'error', message: 'تم إيقاف حسابك من قِبل الإدارة.' });
        leaveCurrentRoom(c);
      }
    }
  } else {
    bannedUsers.delete(targetUid);
  }
  savePlatformConfig();
  recordAdminAudit(user.email, banned ? 'إيقاف حساب' : 'فك إيقاف حساب', targetWallet?.tafranId || targetUid, targetWallet?.displayName || targetUid);
  res.json({ ok: true, targetUid, banned });
});

// --- Admin Dynamic Gifts Config ---
app.post('/api/admin/gifts-config', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) { res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' }); return; }
  const giftId = String(req.body?.giftId || '').trim();
  if (!SERVER_GIFTS[giftId]) { res.status(404).json({ error: 'الهدية غير موجودة.' }); return; }
  const cur = giftOverrides.get(giftId) || {};
  if (typeof req.body?.nameAr === 'string' && req.body.nameAr.trim()) cur.nameAr = req.body.nameAr.trim().slice(0, 60);
  if (req.body?.price !== undefined) {
    const p = normalizeDigits(String(req.body.price)).replace(/[,\s_]/g, '').trim();
    if (/^[0-9]+$/.test(p) && BigInt(p) > 0n) cur.price = p;
  }
  if (typeof req.body?.enabled === 'boolean') cur.enabled = req.body.enabled;
  if (typeof req.body?.fullScreen === 'boolean') cur.fullScreen = req.body.fullScreen;
  giftOverrides.set(giftId, cur);
  savePlatformConfig();
  const list = getEffectiveGiftsList();
  broadcastGlobal({ type: 'gifts-config:updated', gifts: list });
  res.json({ ok: true, gifts: list });
});

// --- Admin Dynamic Games Config ---
app.post('/api/admin/games-config', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) { res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' }); return; }
  const gameId = String(req.body?.gameId || '').trim();
  const g = gameConfigs.find((x) => x.id === gameId);
  if (!g) { res.status(404).json({ error: 'اللعبة غير موجودة.' }); return; }
  if (typeof req.body?.enabled === 'boolean') g.enabled = req.body.enabled;
  if (typeof req.body?.nameAr === 'string' && req.body.nameAr.trim()) g.nameAr = req.body.nameAr.trim().slice(0, 50);
  if (req.body?.minBet !== undefined) {
    const v = normalizeDigits(String(req.body.minBet)).replace(/[,\s_]/g, '').trim();
    if (/^[0-9]+$/.test(v) && BigInt(v) > 0n) g.minBet = v;
  }
  if (req.body?.maxBet !== undefined) {
    const v = normalizeDigits(String(req.body.maxBet)).replace(/[,\s_]/g, '').trim();
    if (/^[0-9]+$/.test(v) && BigInt(v) > 0n) g.maxBet = v;
  }
  savePlatformConfig();
  recordAdminAudit(user.email, 'تعديل لعبة', g.nameAr, `min:${g.minBet} max:${g.maxBet} enabled:${g.enabled}`);
  broadcastGlobal({ type: 'games-config:updated', games: gameConfigs });
  res.json({ ok: true, games: gameConfigs });
});

app.post('/api/admin/games-config/create', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) { res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' }); return; }
  const nameAr = String(req.body?.nameAr || '').trim().slice(0, 50);
  if (nameAr.length < 2) { res.status(400).json({ error: 'أدخل اسم اللعبة (حرفان على الأقل).' }); return; }
  const rawMin = normalizeDigits(String(req.body?.minBet || '1000')).replace(/[,\s_]/g, '').trim();
  const rawMax = normalizeDigits(String(req.body?.maxBet || '500000000')).replace(/[,\s_]/g, '').trim();
  const minBet = /^[0-9]+$/.test(rawMin) && BigInt(rawMin) > 0n ? rawMin : '1000';
  const maxBet = /^[0-9]+$/.test(rawMax) && BigInt(rawMax) >= BigInt(minBet) ? rawMax : '500000000';
  const id = `custom_game_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
  const item: GameConfigItem = {
    id,
    nameAr,
    nameEn: String(req.body?.nameEn || nameAr).trim().slice(0, 50),
    descriptionAr: String(req.body?.descriptionAr || 'لعبة حصرية مضافة من لوحة تحكم طفران شات').trim().slice(0, 200),
    enabled: true,
    minBet,
    maxBet,
    accentHex: /^#[0-9a-fA-F]{6}$/.test(String(req.body?.accentHex || '')) ? String(req.body.accentHex) : '#D4AF37',
    badge: String(req.body?.badge || '×50').trim().slice(0, 12) || '×50',
  };
  gameConfigs.push(item);
  savePlatformConfig();
  recordAdminAudit(user.email, 'إضافة لعبة جديدة', item.nameAr, `min:${minBet} max:${maxBet}`);
  broadcastGlobal({ type: 'games-config:updated', games: gameConfigs });
  res.json({ ok: true, game: item, games: gameConfigs });
});

// --- Admin Rooms Management ---
app.get('/api/admin/rooms', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) { res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' }); return; }
  res.json({
    rooms: Array.from(rooms.values()).map((r) => ({
      ...serializeRoomSummary(r),
      moderatorsCount: r.moderators.size,
      bannedCount: r.bannedUsers.size,
      isPrivate: r.isPrivate,
    })),
  });
});

app.post('/api/admin/room-action', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) { res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' }); return; }
  const roomId = String(req.body?.roomId || '').trim();
  const action = String(req.body?.action || '').trim();
  const room = rooms.get(roomId);
  if (!room) { res.status(404).json({ error: 'الغرفة غير موجودة.' }); return; }
  if (action === 'lock') {
    room.isPrivate = true;
    room.seats.forEach((s) => { if (!s.userId) s.isLocked = true; });
    broadcastToRoom(roomId, { type: 'room:state', room: serializeRoom(room) });
  } else if (action === 'unlock') {
    room.isPrivate = false;
    room.seats.forEach((s) => { s.isLocked = false; });
    broadcastToRoom(roomId, { type: 'room:state', room: serializeRoom(room) });
  } else if (action === 'delete') {
    broadcastToRoom(roomId, { type: 'room:closed', roomId, message: 'تم إغلاق الغرفة من الإدارة.' });
    rooms.delete(roomId);
    broadcastGlobal({ type: 'rooms:list', rooms: Array.from(rooms.values()).map(serializeRoomSummary) });
  } else {
    res.status(400).json({ error: 'إجراء غير معروف.' });
    return;
  }
  res.json({ ok: true, action, roomId });
});

// --- Admin Full Transactions Ledger ---
app.get('/api/admin/transactions', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) { res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' }); return; }
  const typeFilter = String(req.query?.type || '').trim();
  const q = String(req.query?.q || '').trim().toLowerCase();
  let list = transactions;
  if (typeFilter && typeFilter !== 'all') list = list.filter((t) => t.type === typeFilter);
  if (q) list = list.filter((t) => `${t.fromName} ${t.toName} ${t.note} ${t.amount}`.toLowerCase().includes(q));
  res.json({ transactions: list.slice(0, 250), total: list.length });
});

// --- Admin App Settings (including Welcome Splash Image with 3s auto-dismiss) ---
app.post('/api/admin/settings', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) { res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' }); return; }
  if (typeof req.body?.noticeBanner === 'string') appSettings.noticeBanner = req.body.noticeBanner.trim().slice(0, 300);
  if (typeof req.body?.homeBannerUrl === 'string') {
    const bUrl = req.body.homeBannerUrl.trim();
    if (bUrl === '') {
      appSettings.homeBannerUrl = '';
    } else if (/^https?:\/\//i.test(bUrl) && bUrl.length <= 2000) {
      appSettings.homeBannerUrl = bUrl;
    } else if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(bUrl) && bUrl.length <= 4_500_000) {
      appSettings.homeBannerUrl = bUrl;
    } else {
      res.status(400).json({ error: 'رابط أو حجم صورة البنر غير صالح.' });
      return;
    }
  }
  if (typeof req.body?.welcomeMessage === 'string') appSettings.welcomeMessage = req.body.welcomeMessage.trim().slice(0, 300);
  if (req.body?.minRechargeAmount !== undefined) {
    const v = normalizeDigits(String(req.body.minRechargeAmount)).replace(/[,\s_]/g, '').trim();
    if (/^[0-9]+$/.test(v) && BigInt(v) >= 1n) appSettings.minRechargeAmount = v;
  }
  if (typeof req.body?.welcomeSplashUrl === 'string') {
    const url = req.body.welcomeSplashUrl.trim();
    if (url === '') {
      appSettings.welcomeSplashUrl = '';
    } else if (/^https?:\/\//i.test(url) && url.length <= 1500) {
      appSettings.welcomeSplashUrl = url;
    } else if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(url) && url.length <= 3_200_000) {
      appSettings.welcomeSplashUrl = url;
    } else {
      res.status(400).json({ error: 'رابط أو حجم صورة الترحيب غير صالح.' });
      return;
    }
  }
  if (typeof req.body?.welcomeSplashEnabled === 'boolean') {
    appSettings.welcomeSplashEnabled = req.body.welcomeSplashEnabled;
  }
  if (req.body?.welcomeSplashDurationSec !== undefined) {
    const d = Number(req.body.welcomeSplashDurationSec);
    if (Number.isFinite(d)) {
      appSettings.welcomeSplashDurationSec = Math.min(10, Math.max(1, Math.round(d)));
    }
  }
  appSettings.noTargetPolicy = true;
  appSettings.entertainmentMode = true;
  savePlatformConfig();
  broadcastGlobal({ type: 'settings:updated', settings: appSettings });
  res.json({ ok: true, settings: appSettings });
});

// --- Room Settings Update (إعدادات المجموعة) ---
app.post('/api/rooms/:roomId/settings', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const room = rooms.get(String(req.params.roomId || ''));
  if (!room) { res.status(404).json({ error: 'الغرفة غير موجودة.' }); return; }
  if (!isRoomPrivileged(room, user.uid) && !user.isAdmin) {
    res.status(403).json({ error: 'صلاحيات المالك أو المشرف مطلوبة.' });
    return;
  }
  const current = room.roomSettings || { ...DEFAULT_ROOM_SETTINGS };
  const body = req.body || {};
  if (typeof body.allowGuestMic === 'boolean') current.allowGuestMic = body.allowGuestMic;
  if (typeof body.allowGuestChat === 'boolean') current.allowGuestChat = body.allowGuestChat;
  if (typeof body.allowGuestImages === 'boolean') current.allowGuestImages = body.allowGuestImages;
  if (typeof body.ownerOnlySocialGames === 'boolean') current.ownerOnlySocialGames = body.ownerOnlySocialGames;
  if (typeof body.ownerOnlyPk === 'boolean') current.ownerOnlyPk = body.ownerOnlyPk;
  if (typeof body.ownerOnlySharedGames === 'boolean') current.ownerOnlySharedGames = body.ownerOnlySharedGames;
  room.roomSettings = current;

  if (typeof body.password === 'string') {
    const pwd = body.password.trim();
    if (!pwd) {
      room.passwordHash = null;
      appendRoomActivity(room, user.displayName, 'تم جعل الغرفة عامة بدون كلمة سر');
    } else {
      room.passwordHash = crypto.createHash('sha256').update(pwd).digest('hex');
      appendRoomActivity(room, user.displayName, 'تم تفعيل كلمة سر جديدة للغرفة');
    }
  } else {
    appendRoomActivity(room, user.displayName, 'تم تحديث صلاحيات وإعدادات الغرفة');
  }
  if (typeof body.unbanUid === 'string' && body.unbanUid) {
    room.bannedUsers.delete(body.unbanUid);
    appendRoomActivity(room, user.displayName, `تم رفع الحظر عن ${body.unbanUid}`);
  }
  if (typeof body.supportBoost === 'boolean' && body.supportBoost) {
    room.groupSupportTotal = (room.groupSupportTotal || 0) + 1;
    room.rocketProgress = Math.min(100, (room.rocketProgress || 0) + 10);
    appendRoomActivity(room, user.displayName, 'تم دعم المجموعة وزيادة شحن الصاروخ 🚀');
  }
  if (typeof body.title === 'string' && body.title.trim()) {
    room.title = body.title.trim().slice(0, 60);
    appendRoomActivity(room, user.displayName, `تم تغيير اسم الغرفة إلى «${room.title}»`);
  }
  if (typeof body.description === 'string') {
    room.description = body.description.trim().slice(0, 200);
  }
  if (typeof body.pinnedNotice === 'string') {
    room.pinnedNotice = body.pinnedNotice.trim().slice(0, 200);
    appendRoomActivity(room, user.displayName, 'تم تحديث إعلان المجموعة');
  }
  if (typeof body.autoWelcomeMessage === 'string') {
    room.autoWelcomeMessage = body.autoWelcomeMessage.trim().slice(0, 180);
    appendRoomActivity(room, user.displayName, 'تم تحديث رسالة الترحيب التلقائي');
  }
  if (typeof body.theme === 'string' && ['royal', 'palace', 'desert', 'obsidian', 'emerald', 'crimson', 'sapphire', 'gold', 'midnight'].includes(body.theme)) {
    room.theme = body.theme as ServerRoom['theme'];
    appendRoomActivity(room, user.displayName, `تم تغيير خلفية الغرفة`);
  }
  if (typeof body.customImageUrl === 'string' && body.customImageUrl.trim()) {
    const img = body.customImageUrl.trim();
    if (img.startsWith('data:image/') || img.startsWith('http://') || img.startsWith('https://') || img.startsWith('/')) {
      room.customImageUrl = img.slice(0, 1_500_000);
      appendRoomActivity(room, user.displayName, 'تم تحديث صورة الغرفة');
    }
  }
  if (typeof body.diceCount === 'number' && Number.isFinite(body.diceCount)) {
    room.diceCount = Math.min(10, Math.max(1, Math.floor(body.diceCount)));
  }
  if (typeof body.seatCount === 'number' && Number.isFinite(body.seatCount)) {
    const nextCount = Math.min(16, Math.max(8, Math.floor(body.seatCount)));
    if (nextCount !== room.seatCount) {
      if (nextCount > room.seats.length) {
        const extra = Array.from({ length: nextCount - room.seats.length }, (_, idx) => ({
          index: room.seats.length + idx,
          userId: null,
          displayName: null,
          avatarUrl: null,
          vipLevel: 0,
          level: 1,
          frameId: 'none',
          role: 'speaker' as const,
          isMuted: true,
          isLocked: false,
          isSpeaking: false,
          voiceEffect: 'normal' as const,
        }));
        room.seats.push(...extra);
      } else {
        room.seats = room.seats.slice(0, nextCount);
      }
      room.seatCount = nextCount;
      appendRoomActivity(room, user.displayName, `تم تعديل عدد المايكات إلى ${nextCount}`);
    }
  }
  saveRoomsPersistence();
  broadcastToRoom(room.id, { type: 'room:updated', room: serializeRoom(room) });
  broadcastGlobal({
    type: 'rooms:summary',
    rooms: Array.from(rooms.values()).map(serializeRoomSummary),
    onlineSockets: wss.clients.size,
  });
  res.json({ ok: true, room: serializeRoom(room) });
});

// --- Rocket Boost / Launch Action (الصاروخ داخل الغرفة) ---
app.post('/api/rooms/:roomId/rocket-launch', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const room = rooms.get(String(req.params.roomId || ''));
  if (!room) { res.status(404).json({ error: 'الغرفة غير موجودة.' }); return; }
  const boost = Math.min(25, Math.max(5, Math.floor(Number(req.body?.boost) || 10)));
  const next = (room.rocketProgress || 0) + boost;
  const launched = next >= 100;
  room.rocketProgress = launched ? 0 : next;
  appendRoomActivity(room, user.displayName, launched ? '🚀 أطلق صاروخ الغرفة بالكامل!' : `دفع الصاروخ +${boost}%`);
  saveRoomsPersistence();
  broadcastToRoom(room.id, { type: 'room:updated', room: serializeRoom(room) });
  if (launched) {
    broadcastToRoom(room.id, {
      type: 'room:rocket:launch',
      roomId: room.id,
      senderName: user.displayName,
      createdAt: new Date().toISOString(),
    });
  }
  res.json({ ok: true, rocketProgress: room.rocketProgress, launched });
});

// --- Personal Received Video Gifts (تبقى 10 / 20 / 30 يوماً ثم تختفي تلقائياً) ---
app.get('/api/gifts/videos', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  pruneExpiredVideoGifts();
  const now = Date.now();
  const items = userVideoGifts
    .filter((vg) => vg.recipientUid === user.uid && new Date(vg.expiresAt).getTime() > now)
    .sort((a, b) => new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime())
    .map((vg) => ({
      id: vg.id,
      giftId: vg.giftId,
      giftName: vg.giftName,
      videoUrl: vg.videoUrl,
      imageUrl: vg.imageUrl,
      fromName: vg.fromName,
      durationDays: vg.durationDays,
      receivedAt: vg.receivedAt,
      expiresAt: vg.expiresAt,
      remainingDays: Math.max(1, Math.ceil((new Date(vg.expiresAt).getTime() - now) / (24 * 60 * 60 * 1000))),
    }));
  res.json({ ok: true, items });
});

// --- Personal Gift History (سجل الهدية) ---
app.get('/api/gifts/history', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const items = transactions
    .filter((t) => t.type === 'gift' && (t.fromUid === user.uid || t.toUid === user.uid))
    .slice(0, 80)
    .map((t) => ({
      id: t.id,
      direction: t.fromUid === user.uid ? 'sent' : 'received',
      fromName: t.fromName,
      toName: t.toName,
      amount: t.amount,
      note: t.note || '',
      createdAt: t.createdAt,
    }));
  res.json({ ok: true, items });
});

// --- Global Broadcast (إذاعة عالمية — 2,000,000 كونز) ---
const BROADCAST_COST = 2_000_000n;
app.post('/api/room/broadcast', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (bannedUsers.has(user.uid)) { res.status(403).json({ error: 'حسابك محظور مؤقتاً.' }); return; }
  const text = String(req.body?.text || '').trim().slice(0, 100);
  const roomId = String(req.body?.roomId || '').trim();
  const roomTitle = rooms.get(roomId)?.title || '';
  if (!text) { res.status(400).json({ error: 'اكتب نص الإذاعة أولاً.' }); return; }
  const w = ensureWallet(user.uid, user.displayName);
  if (w.balance < BROADCAST_COST) {
    res.status(400).json({ error: 'رصيدك غير كافٍ (المطلوب 2,000,000 كونز).' });
    return;
  }
  w.balance -= BROADCAST_COST;
  w.totalSent += BROADCAST_COST;
  recordTx({
    type: 'gift',
    fromUid: user.uid,
    fromName: w.displayName,
    toUid: 'SYSTEM_BROADCAST',
    toName: 'إذاعة عالمية',
    amount: BROADCAST_COST.toString(),
    note: `إذاعة عالمية: ${text}`,
  });
  saveEconomyPersistence();
  pushWalletToUser(w, w.tafranId, 'تم إرسال الإذاعة العالمية بنجاح!');
  const room = rooms.get(roomId);
  if (room) {
    room.rocketProgress = Math.min(100, (room.rocketProgress || 0) + 15);
    appendRoomActivity(room, w.displayName, `أرسل إذاعة عالمية: ${text}`);
    broadcastToRoom(room.id, { type: 'room:updated', room: serializeRoom(room) });
  }
  const event = {
    id: `bc_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    senderName: w.displayName,
    senderAvatar: '',
    text,
    roomId,
    roomTitle,
    createdAt: new Date().toISOString(),
  };
  broadcastGlobal({ type: 'global:broadcast', event });
  res.json({ ok: true, event, wallet: serializeWallet(w) });
});

// --- Gather Users (تجميع المستخدمون — 20,000 كونز) ---
const GATHER_COST = 20_000n;
app.post('/api/room/gather', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (bannedUsers.has(user.uid)) { res.status(403).json({ error: 'حسابك محظور مؤقتاً.' }); return; }
  const roomId = String(req.body?.roomId || '').trim();
  const room = rooms.get(roomId);
  if (!room) { res.status(404).json({ error: 'الغرفة غير موجودة.' }); return; }
  const w = ensureWallet(user.uid, user.displayName);
  if (w.balance < GATHER_COST) {
    res.status(400).json({ error: 'رصيدك غير كافٍ (المطلوب 20,000 كونز).' });
    return;
  }
  w.balance -= GATHER_COST;
  w.totalSent += GATHER_COST;
  recordTx({
    type: 'gift',
    fromUid: user.uid,
    fromName: w.displayName,
    toUid: 'SYSTEM_GATHER',
    toName: 'تجميع المستخدمون',
    amount: GATHER_COST.toString(),
    note: `دعوة تجميع في ${room.title}`,
  });
  saveEconomyPersistence();
  pushWalletToUser(w, w.tafranId, 'تم إرسال دعوة تجميع المستخدمين!');
  appendRoomActivity(room, w.displayName, 'أرسل نداء تجميع المستخدمين للغرفة');
  room.rocketProgress = Math.min(100, (room.rocketProgress || 0) + 5);
  broadcastToRoom(room.id, { type: 'room:updated', room: serializeRoom(room) });
  const event = {
    id: `gt_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    senderName: w.displayName,
    roomId: room.id,
    roomTitle: room.title,
    createdAt: new Date().toISOString(),
  };
  broadcastGlobal({ type: 'global:gather', event });
  res.json({ ok: true, event, wallet: serializeWallet(w) });
});

// --- Lucky Bag (حقيبة الحظ: العالم / الغرفة) ---
const WORLD_BAG_AMOUNTS = new Set(['1000000', '20000000', '50000000', '100000000']);
const WORLD_BAG_COUNTS = new Set([30, 50, 70, 100]);
const ROOM_BAG_AMOUNTS = new Set(['100000', '1000000', '2000000', '3000000']);
const ROOM_BAG_COUNTS = new Set([3, 6, 10, 20]);

app.post('/api/room/lucky-bag', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (bannedUsers.has(user.uid)) { res.status(403).json({ error: 'حسابك محظور مؤقتاً.' }); return; }
  const scope: 'world' | 'room' = req.body?.scope === 'world' ? 'world' : 'room';
  const roomId = String(req.body?.roomId || '').trim();
  const rawAmt = normalizeDigits(String(req.body?.amount || '')).replace(/[,\s_]/g, '').trim();
  const count = Math.floor(Number(req.body?.count) || 0);
  const allowedAmts = scope === 'world' ? WORLD_BAG_AMOUNTS : ROOM_BAG_AMOUNTS;
  const allowedCounts = scope === 'world' ? WORLD_BAG_COUNTS : ROOM_BAG_COUNTS;
  if (!allowedAmts.has(rawAmt) || !allowedCounts.has(count)) {
    res.status(400).json({ error: 'اختر قيمة وعدد حقائب الحظ من القيم المتاحة.' });
    return;
  }
  const totalCoins = BigInt(rawAmt);
  const w = ensureWallet(user.uid, user.displayName);
  if (w.balance < totalCoins) {
    res.status(400).json({ error: 'رصيد الكونز غير كافٍ لإرسال حقيبة الحظ.' });
    return;
  }
  w.balance -= totalCoins;
  w.totalSent += totalCoins;
  recordTx({
    type: 'gift',
    fromUid: user.uid,
    fromName: w.displayName,
    toUid: scope === 'world' ? 'LUCKY_BAG_WORLD' : `LUCKY_BAG_${roomId}`,
    toName: scope === 'world' ? 'حقيبة حظ عالمية' : 'حقيبة حظ الغرفة',
    amount: totalCoins.toString(),
    note: `إرسال حقيبة حظ (${count} مستفيد)`,
  });
  saveEconomyPersistence();
  pushWalletToUser(w, w.tafranId, 'تم إرسال حقيبة الحظ بنجاح!');

  const bag: LuckyBagServerRecord = {
    id: `bag_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    scope,
    roomId,
    senderUid: user.uid,
    senderName: w.displayName,
    senderAvatar: '',
    totalCoins,
    remainingCoins: totalCoins,
    totalCount: count,
    claimedUids: new Set(),
    claims: [],
    createdAt: new Date().toISOString(),
  };
  activeLuckyBags.set(bag.id, bag);
  const serialized = serializeLuckyBag(bag);
  const room = rooms.get(roomId);
  if (room) {
    room.rocketProgress = Math.min(100, (room.rocketProgress || 0) + (scope === 'world' ? 35 : 15));
    const bagMsg: ServerChatMessage = {
      id: `msg_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      roomId: room.id,
      senderId: user.uid,
      senderName: w.displayName,
      senderVip: room.members.get(user.uid)?.vipLevel ?? 0,
      text: `🧧 أرسل حقيبة حظ ${scope === 'world' ? 'عالمية' : 'للغرفة'} بقيمة ${totalCoins.toLocaleString('en-US')} كونز (${count} فائز)!`,
      kind: 'gift',
      createdAt: new Date().toISOString(),
    };
    room.messages.push(bagMsg);
    if (room.messages.length > 150) room.messages.shift();
    appendRoomActivity(room, w.displayName, `أرسل حقيبة حظ (${totalCoins.toLocaleString('en-US')} كونز)`);
    broadcastToRoom(room.id, { type: 'room:updated', room: serializeRoom(room) });
  }
  if (scope === 'world') {
    broadcastGlobal({ type: 'lucky-bag:created', bag: serialized });
  } else if (roomId) {
    broadcastToRoom(roomId, { type: 'lucky-bag:created', bag: serialized });
  }
  res.json({ ok: true, bag: serialized, wallet: serializeWallet(w) });
});

app.post('/api/room/lucky-bag/claim', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const bagId = String(req.body?.bagId || '').trim();
  const bag = activeLuckyBags.get(bagId);
  if (!bag) { res.status(404).json({ error: 'حقيبة الحظ غير موجودة أو انتهت.' }); return; }
  if (bag.claimedUids.has(user.uid)) { res.status(400).json({ error: 'لقد حصلت على نصيبك من هذه الحقيبة بالفعل.' }); return; }
  const left = bag.totalCount - bag.claimedUids.size;
  if (left <= 0 || bag.remainingCoins <= 0n) { res.status(400).json({ error: 'انتهت جميع حصص هذه الحقيبة.' }); return; }

  let share: bigint;
  if (left === 1) {
    share = bag.remainingCoins;
  } else {
    const avg = bag.remainingCoins / BigInt(left);
    const maxRand = avg > 2n ? Number(avg > 50_000_000n ? 50_000_000n : avg) : 1;
    const jitter = maxRand > 1 ? BigInt(crypto.randomInt(Math.max(1, Math.floor(maxRand * 0.4)), Math.max(2, Math.floor(maxRand * 1.4)))) : 1n;
    const cap = bag.remainingCoins - BigInt(left - 1);
    share = jitter > cap ? cap : jitter < 1n ? 1n : jitter;
  }
  bag.remainingCoins -= share;
  bag.claimedUids.add(user.uid);
  const w = ensureWallet(user.uid, user.displayName);
  w.balance += share;
  w.totalReceived += share;
  bag.claims.push({ uid: user.uid, name: w.displayName, amount: share.toString(), createdAt: new Date().toISOString() });
  recordTx({
    type: 'game_reward',
    fromUid: bag.senderUid,
    fromName: bag.senderName,
    toUid: user.uid,
    toName: w.displayName,
    amount: share.toString(),
    note: `مكافأة حقيبة حظ من ${bag.senderName}`,
  });
  saveEconomyPersistence();
  pushWalletToUser(w, w.tafranId, `مبروك! حصلت على ${share.toLocaleString('en-US')} كونز من حقيبة الحظ 🧧`);
  const serialized = serializeLuckyBag(bag);
  if (bag.scope === 'world') {
    broadcastGlobal({ type: 'lucky-bag:updated', bag: serialized });
  } else if (bag.roomId) {
    broadcastToRoom(bag.roomId, { type: 'lucky-bag:updated', bag: serialized });
    const room = rooms.get(bag.roomId);
    if (room) broadcastToRoom(room.id, { type: 'room:updated', room: serializeRoom(room) });
  }
  res.json({ ok: true, claimed: share.toString(), bag: serialized, wallet: serializeWallet(w) });
});

app.post('/api/admin/change-id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) {
    res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة لتغيير الآيديهات.' });
    return;
  }
  const rawTarget = normalizeDigits(String(req.body?.targetId || '').trim());
  const autoGenerate = Boolean(req.body?.autoGenerate);
  const newId = autoGenerate ? generateUniqueAutoTafranId() : normalizeDigits(String(req.body?.newId || '').trim());
  if (!rawTarget) {
    res.status(400).json({ error: 'حدد العضو أو أدخل الآيدي الحالي.' });
    return;
  }
  if (!isValidTafranId(newId)) {
    res.status(400).json({ error: 'الآيدي الجديد يجب أن يكون أرقاماً فقط (من خانة واحدة إلى 12 خانة). / New ID must be digits only (1–12 digits).' });
    return;
  }

  const targetUid = resolveTargetUid(rawTarget);
  let w = wallets.get(targetUid);
  if (!w) {
    // Allow pre-assigning / changing an ID directly from the control room even if user hasn't opened wallet yet
    w = ensureWallet(targetUid, String(req.body?.targetName || 'عضو طفران').slice(0, 60), rawTarget, { preserveExistingName: true });
  }

  const existingOwner = findTafranIdOwnerCaseInsensitive(newId, w.uid);
  if (existingOwner) {
    res.status(409).json({ error: `الآيدي «${newId}» مستخدم بالفعل لعضو آخر.` });
    return;
  }

  const oldId = w.tafranId;
  if (oldId && oldId !== newId) {
    for (const [tid, uid] of Array.from(tafranIdToUid.entries())) {
      if (uid === w.uid && normalizeDigits(tid.trim()).toLowerCase() === normalizeDigits(oldId.trim()).toLowerCase()) {
        tafranIdToUid.delete(tid);
      }
    }
  }
  w.tafranId = newId;
  tafranIdToUid.set(newId, w.uid);

  // Immediately merge ANY coins previously sent to either the old ID OR the newly assigned ID!
  const claimedAmt = claimPendingIdWallet(w, [oldId, newId, rawTarget]);
  saveEconomyPersistence();

  // Notify ALL connected sessions of this member immediately (normalized match!)
  const normOld = normalizeDigits(oldId.trim()).toLowerCase();
  const normRaw = normalizeDigits(rawTarget.trim()).toLowerCase();
  for (const c of clients.values()) {
    if (c.ws.readyState !== WebSocket.OPEN) continue;
    const cTid = c.tafranId ? normalizeDigits(c.tafranId.trim()).toLowerCase() : '';
    if (c.userId === w.uid || (normOld && cTid === normOld) || (normRaw && cTid === normRaw)) {
      c.tafranId = newId;
      sendJson(c.ws, {
        type: 'id:updated',
        tafranId: newId,
        wallet: serializeWallet(w),
        message: claimedAmt > 0n
          ? `تم تغيير الآيدي الخاص بك إلى «${newId}» وإضافة +${claimedAmt.toLocaleString('en-US')} كونز معلّقة تلقائياً!`
          : `تم تغيير الآيدي الخاص بك من الإدارة إلى: ${newId}`,
      });
    }
  }

  res.json({
    ok: true,
    oldId,
    claimedPending: claimedAmt.toString(),
    member: {
      uid: w.uid,
      tafranId: w.tafranId,
      displayName: w.displayName,
      balance: w.balance.toString(),
    },
  });
});

// --- Moments (اللحظات) Persistent Store + Live API ---
interface ServerMomentComment {
  id: string;
  authorUid: string;
  authorName: string;
  authorAvatar?: string;
  text: string;
  createdAt: string;
}

interface ServerMomentPost {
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
  comments: ServerMomentComment[];
  createdAt: string;
}

const MOMENTS_STATE_FILE = path.join(GREEDY_STATE_DIR, 'moments_state.json');

const SEED_MOMENTS: ServerMomentPost[] = [
  {
    id: 'mom_welcome_tafran',
    authorUid: 'system-tafran',
    authorName: 'طفران شات',
    authorAvatar: '/default-avatar.svg',
    authorTafranId: OWNER_CONTROL_ID,
    authorVip: 10,
    text: 'أهلاً بكم في قسم الهمسة في طفران شات! أرسل همسة بـ 300,000 كونز لتصل رسالتك فوراً إلى مكان الدردشة في جميع الغرف الصوتية.',
    imageUrl: '/src/assets/images/room_oud_music_1797681184519.jpg',
    mood: 'همسة 300K',
    isWhisper: true,
    likes: [],
    comments: [],
    createdAt: new Date(Date.now() - 1000 * 60 * 35).toISOString(),
  },
  {
    id: 'mom_games_launch',
    authorUid: 'system-tafran',
    authorName: 'صالة الألعاب',
    authorAvatar: '/default-avatar.svg',
    authorTafranId: OWNER_CONTROL_ID,
    authorVip: 8,
    text: 'الآن يمكنك اللعب مباشرة من قسم الألعاب: القط الجشع (كل 20 ثانية)، سوبر كار، صندوق الغموض، الفواكه، لاكي 777، أولمبوس، صندوق الحظ، جاكبوت، حظ الجماعة، بالإضافة إلى الكيرم والدومينو والجاكرو!',
    imageUrl: '/src/assets/images/game_jackaroo_board_1797681183156.jpg',
    mood: 'فوز أسطوري',
    likes: [],
    comments: [],
    createdAt: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
  },
];

let moments: ServerMomentPost[] = [...SEED_MOMENTS];

function loadMomentsPersistence() {
  try {
    if (!fs.existsSync(MOMENTS_STATE_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(MOMENTS_STATE_FILE, 'utf-8'));
    if (Array.isArray(raw.moments) && raw.moments.length > 0) {
      moments = raw.moments.slice(0, 120);
    }
  } catch {
    // fallback to seeds
  }
}

function saveMomentsPersistence() {
  try {
    if (!fs.existsSync(GREEDY_STATE_DIR)) {
      fs.mkdirSync(GREEDY_STATE_DIR, { recursive: true });
    }
    fs.writeFileSync(MOMENTS_STATE_FILE, JSON.stringify({ moments: moments.slice(0, 120) }), 'utf-8');
  } catch {
    // ignore read-only disk
  }
}

loadMomentsPersistence();

function sanitizeMomentImage(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const s = raw.trim();
  if (!s) return undefined;
  if (s.startsWith('/src/assets/images/') || s.startsWith('/assets/')) return s.slice(0, 300);
  if (/^https:\/\//i.test(s) && s.length <= 500) return s;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(s) && s.length <= 450_000) return s;
  return undefined;
}

app.get('/api/moments', (_req, res) => {
  res.json({ moments: moments.slice(0, 80) });
});

app.post('/api/moments', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const text = String(req.body?.text || '').trim().slice(0, 600);
  const imageUrl = sanitizeMomentImage(req.body?.imageUrl);
  const mood = String(req.body?.mood || '').trim().slice(0, 32);
  if (!text && !imageUrl) {
    res.status(400).json({ error: 'اكتب نصاً أو أضف صورة لمشاركة لحظتك.' });
    return;
  }
  const w = wallets.get(user.uid);
  const ov = userVipOverrides.get(user.uid);
  const post: ServerMomentPost = {
    id: `mom_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    authorUid: user.uid,
    authorName: String(req.body?.authorName || w?.displayName || user.displayName || 'مستخدم طفران').slice(0, 60),
    authorAvatar: typeof req.body?.authorAvatar === 'string' ? req.body.authorAvatar.slice(0, 500) : '',
    authorTafranId: w?.tafranId || (user.isAdmin ? OWNER_CONTROL_ID : deriveTafranId(user.uid)),
    authorVip: ov?.vipLevel || 0,
    text,
    imageUrl,
    mood: mood || undefined,
    likes: [],
    comments: [],
    createdAt: new Date().toISOString(),
  };
  moments.unshift(post);
  if (moments.length > 120) moments.length = 120;
  saveMomentsPersistence();
  broadcastGlobal({ type: 'moment:created', moment: post });
  res.json({ ok: true, moment: post });
});

const WHISPER_COST = 300_000n;

app.post('/api/whispers', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (bannedUsers.has(user.uid)) {
    res.status(403).json({ error: 'حسابك موقوف مؤقتاً من قِبل الإدارة.' });
    return;
  }
  const text = String(req.body?.text || '').trim().slice(0, 240);
  if (!text) {
    res.status(400).json({ error: 'اكتب همستك أولاً لإرسالها إلى جميع الغرف.' });
    return;
  }
  const w = ensureWallet(user.uid, user.displayName);
  if (w.balance < WHISPER_COST) {
    res.status(400).json({ error: 'رصيد الكونز غير كافٍ — إرسال الهمسة يتطلب 300,000 كونز.' });
    return;
  }

  w.balance -= WHISPER_COST;
  w.totalSent += WHISPER_COST;
  awardXp(w, 60);
  recordTx({
    type: 'gift',
    fromUid: user.uid,
    fromName: w.displayName,
    toUid: 'WHISPER_ALL_ROOMS',
    toName: 'همسة لجميع الغرف',
    amount: WHISPER_COST.toString(),
    note: `همسة عامة (${rooms.size} غرفة): ${text.slice(0, 80)}`,
  });
  saveEconomyPersistence();
  pushWalletToUser(w, w.tafranId, 'تم خصم 300,000 كونز وإرسال همستك إلى جميع الغرف!');

  const ov = getActiveVipOverride(user.uid);
  const senderName = String(req.body?.authorName || w.displayName || user.displayName || 'مستخدم طفران').slice(0, 60);
  const senderAvatar = typeof req.body?.authorAvatar === 'string' ? req.body.authorAvatar.slice(0, 500) : '';
  const senderTafranId = w.tafranId || (user.isAdmin ? OWNER_CONTROL_ID : deriveTafranId(user.uid));
  const senderVip = ov?.vipLevel || 0;
  const nowIso = new Date().toISOString();

  const post: ServerMomentPost = {
    id: `wsp_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    authorUid: user.uid,
    authorName: senderName,
    authorAvatar: senderAvatar,
    authorTafranId: senderTafranId,
    authorVip: senderVip,
    text,
    mood: 'همسة 300K',
    isWhisper: true,
    likes: [],
    comments: [],
    createdAt: nowIso,
  };
  moments.unshift(post);
  if (moments.length > 120) moments.length = 120;
  saveMomentsPersistence();
  broadcastGlobal({ type: 'moment:created', moment: post });

  // Inject the Whisper into EVERY voice room's chat feed immediately
  const whisperChatIdBase = `whisper_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
  for (const room of rooms.values()) {
    const roomMsg: ServerChatMessage = {
      id: `${whisperChatIdBase}_${room.id}`,
      roomId: room.id,
      senderId: user.uid,
      senderName,
      senderVip,
      text: `💌 همسة عامة (300K): ${text}`,
      kind: 'whisper',
      createdAt: nowIso,
    };
    room.messages.push(roomMsg);
    if (room.messages.length > 120) {
      room.messages = room.messages.slice(-120);
    }
    broadcastToRoom(room.id, { type: 'room:chat', roomId: room.id, message: roomMsg });
  }
  saveRoomsPersistence();

  broadcastGlobal({
    type: 'whisper:new',
    whisper: {
      id: post.id,
      senderName,
      senderAvatar,
      tafranId: senderTafranId,
      text,
      createdAt: nowIso,
      roomsReached: rooms.size,
    },
  });

  res.json({
    ok: true,
    moment: post,
    wallet: serializeWallet(w),
    roomsReached: rooms.size,
  });
});

app.post('/api/moments/:id/like', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const post = moments.find((m) => m.id === req.params.id);
  if (!post) {
    res.status(404).json({ error: 'اللحظة غير موجودة.' });
    return;
  }
  const idx = post.likes.indexOf(user.uid);
  if (idx >= 0) post.likes.splice(idx, 1);
  else post.likes.push(user.uid);
  saveMomentsPersistence();
  broadcastGlobal({ type: 'moment:updated', moment: post });
  res.json({ ok: true, moment: post });
});

app.post('/api/moments/:id/comment', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const post = moments.find((m) => m.id === req.params.id);
  if (!post) {
    res.status(404).json({ error: 'اللحظة غير موجودة.' });
    return;
  }
  const text = String(req.body?.text || '').trim().slice(0, 260);
  if (!text) {
    res.status(400).json({ error: 'اكتب تعليقك أولاً.' });
    return;
  }
  const w = wallets.get(user.uid);
  const comment: ServerMomentComment = {
    id: `cmt_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    authorUid: user.uid,
    authorName: String(req.body?.authorName || w?.displayName || user.displayName || 'مستخدم طفران').slice(0, 60),
    authorAvatar: typeof req.body?.authorAvatar === 'string' ? req.body.authorAvatar.slice(0, 500) : '',
    text,
    createdAt: new Date().toISOString(),
  };
  post.comments.push(comment);
  if (post.comments.length > 80) post.comments.shift();
  saveMomentsPersistence();
  broadcastGlobal({ type: 'moment:updated', moment: post });
  res.json({ ok: true, moment: post });
});

app.delete('/api/moments/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const idx = moments.findIndex((m) => m.id === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'اللحظة غير موجودة.' });
    return;
  }
  if (moments[idx].authorUid !== user.uid && !user.isAdmin) {
    res.status(403).json({ error: 'لا يمكنك حذف هذه اللحظة.' });
    return;
  }
  const removedId = moments[idx].id;
  moments.splice(idx, 1);
  saveMomentsPersistence();
  broadcastGlobal({ type: 'moment:deleted', id: removedId });
  res.json({ ok: true, id: removedId });
});

// --- Up to 3 Accounts Per Phone/Login + Agencies + Challenges + Owner Audit/Notifications/Backup ---
interface AdminAuditEntry {
  id: string;
  actorEmail: string;
  action: string;
  target: string;
  details: string;
  createdAt: string;
}

interface AdminNotificationItem {
  id: string;
  title: string;
  body: string;
  targetUid: string; // 'ALL' for global or specific uid
  targetTafranId?: string;
  createdBy: string;
  createdAt: string;
}

interface LoanRequestRecord {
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

interface AgencyStaffMember {
  uid: string;
  tafranId: string;
  name: string;
  role: 'supervisor' | 'moderator';
  assignedAt: string;
}

interface AgencyHostMember {
  uid: string;
  tafranId: string;
  name: string;
  gender: 'male' | 'female';
  joinedAt: string;
}

interface AgencyMemberEntry {
  uid: string;
  tafranId: string;
  name: string;
  joinedAt: string;
}

interface AgencyServerRecord {
  id: string;
  name: string;
  code: string;
  description: string;
  logoUrl: string;
  ownerUid: string;
  ownerTafranId: string;
  ownerName: string;
  agentUid: string;
  agentTafranId: string;
  agentName: string;
  supervisors: AgencyStaffMember[];
  hosts: AgencyHostMember[];
  members: AgencyMemberEntry[];
  points: number;
  activityScore: number;
  achievementsCount: number;
  challengesWon: number;
  status: 'approved' | 'suspended';
  createdAt: string;
}

interface AgencyChallengeRecord {
  id: string;
  title: string;
  description: string;
  prizeCoins: string;
  targetPoints: number;
  participants: Array<{ agencyId: string; agencyName: string; score: number }>;
  status: 'active' | 'completed';
  winnerAgencyId?: string;
  winnerAgencyName?: string;
  createdBy: string;
  createdAt: string;
}

const ADMIN_OPS_FILE = path.join(GREEDY_STATE_DIR, 'admin_ops_state.json');
const AGENCIES_STATE_FILE = path.join(GREEDY_STATE_DIR, 'agencies_state.json');
const adminAuditLog: AdminAuditEntry[] = [];
const adminNotifications: AdminNotificationItem[] = [];
const loansStore: LoanRequestRecord[] = [];
const agenciesStore: AgencyServerRecord[] = [];
const agencyChallengesStore: AgencyChallengeRecord[] = [];

function loadAdminOpsAndAgencies() {
  try {
    if (fs.existsSync(ADMIN_OPS_FILE)) {
      const raw = JSON.parse(fs.readFileSync(ADMIN_OPS_FILE, 'utf-8'));
      if (Array.isArray(raw.auditLog)) adminAuditLog.splice(0, adminAuditLog.length, ...raw.auditLog.slice(0, 300));
      if (Array.isArray(raw.notifications)) adminNotifications.splice(0, adminNotifications.length, ...raw.notifications.slice(0, 150));
      if (Array.isArray(raw.loans)) loansStore.splice(0, loansStore.length, ...raw.loans.slice(0, 200));
    }
  } catch { /* ignore */ }
  try {
    if (fs.existsSync(AGENCIES_STATE_FILE)) {
      const raw = JSON.parse(fs.readFileSync(AGENCIES_STATE_FILE, 'utf-8'));
      if (Array.isArray(raw.agencies)) agenciesStore.splice(0, agenciesStore.length, ...raw.agencies);
      if (Array.isArray(raw.challenges)) agencyChallengesStore.splice(0, agencyChallengesStore.length, ...raw.challenges);
    }
  } catch { /* ignore */ }
}

function saveAdminOps() {
  try {
    if (!fs.existsSync(GREEDY_STATE_DIR)) fs.mkdirSync(GREEDY_STATE_DIR, { recursive: true });
    fs.writeFileSync(ADMIN_OPS_FILE, JSON.stringify({
      auditLog: adminAuditLog.slice(0, 300),
      notifications: adminNotifications.slice(0, 150),
      loans: loansStore.slice(0, 200),
    }), 'utf-8');
  } catch { /* ignore */ }
}

function saveAgenciesState() {
  try {
    if (!fs.existsSync(GREEDY_STATE_DIR)) fs.mkdirSync(GREEDY_STATE_DIR, { recursive: true });
    fs.writeFileSync(AGENCIES_STATE_FILE, JSON.stringify({
      agencies: agenciesStore,
      challenges: agencyChallengesStore,
    }), 'utf-8');
  } catch { /* ignore */ }
}

function recordAdminAudit(actorEmail: string, action: string, target: string, details: string) {
  adminAuditLog.unshift({
    id: `aud_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    actorEmail,
    action,
    target,
    details,
    createdAt: new Date().toISOString(),
  });
  if (adminAuditLog.length > 300) adminAuditLog.length = 300;
  saveAdminOps();
}

loadAdminOpsAndAgencies();

function serializeAgencyList() {
  return [...agenciesStore]
    .map((a) => ({
      ...a,
      rankScore: (a.activityScore || 0) + (a.points || 0) + (a.achievementsCount || 0) * 150 + (a.challengesWon || 0) * 500,
    }))
    .sort((a, b) => b.rankScore - a.rankScore);
}

function isAgencyManager(ag: AgencyServerRecord, uid: string, isAdmin: boolean): boolean {
  if (isAdmin || ag.ownerUid === uid || ag.agentUid === uid) return true;
  return ag.supervisors.some((s) => s.uid === uid);
}

// --- 3 Accounts Per Phone Endpoints ---
app.get('/api/accounts', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const list = ensureBasePhoneAccounts({ ...user, uid: user.baseUid, accountSlot: 1 });
  const enriched = list.map((slot) => {
    const w = ensureWallet(slot.uid, slot.displayName, undefined, {
      isOwner: slot.slot === 1 && user.emailVerified && user.email.toLowerCase() === ADMIN_OWNER_EMAIL.toLowerCase(),
      preserveExistingName: true,
    });
    return {
      slot: slot.slot,
      uid: slot.uid,
      tafranId: w.tafranId,
      displayName: w.displayName || slot.displayName,
      avatarUrl: userAvatarOverrides.get(slot.uid) || slot.avatarUrl || '',
      balance: w.balance.toString(),
      earningsBalance: w.earningsBalance.toString(),
      level: w.level || 1,
      xp: w.xp || 0,
      isBanned: bannedUsers.has(slot.uid),
      isPrimary: slot.slot === 1,
      createdAt: slot.createdAt,
    };
  });
  res.json({ ok: true, activeSlot: user.accountSlot, accounts: enriched, maxSlots: 3 });
});

app.post('/api/accounts/create', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const list = ensureBasePhoneAccounts({ ...user, uid: user.baseUid, accountSlot: 1 });
  if (list.length >= 3) {
    res.status(400).json({ error: 'الحد الأقصى هو 3 حسابات في نفس الجوال.' });
    return;
  }
  const takenSlots = new Set(list.map((s) => s.slot));
  const nextSlot: 2 | 3 = !takenSlots.has(2) ? 2 : 3;
  const displayName = String(req.body?.displayName || `حساب طفران ${nextSlot}`).trim().slice(0, 40) || `حساب طفران ${nextSlot}`;
  const slotUid = `${user.baseUid}__acc${nextSlot}`;
  const w = ensureWallet(slotUid, displayName, undefined, { isOwner: false });
  const entry: PhoneAccountSlot = {
    slot: nextSlot,
    uid: slotUid,
    displayName: w.displayName,
    avatarUrl: '',
    createdAt: new Date().toISOString(),
  };
  list.push(entry);
  list.sort((a, b) => a.slot - b.slot);
  phoneAccountSlots.set(user.baseUid, list);
  saveAccountsState();
  saveEconomyPersistence();
  res.json({ ok: true, createdSlot: nextSlot, account: { ...entry, tafranId: w.tafranId, balance: w.balance.toString() } });
});

app.post('/api/accounts/update', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const list = ensureBasePhoneAccounts({ ...user, uid: user.baseUid, accountSlot: 1 });
  const targetSlot = Number(req.body?.slot || user.accountSlot);
  const slotObj = list.find((s) => s.slot === targetSlot);
  if (!slotObj) { res.status(404).json({ error: 'الحساب غير موجود.' }); return; }
  const nextName = String(req.body?.displayName || '').trim().slice(0, 40);
  if (nextName.length >= 2) {
    slotObj.displayName = nextName;
    const w = ensureWallet(slotObj.uid, nextName);
    w.displayName = nextName;
    saveEconomyPersistence();
  }
  saveAccountsState();
  res.json({ ok: true, slot: slotObj });
});

app.delete('/api/accounts/:slot', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const targetSlot = Number(req.params.slot);
  if (targetSlot !== 2 && targetSlot !== 3) {
    res.status(400).json({ error: 'لا يمكن حذف الحساب الأساسي (رقم 1).' });
    return;
  }
  const list = ensureBasePhoneAccounts({ ...user, uid: user.baseUid, accountSlot: 1 });
  const filtered = list.filter((s) => s.slot !== targetSlot);
  phoneAccountSlots.set(user.baseUid, filtered);
  saveAccountsState();
  res.json({ ok: true, deletedSlot: targetSlot });
});

// --- Agencies, Hosts (Male & Female), Supervisors/Moderators, Members, Rankings & Challenges ---
app.get('/api/agencies', (_req, res) => {
  res.json({
    ok: true,
    agencies: serializeAgencyList(),
    challenges: agencyChallengesStore.slice(0, 40),
  });
});

app.post('/api/agencies/create', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (bannedUsers.has(user.uid)) { res.status(403).json({ error: 'حسابك محظور مؤقتاً.' }); return; }
  const name = String(req.body?.name || '').trim().slice(0, 60);
  const code = normalizeDigits(String(req.body?.code || '').trim()).toUpperCase().slice(0, 16) || `AG${crypto.randomInt(1000, 9999)}`;
  const description = String(req.body?.description || '').trim().slice(0, 240);
  const agentRaw = normalizeDigits(String(req.body?.agentId || '').trim());
  const ownerRaw = user.isAdmin && req.body?.ownerId ? normalizeDigits(String(req.body.ownerId).trim()) : '';

  if (name.length < 2) { res.status(400).json({ error: 'أدخل اسم الوكالة (حرفان على الأقل).' }); return; }
  if (agenciesStore.some((a) => a.code.toLowerCase() === code.toLowerCase())) {
    res.status(409).json({ error: 'كود الوكالة مستخدم مسبقاً، اختر كوداً آخر.' });
    return;
  }

  const ownerUid = ownerRaw ? resolveTargetUid(ownerRaw) : user.uid;
  const ownerWallet = ensureWallet(ownerUid, user.displayName, undefined, { preserveExistingName: true });
  const agentUid = agentRaw ? resolveTargetUid(agentRaw) : ownerUid;
  const agentWallet = ensureWallet(agentUid, ownerWallet.displayName, undefined, { preserveExistingName: true });

  const ag: AgencyServerRecord = {
    id: `ag_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    name,
    code,
    description: description || 'وكالة معتمدة في طفران شات للفعاليات والتحديات واستقطاب المضيفين.',
    logoUrl: typeof req.body?.logoUrl === 'string' && !req.body.logoUrl.startsWith('data:video/') ? req.body.logoUrl.slice(0, 500) : '',
    ownerUid: ownerWallet.uid,
    ownerTafranId: ownerWallet.tafranId,
    ownerName: ownerWallet.displayName,
    agentUid: agentWallet.uid,
    agentTafranId: agentWallet.tafranId,
    agentName: agentWallet.displayName,
    supervisors: [],
    hosts: [],
    members: [{ uid: ownerWallet.uid, tafranId: ownerWallet.tafranId, name: ownerWallet.displayName, joinedAt: new Date().toISOString() }],
    points: 100,
    activityScore: 50,
    achievementsCount: 1,
    challengesWon: 0,
    status: 'approved',
    createdAt: new Date().toISOString(),
  };
  agenciesStore.unshift(ag);
  saveAgenciesState();
  if (user.isAdmin) recordAdminAudit(user.email, 'إنشاء وكالة', ag.name, `كود: ${ag.code}`);
  res.json({ ok: true, agency: ag, agencies: serializeAgencyList() });
});

app.post('/api/agencies/:id/manage', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (bannedUsers.has(user.uid)) { res.status(403).json({ error: 'حسابك محظور مؤقتاً.' }); return; }
  const ag = agenciesStore.find((a) => a.id === req.params.id);
  if (!ag) { res.status(404).json({ error: 'الوكالة غير موجودة.' }); return; }
  const action = String(req.body?.action || '').trim();
  const targetRaw = normalizeDigits(String(req.body?.targetId || '').trim());

  if (action === 'join-member') {
    const w = ensureWallet(user.uid, user.displayName, undefined, { preserveExistingName: true });
    if (!ag.members.some((m) => m.uid === w.uid)) {
      ag.members.push({ uid: w.uid, tafranId: w.tafranId, name: w.displayName, joinedAt: new Date().toISOString() });
      ag.activityScore += 20;
      ag.points += 25;
      saveAgenciesState();
    }
    res.json({ ok: true, agency: ag, agencies: serializeAgencyList() });
    return;
  }

  if (!isAgencyManager(ag, user.uid, user.isAdmin)) {
    res.status(403).json({ error: 'صلاحيات مالك الوكالة أو الوكيل أو المشرف مطلوبة.' });
    return;
  }

  if (action === 'set-status') {
    if (!user.isAdmin) { res.status(403).json({ error: 'صلاحية مالك المنصة مطلوبة.' }); return; }
    ag.status = req.body?.status === 'suspended' ? 'suspended' : 'approved';
    recordAdminAudit(user.email, 'تعديل حالة وكالة', ag.name, ag.status);
  } else if (action === 'assign-owner') {
    if (!user.isAdmin) { res.status(403).json({ error: 'صلاحية مالك المنصة لتعيين المالك مطلوبة.' }); return; }
    const uid = resolveTargetUid(targetRaw);
    const w = ensureWallet(uid, 'مالك وكالة', isValidTafranId(targetRaw) ? targetRaw : undefined, { preserveExistingName: true });
    ag.ownerUid = w.uid; ag.ownerTafranId = w.tafranId; ag.ownerName = w.displayName;
    recordAdminAudit(user.email, 'تعيين مالك وكالة', ag.name, `${w.displayName} (${w.tafranId})`);
  } else if (action === 'assign-agent') {
    if (!user.isAdmin && ag.ownerUid !== user.uid) { res.status(403).json({ error: 'فقط مالك الوكالة أو الإدارة يعين الوكيل.' }); return; }
    const uid = resolveTargetUid(targetRaw);
    const w = ensureWallet(uid, 'وكيل وكالة', isValidTafranId(targetRaw) ? targetRaw : undefined, { preserveExistingName: true });
    ag.agentUid = w.uid; ag.agentTafranId = w.tafranId; ag.agentName = w.displayName;
    ag.activityScore += 30;
  } else if (action === 'add-supervisor') {
    const uid = resolveTargetUid(targetRaw);
    const w = ensureWallet(uid, 'مشرف وكالة', isValidTafranId(targetRaw) ? targetRaw : undefined, { preserveExistingName: true });
    const role: 'supervisor' | 'moderator' = req.body?.role === 'moderator' ? 'moderator' : 'supervisor';
    ag.supervisors = ag.supervisors.filter((s) => s.uid !== w.uid);
    ag.supervisors.push({ uid: w.uid, tafranId: w.tafranId, name: w.displayName, role, assignedAt: new Date().toISOString() });
    ag.activityScore += 20;
  } else if (action === 'remove-supervisor') {
    const uid = resolveTargetUid(targetRaw);
    ag.supervisors = ag.supervisors.filter((s) => s.uid !== uid && s.tafranId !== targetRaw);
  } else if (action === 'add-host') {
    const uid = resolveTargetUid(targetRaw);
    const w = ensureWallet(uid, 'مضيف طفران', isValidTafranId(targetRaw) ? targetRaw : undefined, { preserveExistingName: true });
    const gender: 'male' | 'female' = req.body?.gender === 'female' ? 'female' : 'male';
    ag.hosts = ag.hosts.filter((h) => h.uid !== w.uid);
    ag.hosts.push({ uid: w.uid, tafranId: w.tafranId, name: w.displayName, gender, joinedAt: new Date().toISOString() });
    ag.activityScore += 45;
    ag.points += 60;
    ag.achievementsCount = Math.max(ag.achievementsCount, 1 + Math.floor((ag.hosts.length + ag.members.length) / 3));
    awardXp(w, 40, gender === 'female' ? 'مضيفة معتمدة' : 'مضيف معتمد');
    saveEconomyPersistence();
  } else if (action === 'remove-host') {
    const uid = resolveTargetUid(targetRaw);
    ag.hosts = ag.hosts.filter((h) => h.uid !== uid && h.tafranId !== targetRaw);
  } else if (action === 'add-member') {
    const uid = resolveTargetUid(targetRaw);
    const w = ensureWallet(uid, 'عضو وكالة', isValidTafranId(targetRaw) ? targetRaw : undefined, { preserveExistingName: true });
    if (!ag.members.some((m) => m.uid === w.uid)) {
      ag.members.push({ uid: w.uid, tafranId: w.tafranId, name: w.displayName, joinedAt: new Date().toISOString() });
      ag.activityScore += 15;
      ag.points += 20;
    }
  } else if (action === 'remove-member') {
    const uid = resolveTargetUid(targetRaw);
    ag.members = ag.members.filter((m) => m.uid !== uid && m.tafranId !== targetRaw);
  } else if (action === 'log-activity') {
    const pts = Math.min(500, Math.max(10, Math.floor(Number(req.body?.points) || 50)));
    ag.activityScore += pts;
    ag.points += pts;
    ag.achievementsCount = Math.max(ag.achievementsCount, 1 + Math.floor(ag.points / 300));
  } else {
    res.status(400).json({ error: 'إجراء الوكالة غير معروف.' });
    return;
  }

  saveAgenciesState();
  res.json({ ok: true, agency: ag, agencies: serializeAgencyList() });
});

app.post('/api/agencies/challenges/create', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (bannedUsers.has(user.uid)) { res.status(403).json({ error: 'حسابك محظور.' }); return; }
  const ownsAgency = agenciesStore.some((a) => a.ownerUid === user.uid || a.agentUid === user.uid);
  if (!user.isAdmin && !ownsAgency) {
    res.status(403).json({ error: 'إنشاء تحديات الوكالات متاح لمالك المنصة أو أصحاب/وكلاء الوكالات.' });
    return;
  }
  const title = String(req.body?.title || '').trim().slice(0, 80);
  const description = String(req.body?.description || 'تحدي تنافسي بين الوكالات على جوائز الكونز والأوسمة.').trim().slice(0, 240);
  const rawPrize = normalizeDigits(String(req.body?.prizeCoins || '50000000')).replace(/[,\s_]/g, '').trim();
  const prizeCoins = /^[0-9]+$/.test(rawPrize) && BigInt(rawPrize) > 0n ? rawPrize : '50000000';
  const targetPoints = Math.max(100, Math.floor(Number(req.body?.targetPoints) || 1000));
  if (title.length < 3) { res.status(400).json({ error: 'أدخل عنوان التحدي.' }); return; }

  const ch: AgencyChallengeRecord = {
    id: `chg_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    title,
    description,
    prizeCoins,
    targetPoints,
    participants: [],
    status: 'active',
    createdBy: user.displayName,
    createdAt: new Date().toISOString(),
  };
  agencyChallengesStore.unshift(ch);
  saveAgenciesState();
  if (user.isAdmin) recordAdminAudit(user.email, 'إنشاء تحدي وكالات', ch.title, `الجائزة: ${prizeCoins}`);
  res.json({ ok: true, challenge: ch, challenges: agencyChallengesStore.slice(0, 40) });
});

app.post('/api/agencies/challenges/:id/join', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const ch = agencyChallengesStore.find((c) => c.id === req.params.id);
  if (!ch || ch.status !== 'active') { res.status(404).json({ error: 'التحدي غير متاح.' }); return; }
  const agencyId = String(req.body?.agencyId || '').trim();
  const ag = agenciesStore.find((a) => a.id === agencyId);
  if (!ag) { res.status(404).json({ error: 'الوكالة غير موجودة.' }); return; }
  if (!isAgencyManager(ag, user.uid, user.isAdmin)) {
    res.status(403).json({ error: 'فقط مالك الوكالة أو الوكيل أو المشرف يسجل في التحدي.' });
    return;
  }
  const boost = Math.min(500, Math.max(25, Math.floor(Number(req.body?.boostPoints) || 100)));
  let part = ch.participants.find((p) => p.agencyId === ag.id);
  if (!part) {
    part = { agencyId: ag.id, agencyName: ag.name, score: boost };
    ch.participants.push(part);
  } else {
    part.score += boost;
  }
  ag.activityScore += boost;
  ag.points += boost;
  saveAgenciesState();
  res.json({ ok: true, challenge: ch, agencies: serializeAgencyList(), challenges: agencyChallengesStore.slice(0, 40) });
});

app.post('/api/agencies/challenges/:id/complete', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) { res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة لحسم الجائزة.' }); return; }
  const ch = agencyChallengesStore.find((c) => c.id === req.params.id);
  if (!ch || ch.status !== 'active') { res.status(404).json({ error: 'التحدي غير متاح أو مكتمل بالفعل.' }); return; }
  const sorted = [...ch.participants].sort((a, b) => b.score - a.score);
  const top = sorted[0];
  if (!top) { res.status(400).json({ error: 'لا توجد وكالات مشاركة في هذا التحدي بعد.' }); return; }
  const winnerAg = agenciesStore.find((a) => a.id === top.agencyId);
  ch.status = 'completed';
  ch.winnerAgencyId = top.agencyId;
  ch.winnerAgencyName = top.agencyName;

  const prize = BigInt(ch.prizeCoins);
  if (winnerAg && centralReserve >= prize) {
    winnerAg.challengesWon += 1;
    winnerAg.achievementsCount += 1;
    winnerAg.points += 500;
    const ownerWallet = ensureWallet(winnerAg.ownerUid, winnerAg.ownerName, undefined, { preserveExistingName: true });
    centralReserve -= prize;
    circulating += prize;
    ownerWallet.balance += prize;
    ownerWallet.totalReceived += prize;
    awardXp(ownerWallet, 150, 'بطل تحدي الوكالات');
    recordTx({
      type: 'competition_prize',
      fromUid: 'ADMIN_RESERVE',
      fromName: 'جوائز تحدي الوكالات',
      toUid: ownerWallet.uid,
      toName: `${winnerAg.name} (${ownerWallet.displayName})`,
      amount: prize.toString(),
      note: `جائزة الفوز في تحدي: ${ch.title}`,
    });
    saveEconomyPersistence();
    pushWalletToUser(ownerWallet, ownerWallet.tafranId, `🏆 فازت وكالتك «${winnerAg.name}» بجائزة ${prize.toLocaleString('en-US')} كونز!`);
  }
  saveAgenciesState();
  recordAdminAudit(user.email, 'حسم تحدي الوكالات', ch.title, `الفائز: ${top.agencyName}`);
  res.json({ ok: true, challenge: ch, agencies: serializeAgencyList(), challenges: agencyChallengesStore.slice(0, 40) });
});

// --- Owner Audit Log, Global/Targeted Notifications & Backup/Restore ---
app.get('/api/admin/audit-log', requireAuth, (req: AuthedRequest, res) => {
  if (!req.user!.isAdmin) { res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' }); return; }
  res.json({ ok: true, logs: adminAuditLog.slice(0, 200) });
});

app.get('/api/notifications/feed', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const items = adminNotifications.filter((n) => n.targetUid === 'ALL' || n.targetUid === user.uid).slice(0, 40);
  res.json({ ok: true, notifications: items });
});

app.post('/api/admin/notifications', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) { res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' }); return; }
  const title = String(req.body?.title || '').trim().slice(0, 100);
  const body = String(req.body?.body || '').trim().slice(0, 400);
  const rawTarget = normalizeDigits(String(req.body?.targetId || '').trim());
  if (!title || !body) { res.status(400).json({ error: 'أدخل عنوان الإشعار ونصه.' }); return; }
  const targetUid = rawTarget && rawTarget.toUpperCase() !== 'ALL' ? resolveTargetUid(rawTarget) : 'ALL';
  const item: AdminNotificationItem = {
    id: `ntf_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    title,
    body,
    targetUid,
    targetTafranId: rawTarget || undefined,
    createdBy: user.displayName,
    createdAt: new Date().toISOString(),
  };
  adminNotifications.unshift(item);
  if (adminNotifications.length > 150) adminNotifications.length = 150;
  saveAdminOps();
  recordAdminAudit(user.email, 'إرسال إشعار', targetUid === 'ALL' ? 'جميع المستخدمين' : rawTarget, title);
  if (targetUid === 'ALL') {
    broadcastGlobal({ type: 'notification:new', notification: item });
  } else {
    for (const c of clients.values()) {
      if (c.userId === targetUid) sendJson(c.ws, { type: 'notification:new', notification: item });
    }
  }
  res.json({ ok: true, notification: item });
});

// --- Muflisen (مفلسن) Fast Loans: 100K | 1M | 10M | 100M + Admin Notification & ID Payout ---
const ALLOWED_LOAN_AMOUNTS = new Set(['100000', '1000000', '10000000', '100000000']);

app.post('/api/loans/request', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (bannedUsers.has(user.uid)) {
    res.status(403).json({ error: 'حسابك موقوف مؤقتاً من قِبل الإدارة.' });
    return;
  }
  const cleanAmount = normalizeDigits(String(req.body?.amount ?? '')).replace(/[,\s_]/g, '').trim();
  if (!ALLOWED_LOAN_AMOUNTS.has(cleanAmount)) {
    res.status(400).json({ error: 'مبالغ السلفة المتاحة هي: 100 ألف أو مليون أو 10 مليون أو 100 مليون فقط.' });
    return;
  }
  const existingPending = loansStore.find((l) => l.uid === user.uid && l.status === 'pending');
  if (existingPending) {
    res.status(400).json({ error: 'لديك طلب سلفة قيد المراجعة بالفعل لدى الإدارة.' });
    return;
  }

  const w = ensureWallet(user.uid, user.displayName, undefined, { preserveExistingName: true });
  const tafranId = w.tafranId || (user.isAdmin ? OWNER_CONTROL_ID : deriveTafranId(user.uid));
  const displayName = String(req.body?.displayName || w.displayName || user.displayName || 'مستخدم طفران').slice(0, 60);
  const avatarUrl = typeof req.body?.avatarUrl === 'string' ? req.body.avatarUrl.slice(0, 500) : '';

  const loan: LoanRequestRecord = {
    id: `loan_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    uid: user.uid,
    tafranId,
    displayName,
    avatarUrl,
    amount: cleanAmount,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  loansStore.unshift(loan);
  if (loansStore.length > 200) loansStore.length = 200;

  // Store an admin-targeted notification & alert all online Admin sockets immediately
  const adminNote: AdminNotificationItem = {
    id: `ntf_loan_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    title: 'طلب سلفة جديد — مفلسن',
    body: `العضو ${displayName} (ID: ${tafranId}) يطلب سلفة ${BigInt(cleanAmount).toLocaleString('en-US')} كونز`,
    targetUid: 'ADMIN_ONLY',
    targetTafranId: tafranId,
    createdBy: displayName,
    createdAt: loan.createdAt,
  };
  adminNotifications.unshift(adminNote);
  if (adminNotifications.length > 150) adminNotifications.length = 150;
  saveAdminOps();

  broadcastToAdmins({ type: 'loan:requested', loan, notification: adminNote });
  res.json({ ok: true, loan });
});

app.get('/api/loans/mine', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  res.json({
    ok: true,
    loans: loansStore.filter((l) => l.uid === user.uid).slice(0, 12),
  });
});

app.get('/api/admin/loans', requireAuth, (req: AuthedRequest, res) => {
  if (!req.user!.isAdmin) {
    res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' });
    return;
  }
  const sorted = [...loansStore].sort((a, b) => {
    if (a.status === 'pending' && b.status !== 'pending') return -1;
    if (a.status !== 'pending' && b.status === 'pending') return 1;
    return b.createdAt.localeCompare(a.createdAt);
  });
  res.json({ ok: true, loans: sorted.slice(0, 100) });
});

app.post('/api/admin/loans/:id/resolve', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) {
    res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' });
    return;
  }
  const loanId = String(req.params.id || '').trim();
  const action = String(req.body?.action || '').trim();
  if (action !== 'approve' && action !== 'reject') {
    res.status(400).json({ error: 'إجراء غير صالح.' });
    return;
  }
  const loan = loansStore.find((l) => l.id === loanId);
  if (!loan) {
    res.status(404).json({ error: 'طلب السلفة غير موجود.' });
    return;
  }
  if (loan.status !== 'pending') {
    res.status(400).json({ error: 'تم البت في هذا الطلب مسبقاً.' });
    return;
  }

  const nowIso = new Date().toISOString();
  if (action === 'reject') {
    loan.status = 'rejected';
    loan.resolvedBy = user.email;
    loan.resolvedAt = nowIso;
    saveAdminOps();
    recordAdminAudit(user.email, 'رفض طلب سلفة', `${loan.displayName} (ID: ${loan.tafranId})`, `${loan.amount} كونز`);
    const rejNotif: AdminNotificationItem = {
      id: `ntf_lrej_${Date.now()}`,
      title: 'تحديث طلب السلفة — مفلسن',
      body: `تم الاعتذار عن طلب السلفة (${BigInt(loan.amount).toLocaleString('en-US')} كونز).`,
      targetUid: loan.uid,
      targetTafranId: loan.tafranId,
      createdBy: 'إدارة طفران',
      createdAt: nowIso,
    };
    for (const c of clients.values()) {
      if (c.userId === loan.uid || (loan.tafranId && c.tafranId === loan.tafranId)) {
        sendJson(c.ws, { type: 'loan:resolved', loan });
        sendJson(c.ws, { type: 'notification:new', notification: rejNotif });
      }
    }
    res.json({ ok: true, loan });
    return;
  }

  const amt = BigInt(loan.amount);
  if (centralReserve < amt) {
    res.status(400).json({ error: 'رصيد الخزينة الإدارية غير كافٍ لإرسال السلفة.' });
    return;
  }

  const targetUid = resolveTargetUid(loan.tafranId || loan.uid);
  const w = ensureWallet(targetUid, loan.displayName, loan.tafranId, { preserveExistingName: true });
  centralReserve -= amt;
  circulating += amt;
  w.balance += amt;
  w.totalReceived += amt;

  recordTx({
    type: 'admin_recharge',
    fromUid: 'ADMIN_RESERVE',
    fromName: `سلفة إدارة طفران (${user.email})`,
    toUid: w.uid,
    toName: `${w.displayName} (ID: ${w.tafranId})`,
    amount: amt.toString(),
    note: `سلفة مفلسن مرسلة عبر الآيدي ${w.tafranId}`,
  });
  saveEconomyPersistence();

  loan.status = 'approved';
  loan.resolvedBy = user.email;
  loan.resolvedAt = nowIso;
  const appNotif: AdminNotificationItem = {
    id: `ntf_lapp_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    title: 'تم إرسال السلفة عبر الآيدي! 💰',
    body: `تم إرسال سلفة +${amt.toLocaleString('en-US')} كونز إلى حسابك (ID: ${w.tafranId}).`,
    targetUid: w.uid,
    targetTafranId: w.tafranId,
    createdBy: 'إدارة طفران',
    createdAt: nowIso,
  };
  adminNotifications.unshift(appNotif);
  if (adminNotifications.length > 150) adminNotifications.length = 150;
  saveAdminOps();
  recordAdminAudit(user.email, 'إرسال سلفة عبر الآيدي', `${w.displayName} (ID: ${w.tafranId})`, `+${amt.toLocaleString('en-US')} كونز`);

  pushWalletToUser(w, w.tafranId, `💰 تمت الموافقة على سلفتك وإرسال +${amt.toLocaleString('en-US')} كونز إلى آيديك (${w.tafranId})!`);
  for (const c of clients.values()) {
    if (c.userId === w.uid || c.userId === loan.uid || (w.tafranId && c.tafranId === w.tafranId)) {
      sendJson(c.ws, { type: 'loan:resolved', loan });
      sendJson(c.ws, { type: 'notification:new', notification: appNotif });
    }
  }

  res.json({ ok: true, loan, centralReserve: centralReserve.toString() });
});

app.get('/api/admin/backup', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) { res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' }); return; }
  const readJson = (f: string) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf-8')) : null);
  recordAdminAudit(user.email, 'تصدير نسخة احتياطية', 'كامل المنصة', 'JSON');
  res.json({
    ok: true,
    exportedAt: new Date().toISOString(),
    backup: {
      economy: readJson(ECONOMY_STATE_FILE),
      platformConfig: readJson(PLATFORM_CONFIG_FILE),
      agencies: readJson(AGENCIES_STATE_FILE),
      accounts: readJson(ACCOUNTS_STATE_FILE),
    },
  });
});

app.post('/api/admin/backup/restore', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) { res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' }); return; }
  const backup = req.body?.backup;
  if (!backup || typeof backup !== 'object') { res.status(400).json({ error: 'ملف النسخة الاحتياطية غير صالح.' }); return; }
  if (backup.platformConfig && typeof backup.platformConfig === 'object') {
    fs.writeFileSync(PLATFORM_CONFIG_FILE, JSON.stringify(backup.platformConfig), 'utf-8');
    loadPlatformConfig();
    broadcastGlobal({ type: 'gifts-config:updated', gifts: getEffectiveGiftsList() });
    broadcastGlobal({ type: 'games-config:updated', games: gameConfigs });
    broadcastGlobal({ type: 'settings:updated', settings: appSettings });
  }
  if (backup.agencies && typeof backup.agencies === 'object') {
    fs.writeFileSync(AGENCIES_STATE_FILE, JSON.stringify(backup.agencies), 'utf-8');
    loadAdminOpsAndAgencies();
  }
  recordAdminAudit(user.email, 'استعادة نسخة احتياطية', 'إعدادات والوكالات', new Date().toISOString());
  res.json({ ok: true, message: 'تمت استعادة الإعدادات والوكالات بنجاح.' });
});

// --- Persistent Cloud Music Studio Tracks (tied to user account forever until deleted) ---
interface SavedMusicTrack {
  id: string;
  uid: string;
  name: string;
  url: string;
  createdAt: string;
}

const MUSIC_TRACKS_FILE = path.join(GREEDY_STATE_DIR, 'music_tracks.json');
let savedMusicTracks: SavedMusicTrack[] = [];
try {
  if (fs.existsSync(MUSIC_TRACKS_FILE)) {
    const raw = JSON.parse(fs.readFileSync(MUSIC_TRACKS_FILE, 'utf-8'));
    if (Array.isArray(raw)) savedMusicTracks = raw;
  }
} catch {
  savedMusicTracks = [];
}

function saveMusicTracks() {
  try {
    if (!fs.existsSync(GREEDY_STATE_DIR)) fs.mkdirSync(GREEDY_STATE_DIR, { recursive: true });
    fs.writeFileSync(MUSIC_TRACKS_FILE, JSON.stringify(savedMusicTracks, null, 2));
  } catch {
    // ignore fs error
  }
}

app.get('/api/music/tracks', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const tracks = savedMusicTracks.filter((t) => t.uid === user.uid);
  res.json({ tracks });
});

app.post('/api/music/tracks', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const name = String(req.body?.name || '').trim().slice(0, 80);
  const rawUrl = String(req.body?.url || '').trim();
  if (!name || !rawUrl) {
    res.status(400).json({ error: 'أدخل اسم الأغنية والرابط الصوتي.' });
    return;
  }
  const safeUrl =
    /^https?:\/\//i.test(rawUrl) || /^\/api\/uploads\//i.test(rawUrl)
      ? rawUrl.slice(0, 700)
      : '';
  if (!safeUrl) {
    res.status(400).json({ error: 'رابط الصوت غير صالح. استخدم رابط https:// مباشر (MP3/OGG/M4A).' });
    return;
  }
  const track: SavedMusicTrack = {
    id: `trk_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    uid: user.uid,
    name,
    url: safeUrl,
    createdAt: new Date().toISOString(),
  };
  savedMusicTracks.unshift(track);
  if (savedMusicTracks.length > 2000) savedMusicTracks.length = 2000;
  saveMusicTracks();
  res.json({ ok: true, track, tracks: savedMusicTracks.filter((t) => t.uid === user.uid) });
});

app.delete('/api/music/tracks/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const id = String(req.params.id || '');
  const idx = savedMusicTracks.findIndex((t) => t.id === id && (t.uid === user.uid || user.isAdmin));
  if (idx === -1) {
    res.status(404).json({ error: 'الأغنية غير موجودة.' });
    return;
  }
  savedMusicTracks.splice(idx, 1);
  saveMusicTracks();
  res.json({ ok: true, tracks: savedMusicTracks.filter((t) => t.uid === user.uid) });
});

// --- Custom Entrances & Custom Frames Assigned by Numeric ID (Admin-controlled, duration in days) ---
interface CustomCosmeticAssignment {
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

const CUSTOM_COSMETICS_FILE = path.join(GREEDY_STATE_DIR, 'custom_cosmetics.json');
let customCosmetics: CustomCosmeticAssignment[] = [];
try {
  if (fs.existsSync(CUSTOM_COSMETICS_FILE)) {
    const raw = JSON.parse(fs.readFileSync(CUSTOM_COSMETICS_FILE, 'utf-8'));
    if (Array.isArray(raw)) customCosmetics = raw;
  }
} catch {
  customCosmetics = [];
}

function saveCustomCosmetics() {
  try {
    if (!fs.existsSync(GREEDY_STATE_DIR)) fs.mkdirSync(GREEDY_STATE_DIR, { recursive: true });
    fs.writeFileSync(CUSTOM_COSMETICS_FILE, JSON.stringify(customCosmetics, null, 2));
  } catch {
    // ignore fs error
  }
}

function activeCustomCosmetics(): CustomCosmeticAssignment[] {
  const now = Date.now();
  return customCosmetics.filter((c) => new Date(c.expiresAt).getTime() > now);
}

app.get('/api/cosmetics/custom', (_req, res) => {
  res.json({ items: activeCustomCosmetics() });
});

app.get('/api/cosmetics/custom/:targetId', (req, res) => {
  const tid = normalizeDigits(String(req.params.targetId || '').trim()).toLowerCase();
  const active = activeCustomCosmetics().filter((c) => normalizeDigits(c.targetId).toLowerCase() === tid);
  const entrance = active.find((c) => c.kind === 'entrance') || null;
  const frame = active.find((c) => c.kind === 'frame') || null;
  res.json({ entrance, frame, items: active });
});

app.post('/api/admin/custom-cosmetics', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) {
    res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' });
    return;
  }
  const kind: 'entrance' | 'frame' = req.body?.kind === 'frame' ? 'frame' : 'entrance';
  const targetId = normalizeDigits(String(req.body?.targetId || '').trim()).slice(0, 24);
  const name = String(req.body?.name || '').trim().slice(0, 60);
  if (!targetId || !name) {
    res.status(400).json({ error: 'أدخل الآيدي واسم التصميم.' });
    return;
  }
  const rawDays = Math.floor(Number(req.body?.durationDays) || 30);
  const durationDays = Math.max(1, Math.min(3650, rawDays));
  let mediaUrl = String(req.body?.mediaUrl || '').trim();
  if (mediaUrl) {
    const validMedia =
      /^https:\/\//i.test(mediaUrl) ||
      /^\/api\/uploads\//i.test(mediaUrl) ||
      /^data:image\//i.test(mediaUrl);
    if (!validMedia) {
      res.status(400).json({ error: 'رابط الصورة أو الفيديو يجب أن يكون https:// آمن أو صورة مرفوعة.' });
      return;
    }
    if (mediaUrl.startsWith('data:image/')) {
      mediaUrl = persistDataUrlToUpload(mediaUrl, kind === 'frame' ? 'cframe' : 'centr');
    }
  }
  const borderColor = /^#[0-9a-fA-F]{6}$/.test(String(req.body?.borderColor || '')) ? String(req.body.borderColor) : '#FDE68A';
  const glowColor = /^#[0-9a-fA-F]{6}$/.test(String(req.body?.glowColor || '')) ? String(req.body.glowColor) : '#D4AF37';
  const now = new Date();
  const expiresAt = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000).toISOString();

  // Replace existing active item of same kind for same targetId so edits/renewals stay clean
  customCosmetics = customCosmetics.filter(
    (c) => !(c.kind === kind && normalizeDigits(c.targetId).toLowerCase() === targetId.toLowerCase()),
  );
  const item: CustomCosmeticAssignment = {
    id: `ccos_${kind}_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    kind,
    targetId,
    name,
    mediaUrl: mediaUrl || undefined,
    borderColor,
    glowColor,
    durationDays,
    createdAt: now.toISOString(),
    expiresAt,
  };
  customCosmetics.unshift(item);
  saveCustomCosmetics();
  recordAdminAudit(
    user.email,
    kind === 'frame' ? 'تصميم إطار مخصص بالآيدي' : 'تصميم دخولية مخصصة بالآيدي',
    `ID: ${targetId}`,
    `${name} · ${durationDays} يوم`,
  );
  broadcastGlobal({ type: 'cosmetics:updated', item });
  res.json({ ok: true, item, items: activeCustomCosmetics() });
});

app.delete('/api/admin/custom-cosmetics/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) {
    res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة.' });
    return;
  }
  const id = String(req.params.id || '');
  customCosmetics = customCosmetics.filter((c) => c.id !== id);
  saveCustomCosmetics();
  broadcastGlobal({ type: 'cosmetics:updated', deletedId: id });
  res.json({ ok: true, items: activeCustomCosmetics() });
});

// --- Voice ICE / STUN / TURN Configuration ---
app.get('/api/voice/ice-config', (_req, res) => {
  const iceServers: Array<{ urls: string | string[]; username?: string; credential?: string }> = [
    {
      urls: [
        'stun:stun.l.google.com:19302',
        'stun:stun1.l.google.com:19302',
        'stun:stun2.l.google.com:19302',
        'stun:stun3.l.google.com:19302',
        'stun:stun.cloudflare.com:3478',
      ],
    },
  ];
  const turnUrl = (process.env.TURN_URL || '').trim();
  const turnUser = (process.env.TURN_USERNAME || '').trim();
  const turnCred = (process.env.TURN_CREDENTIAL || '').trim();
  if (turnUrl) {
    iceServers.push({
      urls: turnUrl.split(',').map((u) => u.trim()).filter(Boolean),
      ...(turnUser ? { username: turnUser } : {}),
      ...(turnCred ? { credential: turnCred } : {}),
    });
  }
  res.json({ iceServers });
});

// --- Persistent Super Admin System (Separate from Owner) + 100T Isolated Wallet + Immutable Owner Audit Log ---
const SUPER_ADMIN_INITIAL_BALANCE = 100_000_000_000_000n;
const SUPER_ADMIN_STATE_FILE = path.join(GREEDY_STATE_DIR, 'super_admins_state.json');

interface ServerSuperAdminPerms {
  addCoins: boolean;
  manageBanners: boolean;
  banUsers: boolean;
  phoneBan: boolean;
  unbanUsers: boolean;
  changeIds: boolean;
  sendGifts: boolean;
  manageEvents: boolean;
}

interface ServerSuperAdminRecord {
  uid: string;
  tafranId: string;
  displayName: string;
  avatarUrl?: string;
  adminBalance: string; // isolated 100T wallet string
  permissions: ServerSuperAdminPerms;
  suspended: boolean;
  promotedBy: string;
  promotedAt: string;
  updatedAt: string;
}

interface ServerSuperAdminAuditEntry {
  id: string;
  actorUid: string;
  actorTafranId: string;
  actorName: string;
  action: string;
  target: string;
  details: string;
  createdAt: string;
}

const superAdmins = new Map<string, ServerSuperAdminRecord>();
const superAdminAuditLog: ServerSuperAdminAuditEntry[] = [];
const phoneBannedUsers = new Set<string>();

function defaultSuperAdminPerms(): ServerSuperAdminPerms {
  return {
    addCoins: true,
    manageBanners: true,
    banUsers: true,
    phoneBan: false,
    unbanUsers: true,
    changeIds: true,
    sendGifts: true,
    manageEvents: true,
  };
}

function findSuperAdminRecord(uid: string, tafranId?: string): ServerSuperAdminRecord | undefined {
  if (uid) {
    const direct = superAdmins.get(uid);
    if (direct) return direct;
  }
  const normalizedId = String(tafranId || wallets.get(uid)?.tafranId || '').trim().toUpperCase();
  if (normalizedId) {
    for (const rec of superAdmins.values()) {
      if (String(rec.tafranId || '').trim().toUpperCase() === normalizedId) {
        return rec;
      }
    }
  }
  return undefined;
}

function isSuperAdminActive(uid: string, tafranId?: string): boolean {
  const rec = findSuperAdminRecord(uid, tafranId);
  return Boolean(rec && !rec.suspended);
}

function loadSuperAdminsState() {
  try {
    if (!fs.existsSync(SUPER_ADMIN_STATE_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(SUPER_ADMIN_STATE_FILE, 'utf-8'));
    if (Array.isArray(raw?.superAdmins)) {
      for (const r of raw.superAdmins) {
        if (r && typeof r.uid === 'string' && r.uid) {
          superAdmins.set(r.uid, {
            uid: r.uid,
            tafranId: String(r.tafranId || ''),
            displayName: String(r.displayName || 'سوبر أدمن'),
            avatarUrl: typeof r.avatarUrl === 'string' ? r.avatarUrl : undefined,
            adminBalance: /^[0-9]+$/.test(String(r.adminBalance || '')) ? String(r.adminBalance) : SUPER_ADMIN_INITIAL_BALANCE.toString(),
            permissions: { ...defaultSuperAdminPerms(), ...(r.permissions || {}) },
            suspended: Boolean(r.suspended),
            promotedBy: String(r.promotedBy || ADMIN_OWNER_EMAIL),
            promotedAt: String(r.promotedAt || new Date().toISOString()),
            updatedAt: String(r.updatedAt || new Date().toISOString()),
          });
        }
      }
    }
    if (Array.isArray(raw?.auditLog)) {
      superAdminAuditLog.length = 0;
      for (const a of raw.auditLog.slice(0, 1000)) {
        if (a && a.id && a.action) superAdminAuditLog.push(a as ServerSuperAdminAuditEntry);
      }
    }
    if (Array.isArray(raw?.phoneBannedUsers)) {
      for (const u of raw.phoneBannedUsers) {
        if (typeof u === 'string' && u) phoneBannedUsers.add(u);
      }
    }
  } catch {
    // ignore corrupt file
  }
}

function saveSuperAdminsState() {
  try {
    fs.mkdirSync(GREEDY_STATE_DIR, { recursive: true });
    fs.writeFileSync(
      SUPER_ADMIN_STATE_FILE,
      JSON.stringify(
        {
          superAdmins: Array.from(superAdmins.values()),
          auditLog: superAdminAuditLog.slice(0, 1000),
          phoneBannedUsers: Array.from(phoneBannedUsers),
        },
        null,
        2,
      ),
      'utf-8',
    );
  } catch {
    // ignore write failure
  }
}

function recordSuperAdminAudit(actor: { uid: string; tafranId: string; displayName: string }, action: string, target: string, details: string) {
  superAdminAuditLog.unshift({
    id: `saud_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    actorUid: actor.uid,
    actorTafranId: actor.tafranId,
    actorName: actor.displayName,
    action,
    target,
    details,
    createdAt: new Date().toISOString(),
  });
  if (superAdminAuditLog.length > 1000) superAdminAuditLog.length = 1000;
  saveSuperAdminsState();
}

function hydrateSuperAdminsFromPayload(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as { superAdmins?: unknown; phoneBannedUsers?: unknown };
  let changed = false;
  if (Array.isArray(obj.superAdmins)) {
    const incomingIds = new Set<string>();
    for (const r of obj.superAdmins) {
      if (!r || typeof r !== 'object') continue;
      const rec = r as Record<string, unknown>;
      const uid = typeof rec.uid === 'string' ? rec.uid.trim() : '';
      if (!uid) continue;
      incomingIds.add(uid);
      const existing = superAdmins.get(uid);
      const incomingUpdated = String(rec.updatedAt || '');
      const shouldReplace = !existing || (incomingUpdated && incomingUpdated >= existing.updatedAt);
      if (shouldReplace) {
        superAdmins.set(uid, {
          uid,
          tafranId: String(rec.tafranId || existing?.tafranId || ''),
          displayName: String(rec.displayName || existing?.displayName || 'سوبر أدمن'),
          avatarUrl: typeof rec.avatarUrl === 'string' ? rec.avatarUrl : existing?.avatarUrl,
          adminBalance: /^[0-9]+$/.test(String(rec.adminBalance || ''))
            ? String(rec.adminBalance)
            : existing?.adminBalance || SUPER_ADMIN_INITIAL_BALANCE.toString(),
          permissions: { ...defaultSuperAdminPerms(), ...((rec.permissions as Partial<ServerSuperAdminPerms>) || {}) },
          suspended: Boolean(rec.suspended),
          promotedBy: String(rec.promotedBy || ADMIN_OWNER_EMAIL),
          promotedAt: String(rec.promotedAt || existing?.promotedAt || new Date().toISOString()),
          updatedAt: incomingUpdated || new Date().toISOString(),
        });
        changed = true;
      }
    }
    if (changed) saveSuperAdminsState();
  }
  if (Array.isArray(obj.phoneBannedUsers)) {
    for (const u of obj.phoneBannedUsers) {
      if (typeof u === 'string' && u && !phoneBannedUsers.has(u)) {
        phoneBannedUsers.add(u);
        changed = true;
      }
    }
    if (changed) saveSuperAdminsState();
  }
  return changed;
}

async function ensureSuperAdminsHydrated(idToken: string) {
  if (!idToken) return;
  try {
    const doc = await fetchFirestoreDocWithToken('appConfig', 'superAdmins', idToken);
    if (doc && typeof doc.payloadJson === 'string') {
      const parsed = JSON.parse(doc.payloadJson);
      hydrateSuperAdminsFromPayload(parsed);
    }
  } catch {
    // non-fatal hydration fallback
  }
}

loadSuperAdminsState();

// Owner-only: list all super admins
app.get('/api/owner/super-admins', requireAuth, (req: AuthedRequest, res) => {
  if (!req.user!.isAdmin) {
    res.status(403).json({ error: 'هذا القسم خاص بمالك التطبيق فقط.' });
    return;
  }
  res.json({
    ok: true,
    superAdmins: Array.from(superAdmins.values()),
    phoneBannedCount: phoneBannedUsers.size,
  });
});

// Owner-only: promote user by alphanumeric Tafran ID to Super Admin with 100T isolated admin wallet
app.post('/api/owner/super-admins/promote', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) {
    res.status(403).json({ error: 'صلاحية مالك التطبيق فقط مطلوبة.' });
    return;
  }
  const rawId = normalizeDigits(String(req.body?.targetId || '').trim());
  const providedTargetUid = typeof req.body?.targetUid === 'string' ? req.body.targetUid.trim() : '';
  const providedDisplayName = typeof req.body?.targetDisplayName === 'string' ? req.body.targetDisplayName.trim().slice(0, 60) : '';
  let targetUid = resolveTargetUid(rawId);
  if ((!targetUid || !wallets.has(targetUid)) && providedTargetUid) {
    targetUid = providedTargetUid;
    ensureWallet(targetUid, providedDisplayName || 'سوبر أدمن', rawId || undefined);
  }
  if (!targetUid || !wallets.has(targetUid)) {
    res.status(404).json({ error: 'لم يتم العثور على مستخدم بهذا الآيدي. تأكد من الآيدي الصحيح أو أن المستخدم سجّل دخوله.' });
    return;
  }
  const w = wallets.get(targetUid)!;
  const ownerUid = tafranIdToUid.get(OWNER_CONTROL_ID) || '';
  if (w.uid === ownerUid || w.tafranId === OWNER_CONTROL_ID) {
    res.status(400).json({ error: 'حساب مالك التطبيق يمتلك الصلاحية الكاملة بالفعل.' });
    return;
  }
  const incomingPerms = req.body?.permissions || {};
  const permissions: ServerSuperAdminPerms = {
    addCoins: incomingPerms.addCoins !== undefined ? Boolean(incomingPerms.addCoins) : true,
    manageBanners: incomingPerms.manageBanners !== undefined ? Boolean(incomingPerms.manageBanners) : true,
    banUsers: incomingPerms.banUsers !== undefined ? Boolean(incomingPerms.banUsers) : true,
    phoneBan: incomingPerms.phoneBan !== undefined ? Boolean(incomingPerms.phoneBan) : false,
    unbanUsers: incomingPerms.unbanUsers !== undefined ? Boolean(incomingPerms.unbanUsers) : true,
    changeIds: incomingPerms.changeIds !== undefined ? Boolean(incomingPerms.changeIds) : true,
    sendGifts: incomingPerms.sendGifts !== undefined ? Boolean(incomingPerms.sendGifts) : true,
    manageEvents: incomingPerms.manageEvents !== undefined ? Boolean(incomingPerms.manageEvents) : true,
  };
  const now = new Date().toISOString();
  const existing = superAdmins.get(w.uid);
  const record: ServerSuperAdminRecord = {
    uid: w.uid,
    tafranId: w.tafranId,
    displayName: w.displayName,
    avatarUrl: userAvatarOverrides.get(w.uid) || undefined,
    adminBalance: existing ? existing.adminBalance : SUPER_ADMIN_INITIAL_BALANCE.toString(),
    permissions,
    suspended: false,
    promotedBy: user.email,
    promotedAt: existing?.promotedAt || now,
    updatedAt: now,
  };
  superAdmins.set(w.uid, record);
  saveSuperAdminsState();
  recordSuperAdminAudit(
    { uid: user.uid, tafranId: OWNER_CONTROL_ID, displayName: 'مالك التطبيق' },
    existing ? 'تحديث ترقية سوبر أدمن' : 'ترقية إلى سوبر أدمن',
    `${w.displayName} (${w.tafranId})`,
    `الرصيد الإداري المعزول: ${BigInt(record.adminBalance).toLocaleString('en-US')} كونز`,
  );
  pushWalletToUser(w, w.tafranId, 'تمت ترقيتك إلى رتبة سوبر أدمن! تم شحن رصيدك الإداري المعزول بـ 100 تريليون كونز.');
  res.json({
    ok: true,
    superAdmin: record,
    superAdminsSnapshot: {
      superAdmins: Array.from(superAdmins.values()),
      phoneBannedUsers: Array.from(phoneBannedUsers),
    },
  });
});

// Owner-only: update permissions, suspend/resume, or revoke a Super Admin
app.post('/api/owner/super-admins/update', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.isAdmin) {
    res.status(403).json({ error: 'صلاحية مالك التطبيق فقط مطلوبة.' });
    return;
  }
  const targetUid = resolveTargetUid(normalizeDigits(String(req.body?.targetUid || req.body?.targetId || '').trim()));
  const rec = superAdmins.get(targetUid);
  if (!rec) {
    res.status(404).json({ error: 'السوبر أدمن غير موجود.' });
    return;
  }
  const action = String(req.body?.action || 'update');
  if (action === 'revoke') {
    superAdmins.delete(targetUid);
    saveSuperAdminsState();
    recordSuperAdminAudit(
      { uid: user.uid, tafranId: OWNER_CONTROL_ID, displayName: 'مالك التطبيق' },
      'سحب رتبة سوبر أدمن',
      `${rec.displayName} (${rec.tafranId})`,
      'تم إلغاء جميع الصلاحيات وإغلاق المحفظة الإدارية',
    );
    const w = wallets.get(targetUid);
    if (w) pushWalletToUser(w, w.tafranId, 'تم سحب صلاحيات السوبر أدمن من حسابك بواسطة المالك.');
    res.json({
      ok: true,
      revoked: true,
      superAdminsSnapshot: {
        superAdmins: Array.from(superAdmins.values()),
        phoneBannedUsers: Array.from(phoneBannedUsers),
      },
    });
    return;
  }
  if (action === 'suspend') {
    rec.suspended = true;
  } else if (action === 'resume') {
    rec.suspended = false;
  }
  if (req.body?.permissions && typeof req.body.permissions === 'object') {
    rec.permissions = { ...rec.permissions, ...req.body.permissions };
  }
  if (req.body?.resetBalance) {
    rec.adminBalance = SUPER_ADMIN_INITIAL_BALANCE.toString();
  }
  rec.updatedAt = new Date().toISOString();
  saveSuperAdminsState();
  recordSuperAdminAudit(
    { uid: user.uid, tafranId: OWNER_CONTROL_ID, displayName: 'مالك التطبيق' },
    action === 'suspend' ? 'تجميد سوبر أدمن' : action === 'resume' ? 'إعادة تفعيل سوبر أدمن' : 'تعديل صلاحيات سوبر أدمن',
    `${rec.displayName} (${rec.tafranId})`,
    req.body?.resetBalance ? 'إعادة ضبط الرصيد إلى 100 تريليون' : 'تحديث الحالة/الصلاحيات',
  );
  const w = wallets.get(targetUid);
  if (w) pushWalletToUser(w, w.tafranId);
  res.json({
    ok: true,
    superAdmin: rec,
    superAdminsSnapshot: {
      superAdmins: Array.from(superAdmins.values()),
      phoneBannedUsers: Array.from(phoneBannedUsers),
    },
  });
});

// Owner-only: immutable Super Admin audit log (Super Admins receive 403!)
app.get('/api/owner/super-admin-audit', requireAuth, (req: AuthedRequest, res) => {
  if (!req.user!.isAdmin) {
    res.status(403).json({ error: 'سجل الرقابة محجوب تماماً ومخصص لمالك التطبيق فقط.' });
    return;
  }
  res.json({ ok: true, entries: superAdminAuditLog.slice(0, 300) });
});

// Super Admin or Owner: view own panel info (hydrates from Firestore appConfig/superAdmins after container restarts!)
app.get('/api/super-admin/me', requireAuth, async (req: AuthedRequest, res) => {
  const user = req.user!;
  if (user.isAdmin) {
    res.json({
      ok: true,
      isOwner: true,
      isSuperAdmin: true,
      adminBalance: SUPER_ADMIN_INITIAL_BALANCE.toString(),
      permissions: defaultSuperAdminPerms(),
      suspended: false,
    });
    return;
  }
  const existingRec = findSuperAdminRecord(user.uid, wallets.get(user.uid)?.tafranId);
  if (!existingRec && req.idToken) {
    await ensureSuperAdminsHydrated(req.idToken);
  }
  const rec = findSuperAdminRecord(user.uid, wallets.get(user.uid)?.tafranId);
  if (!rec) {
    res.status(403).json({ error: 'ليست لديك صلاحيات سوبر أدمن.' });
    return;
  }
  // Keep uid key synced if matched by tafranId
  if (rec.uid !== user.uid && !superAdmins.has(user.uid)) {
    rec.uid = user.uid;
    superAdmins.set(user.uid, rec);
    saveSuperAdminsState();
  }
  res.json({
    ok: true,
    isOwner: false,
    isSuperAdmin: !rec.suspended,
    adminBalance: rec.adminBalance,
    permissions: rec.permissions,
    suspended: rec.suspended,
  });
});

// Super Admin delegated actions (deducts from isolated 100T wallet, strictly blocks Owner edits, logs immutably!)
app.post('/api/super-admin/action', requireAuth, async (req: AuthedRequest, res) => {
  const user = req.user!;
  const isOwnerCaller = user.isAdmin;
  const currentSa = isOwnerCaller ? null : findSuperAdminRecord(user.uid, wallets.get(user.uid)?.tafranId);
  if (!isOwnerCaller && !currentSa && req.idToken) {
    await ensureSuperAdminsHydrated(req.idToken);
  }
  const saRec = isOwnerCaller ? null : findSuperAdminRecord(user.uid, wallets.get(user.uid)?.tafranId);
  if (!isOwnerCaller && (!saRec || saRec.suspended)) {
    res.status(403).json({ error: 'صلاحيات السوبر أدمن غير فعالة أو مجمدة حالياً.' });
    return;
  }
  const perms: ServerSuperAdminPerms = isOwnerCaller ? { ...defaultSuperAdminPerms(), phoneBan: true } : saRec!.permissions;
  const actionType = String(req.body?.actionType || '').trim();
  const rawTarget = normalizeDigits(String(req.body?.targetId || '').trim());
  const targetUid = rawTarget ? resolveTargetUid(rawTarget) : '';
  const ownerUid = tafranIdToUid.get(OWNER_CONTROL_ID) || '';
  const targetWallet = targetUid ? wallets.get(targetUid) : undefined;

  // Hard security rule: Super Admins can NEVER touch Owner or Owner's ID!
  if (!isOwnerCaller && targetWallet && (targetWallet.uid === ownerUid || targetWallet.tafranId === OWNER_CONTROL_ID)) {
    res.status(403).json({ error: 'لا يمكن للسوبر أدمن تنفيذ أي إجراء على حساب مالك التطبيق.' });
    return;
  }

  const actorInfo = isOwnerCaller
    ? { uid: user.uid, tafranId: OWNER_CONTROL_ID, displayName: 'مالك التطبيق' }
    : { uid: saRec!.uid, tafranId: saRec!.tafranId, displayName: saRec!.displayName };

  if (actionType === 'addCoins') {
    if (!perms.addCoins) { res.status(403).json({ error: 'صلاحية إضافة الكونز غير مفعلة لك.' }); return; }
    if (!targetWallet) { res.status(404).json({ error: 'المستخدم غير موجود.' }); return; }
    const amtStr = normalizeDigits(String(req.body?.amount || '')).replace(/[,\s_]/g, '');
    if (!/^[0-9]+$/.test(amtStr) || BigInt(amtStr) <= 0n) {
      res.status(400).json({ error: 'أدخل مبلغ كونز صحيح وموجب.' });
      return;
    }
    const amt = BigInt(amtStr);
    if (!isOwnerCaller && saRec) {
      const currentAdminBal = BigInt(saRec.adminBalance);
      if (currentAdminBal < amt) {
        res.status(400).json({ error: 'رصيد المحفظة الإدارية المعزولة لا يكفي.' });
        return;
      }
      saRec.adminBalance = (currentAdminBal - amt).toString();
      saRec.updatedAt = new Date().toISOString();
      saveSuperAdminsState();
    }
    targetWallet.balance += amt;
    targetWallet.totalReceived += amt;
    saveEconomyPersistence();
    recordSuperAdminAudit(actorInfo, 'شحن كونز من المحفظة الإدارية', `${targetWallet.displayName} (${targetWallet.tafranId})`, `+${amt.toLocaleString('en-US')} كونز`);
    pushWalletToUser(targetWallet, targetWallet.tafranId, `تم إضافة +${amt.toLocaleString('en-US')} كونز إلى حسابك من الإدارة.`);
    res.json({ ok: true, adminBalance: saRec?.adminBalance ?? SUPER_ADMIN_INITIAL_BALANCE.toString(), message: `تم شحن ${amt.toLocaleString('en-US')} كونز بنجاح.` });
    return;
  }

  if (actionType === 'banUser' || actionType === 'phoneBan') {
    if (actionType === 'banUser' && !perms.banUsers) { res.status(403).json({ error: 'صلاحية الحظر غير مفعلة لك.' }); return; }
    if (actionType === 'phoneBan' && !perms.phoneBan) { res.status(403).json({ error: 'صلاحية حظر الهاتف غير مفعلة لك.' }); return; }
    if (!targetWallet) { res.status(404).json({ error: 'المستخدم غير موجود.' }); return; }
    bannedUsers.add(targetWallet.uid);
    if (actionType === 'phoneBan') phoneBannedUsers.add(targetWallet.uid);
    savePlatformConfig();
    saveSuperAdminsState();
    for (const c of clients.values()) {
      if (c.userId === targetWallet.uid) {
        sendJson(c.ws, { type: 'error', message: actionType === 'phoneBan' ? 'تم حظر جهازك وحسابك من الإدارة.' : 'تم حظر حسابك من الإدارة.' });
        leaveCurrentRoom(c);
      }
    }
    recordSuperAdminAudit(actorInfo, actionType === 'phoneBan' ? 'حظر هاتف وحساب' : 'حظر مستخدم', `${targetWallet.displayName} (${targetWallet.tafranId})`, String(req.body?.reason || 'إجراء إداري'));
    res.json({ ok: true, message: 'تم تنفيذ الحظر بنجاح.' });
    return;
  }

  if (actionType === 'unbanUser') {
    if (!perms.unbanUsers) { res.status(403).json({ error: 'صلاحية فك الحظر غير مفعلة لك.' }); return; }
    if (!targetWallet) { res.status(404).json({ error: 'المستخدم غير موجود.' }); return; }
    bannedUsers.delete(targetWallet.uid);
    phoneBannedUsers.delete(targetWallet.uid);
    savePlatformConfig();
    saveSuperAdminsState();
    recordSuperAdminAudit(actorInfo, 'فك حظر مستخدم', `${targetWallet.displayName} (${targetWallet.tafranId})`, 'تم إعادة تفعيل الحساب');
    res.json({ ok: true, message: 'تم فك الحظر بنجاح.' });
    return;
  }

  if (actionType === 'changeId') {
    if (!perms.changeIds) { res.status(403).json({ error: 'صلاحية تغيير الآيدي غير مفعلة لك.' }); return; }
    if (!targetWallet) { res.status(404).json({ error: 'المستخدم غير موجود.' }); return; }
    const newId = normalizeDigits(String(req.body?.newId || '').trim()).toUpperCase();
    if (!isValidTafranId(newId) || newId === OWNER_CONTROL_ID) {
      res.status(400).json({ error: 'أدخل آيدي صالح من أحرف إنجليزية وأرقام (مثال: TF82951).' });
      return;
    }
    const existingOwner = tafranIdToUid.get(newId);
    if (existingOwner && existingOwner !== targetWallet.uid) {
      res.status(409).json({ error: 'هذا الآيدي مستخدم مسبقاً.' });
      return;
    }
    const oldId = targetWallet.tafranId;
    tafranIdToUid.delete(oldId);
    targetWallet.tafranId = newId;
    tafranIdToUid.set(newId, targetWallet.uid);
    saveEconomyPersistence();
    recordSuperAdminAudit(actorInfo, 'تغيير آيدي مستخدم', targetWallet.displayName, `${oldId} → ${newId}`);
    for (const c of clients.values()) {
      if (c.userId === targetWallet.uid && c.ws.readyState === WebSocket.OPEN) {
        c.tafranId = newId;
        sendJson(c.ws, { type: 'id:updated', tafranId: newId, wallet: serializeWallet(targetWallet), message: `تم تحديث الآيدي الخاص بك إلى ${newId}` });
      }
    }
    res.json({ ok: true, newId, message: `تم تغيير الآيدي من ${oldId} إلى ${newId}.` });
    return;
  }

  res.status(400).json({ error: 'إجراء غير معروف.' });
});

// --- Active Multiplayer Carrom Matches State (2 or 4 Players per Room) ---
interface CarromMatchPlayer {
  uid: string;
  tafranId: string;
  displayName: string;
  avatarUrl?: string;
  seatIndex: number;
  score: number;
}
interface CarromMatchServer {
  roomId: string;
  maxPlayers: 2 | 4;
  status: 'lobby' | 'playing' | 'finished';
  players: CarromMatchPlayer[];
  turnSeatIndex: number;
  winnerUid: string | null;
  winnerName: string | null;
  roundNumber: number;
  lastShot: { byUid: string; strikerX: number; angle: number; power: number; ts: number } | null;
}
const carromMatches = new Map<string, CarromMatchServer>();

// --- HTTP Server + Real-Time WebSocket Server ---
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

interface ClientMeta {
  ws: WebSocket;
  peerId: string;
  userId: string;
  tafranId: string;
  displayName: string;
  avatarUrl: string;
  vipLevel: number;
  level: number;
  frameId: string;
  entranceId: string;
  roomId: string | null;
  lastMsgTs: number;
}

const clients = new Map<string, ClientMeta>();

function sendJson(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastToRoom(roomId: string, payload: unknown, excludePeerId?: string) {
  for (const client of clients.values()) {
    if (client.roomId === roomId && client.peerId !== excludePeerId) {
      sendJson(client.ws, payload);
    }
  }
}

function broadcastGlobal(payload: unknown) {
  for (const client of clients.values()) {
    sendJson(client.ws, payload);
  }
}

function broadcastToAdmins(payload: unknown) {
  for (const client of clients.values()) {
    if (verifiedAdminUids.has(client.userId) || (OWNER_CONTROL_ID && client.tafranId === OWNER_CONTROL_ID)) {
      sendJson(client.ws, payload);
    }
  }
}

function isRoomPrivileged(room: ServerRoom, userId: string): boolean {
  return room.ownerId === userId || room.coOwners.has(userId) || room.moderators.has(userId);
}

function leaveCurrentRoom(meta: ClientMeta) {
  if (!meta.roomId) return;
  const room = rooms.get(meta.roomId);
  const oldRoomId = meta.roomId;
  meta.roomId = null;
  if (!room) return;

  room.members.delete(meta.peerId);
  room.micRequests = room.micRequests.filter((r) => r.userId !== meta.userId);
  for (const seat of room.seats) {
    if (seat.userId === meta.userId) {
      seat.userId = null;
      seat.displayName = null;
      seat.avatarUrl = null;
      seat.isMuted = true;
      seat.isSpeaking = false;
      seat.voiceEffect = 'normal';
    }
  }

  broadcastToRoom(oldRoomId, {
    type: 'room:peer-left',
    roomId: oldRoomId,
    peerId: meta.peerId,
    userId: meta.userId,
    room: serializeRoom(room),
  });
  broadcastGlobal({
    type: 'rooms:summary',
    rooms: Array.from(rooms.values()).map(serializeRoomSummary),
    onlineSockets: wss.clients.size,
  });
}

wss.on('connection', (ws) => {
  const peerId = `peer_${crypto.randomBytes(6).toString('hex')}`;
  const meta: ClientMeta = {
    ws,
    peerId,
    userId: `guest_${peerId}`,
    tafranId: '',
    displayName: 'زائر طفران',
    avatarUrl: '',
    vipLevel: 0,
    level: 1,
    frameId: 'none',
    entranceId: 'none',
    roomId: null,
    lastMsgTs: 0,
  };
  clients.set(peerId, meta);

  sendJson(ws, {
    type: 'connected',
    peerId,
    onlineSockets: wss.clients.size,
    rooms: Array.from(rooms.values()).map(serializeRoomSummary),
    greedyState: serializeGreedyState(),
  });

  ws.on('message', (raw) => {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(String(raw));
    } catch {
      return;
    }
    const type = String(msg.type || '');

    if (type === 'greedy-cat:sync') {
      sendJson(ws, { type: 'greedy-cat:state', state: serializeGreedyState() });
      return;
    }

    if (type === 'identity') {
      if (typeof msg.userId === 'string' && /^[a-zA-Z0-9_\-]{3,128}$/.test(msg.userId)) meta.userId = msg.userId;
      const existingWallet = !meta.userId.startsWith('guest_') ? wallets.get(meta.userId) : undefined;
      if (existingWallet) {
        // Trust server-authoritative Tafran ID so admin-changed IDs are never reverted by a stale reconnect
        const clientSentId = typeof msg.tafranId === 'string' ? normalizeDigits(msg.tafranId.trim()) : '';
        meta.tafranId = existingWallet.tafranId;
        tafranIdToUid.set(existingWallet.tafranId, existingWallet.uid);
        const claimedAmt = claimPendingIdWallet(existingWallet, [
          existingWallet.tafranId,
          clientSentId,
        ]);
        if (claimedAmt > 0n) {
          saveEconomyPersistence();
          sendJson(ws, {
            type: 'wallet:updated',
            wallet: serializeWallet(existingWallet),
            message: `تمت إضافة +${claimedAmt.toLocaleString('en-US')} كونز من التحويلات المعلّقة إلى رصيدك الحالي تلقائياً!`,
          });
        }
        // Automatically sync the admin-assigned ID back to the client if it had a stale ID
        if (clientSentId && normalizeDigits(existingWallet.tafranId.trim()).toLowerCase() !== clientSentId.toLowerCase()) {
          sendJson(ws, {
            type: 'id:updated',
            tafranId: existingWallet.tafranId,
            wallet: serializeWallet(existingWallet),
            message: `تم تحديث الآيدي الخاص بك تلقائياً إلى: ${existingWallet.tafranId}`,
          });
        }
      } else if (isValidTafranId(msg.tafranId)) {
        const cleanTid = normalizeDigits(msg.tafranId.trim());
        meta.tafranId = cleanTid;
        if (!meta.userId.startsWith('guest_') && !tafranIdToUid.has(cleanTid)) {
          tafranIdToUid.set(cleanTid, meta.userId);
        }
      }
      if (typeof msg.displayName === 'string') meta.displayName = msg.displayName.slice(0, 60) || 'مستخدم طفران';
      const existingAvatarOverride = userAvatarOverrides.get(meta.userId);
      if (existingAvatarOverride) {
        meta.avatarUrl = existingAvatarOverride;
      } else if (typeof msg.avatarUrl === 'string' && msg.avatarUrl.trim()) {
        const cleanAvatar = msg.avatarUrl.trim();
        if (!cleanAvatar.startsWith('data:') && cleanAvatar.length <= 2000) {
          meta.avatarUrl = cleanAvatar;
        } else if (cleanAvatar.startsWith('data:image/') && cleanAvatar.length <= 10_500_000) {
          const uploaded = persistDataUrlToUpload(cleanAvatar, 'avatar');
          if (uploaded) {
            userAvatarOverrides.set(meta.userId, uploaded);
            savePlatformConfig();
            meta.avatarUrl = uploaded;
          }
        }
      }
      const ov = userVipOverrides.get(meta.userId);
      meta.vipLevel = ov ? Math.min(5, ov.vipLevel) : typeof msg.vipLevel === 'number' ? Math.min(5, Math.max(0, Math.floor(msg.vipLevel))) : 0;
      meta.frameId = ov ? ov.frameId : typeof msg.frameId === 'string' ? msg.frameId.slice(0, 64) : 'none';
      meta.entranceId = ov ? ov.entranceId : typeof msg.entranceId === 'string' ? msg.entranceId.slice(0, 64) : 'none';
      if (typeof msg.level === 'number') meta.level = Math.min(200, Math.max(1, Math.floor(msg.level)));
      // Keep active room member & mic seat avatar/VIP in sync on live identity updates
      if (meta.roomId) {
        const activeR = rooms.get(meta.roomId);
        if (activeR) {
          let synced = false;
          for (const m of activeR.members.values()) {
            if (m.userId === meta.userId) {
              if (meta.avatarUrl && m.avatarUrl !== meta.avatarUrl) { m.avatarUrl = meta.avatarUrl; synced = true; }
              if (m.displayName !== meta.displayName) { m.displayName = meta.displayName; synced = true; }
              if (m.frameId !== meta.frameId) { m.frameId = meta.frameId; synced = true; }
              if (m.vipLevel !== meta.vipLevel) { m.vipLevel = meta.vipLevel; synced = true; }
              if (m.level !== meta.level) { m.level = meta.level; synced = true; }
            }
          }
          for (const s of activeR.seats) {
            if (s.userId === meta.userId) {
              if (meta.avatarUrl && s.avatarUrl !== meta.avatarUrl) { s.avatarUrl = meta.avatarUrl; synced = true; }
              if (s.displayName !== meta.displayName) { s.displayName = meta.displayName; synced = true; }
              if (s.frameId !== meta.frameId) { s.frameId = meta.frameId; synced = true; }
              if (s.vipLevel !== meta.vipLevel) { s.vipLevel = meta.vipLevel; synced = true; }
              if (s.level !== meta.level) { s.level = meta.level; synced = true; }
            }
          }
          if (synced) broadcastToRoom(activeR.id, { type: 'room:updated', room: serializeRoom(activeR) });
        }
      }
      return;
    }

    if (type === 'room:create') {
      if (bannedUsers.has(meta.userId)) {
        sendJson(ws, { type: 'error', message: 'حسابك موقوف مؤقتاً من قبل الإدارة.' });
        return;
      }
      const title = String(msg.title || '').trim().slice(0, 80);
      if (title.length < 2) {
        sendJson(ws, { type: 'error', message: 'يرجى إدخال اسم غرفة واضح.' });
        return;
      }
      // Enforce MAX 1 room per user
      const existingOwned = findRoomByOwner(meta.userId);
      if (existingOwned) {
        sendJson(ws, {
          type: 'error',
          message: `يُسمح بإنشاء غرفة واحدة فقط لكل مستخدم. غرفتك الحالية رقم ID: ${existingOwned.id}`,
          existingRoomId: existingOwned.id,
        });
        return;
      }
      // Room ID strictly matches Owner's Tafran ID
      const ownerWallet = ensureWallet(meta.userId, meta.displayName, undefined, { preserveExistingName: true });
      const id = ownerWallet.tafranId;
      if (rooms.has(id) && rooms.get(id)?.ownerId !== meta.userId) {
        sendJson(ws, { type: 'error', message: 'رقم ID الغرفة مستخدم بالفعل، يرجى المحاولة بعد تحديث رقم الآيدي.' });
        return;
      }
      const seatCount = Math.min(16, Math.max(8, Math.floor(Number(msg.seatCount) || 8)));
      const themeRaw = String(msg.theme || 'royal');
      const theme = (['royal', 'palace', 'desert', 'obsidian', 'emerald', 'crimson', 'sapphire', 'gold', 'midnight'].includes(themeRaw) ? themeRaw : 'royal') as ServerRoom['theme'];
      const catRaw = String(msg.category || 'new');
      const category = (['popular', 'new', 'featured', 'golden', 'agency', 'games'].includes(catRaw) ? catRaw : 'new') as ServerRoom['category'];
      const password = String(msg.password || '').trim();
      const uploadedImg = validateRoomImage(msg.customImageUrl);
      const customImageUrl = uploadedImg || DEFAULT_FALLBACK_ROOM_IMAGES[category] || '/src/assets/images/hero_royal_lounge_1797670851411.jpg';

      const newRoom: ServerRoom = {
        id,
        ownerId: meta.userId,
        ownerName: meta.displayName,
        title,
        description: String(msg.description || 'غرفة صوتية مباشرة في طفران شات').slice(0, 300),
        category,
        theme,
        customImageUrl,
        seatCount,
        isPrivate: Boolean(msg.isPrivate),
        passwordHash: password.length > 0 ? hashPassword(password) : null,
        isGolden: category === 'golden',
        kingName: meta.displayName,
        coOwners: new Set(),
        moderators: new Set(),
        bannedUsers: new Set(),
        seats: createEmptySeats(seatCount),
        members: new Map(),
        micRequests: [],
        messages: [
          {
            id: `sys_${Date.now()}`,
            roomId: id,
            senderId: 'SYSTEM',
            senderName: 'طفران شات',
            senderVip: 5,
            text: `تم إنشاء غرفة "${title}" بنجاح برقم ID: ${id} بواسطة ${meta.displayName}.`,
            kind: 'system',
            createdAt: new Date().toISOString(),
          },
        ],
        trophyTotalBigInt: 0n,
        rocketProgress: 0,
        createdAt: new Date().toISOString(),
      };
      rooms.set(id, newRoom);
      saveRoomsPersistence();
      broadcastGlobal({
        type: 'rooms:summary',
        rooms: Array.from(rooms.values()).map(serializeRoomSummary),
        onlineSockets: wss.clients.size,
      });
      sendJson(ws, { type: 'room:created', roomId: id, room: serializeRoom(newRoom) });
      return;
    }

    if (type === 'room:join') {
      if (bannedUsers.has(meta.userId)) {
        sendJson(ws, { type: 'error', message: 'حسابك موقوف مؤقتاً من قبل الإدارة.' });
        return;
      }
      const roomId = String(msg.roomId || '');
      const room = rooms.get(roomId);
      if (!room) {
        sendJson(ws, { type: 'error', message: 'الغرفة غير موجودة.' });
        return;
      }
      if (room.bannedUsers.has(meta.userId)) {
        sendJson(ws, { type: 'error', message: 'تم حظرك من دخول هذه الغرفة.' });
        return;
      }
      if (room.passwordHash && room.ownerId !== meta.userId) {
        const provided = String(msg.password || '');
        if (!provided || !verifyPassword(provided, room.passwordHash)) {
          sendJson(ws, { type: 'room:password-required', roomId, title: room.title });
          return;
        }
      }

      leaveCurrentRoom(meta);
      meta.roomId = roomId;

      const role: ServerMember['role'] =
        room.ownerId === meta.userId ? 'owner' : room.coOwners.has(meta.userId) ? 'co-owner' : room.moderators.has(meta.userId) ? 'mod' : 'listener';
      const liveJoinAvatar = userAvatarOverrides.get(meta.userId) || meta.avatarUrl || '';
      if (liveJoinAvatar) meta.avatarUrl = liveJoinAvatar;
      room.members.set(meta.peerId, {
        userId: meta.userId,
        peerId: meta.peerId,
        displayName: meta.displayName,
        avatarUrl: liveJoinAvatar,
        vipLevel: meta.vipLevel,
        level: meta.level,
        entranceId: meta.entranceId,
        frameId: meta.frameId,
        role,
        joinedAt: new Date().toISOString(),
      });

      const hasEntrance = (meta.entranceId && meta.entranceId !== 'none') || meta.vipLevel >= 2;
      const joinMsg: ServerChatMessage = {
        id: `join_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
        roomId,
        senderId: 'SYSTEM',
        senderName: 'طفران شات',
        senderVip: meta.vipLevel,
        text: hasEntrance
          ? `✨ دخولية ملكية: انضم ${meta.displayName} (VIP ${meta.vipLevel}) إلى الغرفة!`
          : `انضم ${meta.displayName} إلى الغرفة`,
        kind: hasEntrance ? 'entrance' : 'system',
        createdAt: new Date().toISOString(),
      };
      room.messages.push(joinMsg);
      if (room.autoWelcomeMessage && room.autoWelcomeMessage.trim()) {
        room.messages.push({
          id: `wel_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
          roomId,
          senderId: 'SYSTEM',
          senderName: room.title,
          senderVip: 10,
          text: `🎉 ${room.autoWelcomeMessage.replace(/\{name\}/g, meta.displayName)}`,
          kind: 'system',
          createdAt: new Date().toISOString(),
        });
      }
      if (room.messages.length > 150) room.messages.splice(0, room.messages.length - 150);

      const entranceEvent = hasEntrance
        ? {
            id: `ent_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
            userId: meta.userId,
            displayName: meta.displayName,
            avatarUrl: meta.avatarUrl,
            vipLevel: meta.vipLevel,
            entranceId: meta.entranceId !== 'none' ? meta.entranceId : 'amethyst-portal',
            frameId: meta.frameId,
            createdAt: new Date().toISOString(),
          }
        : null;

      const existingPeers = Array.from(room.members.values())
        .map((m) => m.peerId)
        .filter((pid) => pid && pid !== meta.peerId);

      sendJson(ws, {
        type: 'room:joined',
        room: serializeRoom(room, { emptyMessages: true }),
        peerId: meta.peerId,
        existingPeers,
        entranceEvent,
      });

      broadcastToRoom(
        roomId,
        {
          type: 'room:peer-joined',
          roomId,
          peerId: meta.peerId,
          user: { userId: meta.userId, displayName: meta.displayName, vipLevel: meta.vipLevel },
          message: joinMsg,
          entranceEvent,
          room: serializeRoom(room),
        },
        meta.peerId,
      );

      broadcastGlobal({
        type: 'rooms:summary',
        rooms: Array.from(rooms.values()).map(serializeRoomSummary),
        onlineSockets: wss.clients.size,
      });
      return;
    }

    if (type === 'room:leave') {
      leaveCurrentRoom(meta);
      return;
    }

    // --- Real 1-to-1 WebRTC Video Call Signaling (Works globally via alphanumeric ID / UID!) ---
    if (
      type === 'video:invite' ||
      type === 'video:accept' ||
      type === 'video:reject' ||
      type === 'video:hangup' ||
      type === 'video:offer' ||
      type === 'video:answer' ||
      type === 'video:ice'
    ) {
      const rawTarget = String(msg.targetId || msg.targetUid || '').trim();
      const targetUid = resolveTargetUid(rawTarget);
      if (!targetUid) {
        if (type === 'video:invite') {
          sendJson(ws, { type: 'video:error', message: 'أدخل آيدي صحيح للمستخدم أولاً.' });
        }
        return;
      }
      if (targetUid === meta.userId && type === 'video:invite') {
        sendJson(ws, { type: 'video:error', message: 'لا يمكنك الاتصال بنفسك.' });
        return;
      }
      const targetClients: typeof meta[] = [];
      for (const c of clients.values()) {
        if (c.ws.readyState === WebSocket.OPEN && (c.userId === targetUid || (c.tafranId && c.tafranId.toUpperCase() === rawTarget.toUpperCase()))) {
          targetClients.push(c);
        }
      }
      if (targetClients.length === 0) {
        if (type === 'video:invite') {
          sendJson(ws, { type: 'video:error', message: 'المستخدم غير متصل حالياً.' });
        }
        return;
      }
      const callId = typeof msg.callId === 'string' && msg.callId ? msg.callId : `vid_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
      const callerWallet = wallets.get(meta.userId);
      const payload: Record<string, unknown> = {
        type,
        callId,
        fromUid: meta.userId,
        fromTafranId: callerWallet?.tafranId || meta.tafranId || '',
        fromName: callerWallet?.displayName || meta.displayName,
        fromAvatar: userAvatarOverrides.get(meta.userId) || meta.avatarUrl || '',
        ...(msg.sdp !== undefined ? { sdp: msg.sdp } : {}),
        ...(msg.candidate !== undefined ? { candidate: msg.candidate } : {}),
      };
      for (const tc of targetClients) {
        sendJson(tc.ws, payload);
      }
      if (type === 'video:invite') {
        const targetW = wallets.get(targetClients[0].userId);
        sendJson(ws, {
          type: 'video:ringing',
          callId,
          targetUid: targetClients[0].userId,
          targetTafranId: targetW?.tafranId || targetClients[0].tafranId || rawTarget,
          targetName: targetW?.displayName || targetClients[0].displayName,
          targetAvatar: userAvatarOverrides.get(targetClients[0].userId) || targetClients[0].avatarUrl || '',
        });
      }
      return;
    }

    if (!meta.roomId) return;
    const room = rooms.get(meta.roomId);
    if (!room) return;

    if (type === 'room:update-image' && isRoomPrivileged(room, meta.userId)) {
      const validImg = validateRoomImage(msg.customImageUrl);
      room.customImageUrl = validImg;
      broadcastToRoom(room.id, { type: 'room:updated', room: serializeRoom(room) });
      broadcastGlobal({
        type: 'rooms:summary',
        rooms: Array.from(rooms.values()).map(serializeRoomSummary),
        onlineSockets: wss.clients.size,
      });
      return;
    }

    if (type === 'room:music:state') {
      room.nowPlaying = String(msg.nowPlaying || '').slice(0, 80);
      broadcastToRoom(room.id, { type: 'room:updated', room: serializeRoom(room) });
      return;
    }

    if (type === 'room:chat') {
      const now = Date.now();
      if (now - meta.lastMsgTs < 300) return;
      meta.lastMsgTs = now;
      const settings = room.roomSettings || DEFAULT_ROOM_SETTINGS;
      const privileged = isRoomPrivileged(room, meta.userId);
      if (!privileged && !settings.allowGuestChat) return;
      const text = String(msg.text || '').trim().slice(0, 500);
      const rawImg = typeof msg.imageUrl === 'string' ? msg.imageUrl.trim() : '';
      const validChatImg =
        rawImg && (privileged || settings.allowGuestImages) && (/^https?:\/\//i.test(rawImg) || /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(rawImg)) && rawImg.length <= 1_400_000
          ? rawImg
          : undefined;
      const sticker = typeof msg.sticker === 'string' ? msg.sticker.trim().slice(0, 32) : undefined;
      if (!text && !validChatImg && !sticker) return;
      // Emoji/sticker reactions display INSIDE the user's mic circle only — never pollute room chat messages.
      if (sticker && !validChatImg && (!text || text === sticker)) {
        broadcastToRoom(room.id, { type: 'room:sticker', roomId: room.id, userId: meta.userId, sticker });
        return;
      }
      const chatMsg: ServerChatMessage & { imageUrl?: string } = {
        id: `msg_${now}_${crypto.randomBytes(3).toString('hex')}`,
        roomId: room.id,
        senderId: meta.userId,
        senderName: meta.displayName,
        senderVip: meta.vipLevel,
        text: text || '📷 صورة',
        kind: 'chat',
        createdAt: new Date().toISOString(),
        ...(validChatImg ? { imageUrl: validChatImg } : {}),
      };
      room.messages.push(chatMsg);
      if (room.messages.length > 150) room.messages.shift();
      broadcastToRoom(room.id, { type: 'room:chat', roomId: room.id, message: chatMsg });
      if (sticker) {
        broadcastToRoom(room.id, { type: 'room:sticker', roomId: room.id, userId: meta.userId, sticker });
      }
      return;
    }

    if (type === 'room:seat:request') {
      if (room.seats.some((s) => s.userId === meta.userId)) return;
      if (room.micRequests.some((r) => r.userId === meta.userId)) return;
      const reqAvatar = userAvatarOverrides.get(meta.userId) || meta.avatarUrl || '';
      if (reqAvatar) meta.avatarUrl = reqAvatar;
      room.micRequests.push({
        userId: meta.userId,
        displayName: meta.displayName,
        avatarUrl: reqAvatar,
        vipLevel: meta.vipLevel,
        requestedAt: new Date().toISOString(),
      });
      broadcastToRoom(room.id, { type: 'room:updated', room: serializeRoom(room) });
      return;
    }

    if (type === 'room:seat:take') {
      const idx = Math.floor(Number(msg.seatIndex));
      const seat = room.seats[idx];
      if (!seat) return;
      if (seat.isLocked && !isRoomPrivileged(room, meta.userId)) {
        sendJson(ws, { type: 'error', message: 'هذا المقعد مقفل من قبل المشرف.' });
        return;
      }
      if (seat.userId && seat.userId !== meta.userId) return;
      for (const s of room.seats) {
        if (s.userId === meta.userId) {
          s.userId = null;
          s.displayName = null;
          s.avatarUrl = null;
          s.isMuted = true;
          s.isSpeaking = false;
        }
      }
      const seatMember = Array.from(room.members.values()).find((m) => m.userId === meta.userId);
      const seatAvatar = userAvatarOverrides.get(meta.userId) || meta.avatarUrl || seatMember?.avatarUrl || '';
      if (seatAvatar) meta.avatarUrl = seatAvatar;
      seat.userId = meta.userId;
      seat.displayName = meta.displayName;
      seat.avatarUrl = seatAvatar;
      seat.vipLevel = meta.vipLevel;
      seat.level = meta.level;
      seat.frameId = meta.frameId;
      seat.role = room.ownerId === meta.userId ? 'owner' : room.coOwners.has(meta.userId) ? 'co-owner' : room.moderators.has(meta.userId) ? 'mod' : 'speaker';
      seat.isMuted = Boolean(room.forceMutedUsers?.has(meta.userId));
      room.micRequests = room.micRequests.filter((r) => r.userId !== meta.userId);
      broadcastToRoom(room.id, { type: 'room:updated', room: serializeRoom(room) });
      return;
    }

    if (type === 'room:seat:leave') {
      for (const s of room.seats) {
        if (s.userId === meta.userId) {
          s.userId = null;
          s.displayName = null;
          s.avatarUrl = null;
          s.isMuted = true;
          s.isSpeaking = false;
          s.voiceEffect = 'normal';
        }
      }
      broadcastToRoom(room.id, { type: 'room:updated', room: serializeRoom(room) });
      return;
    }

    if (type === 'room:seat:accept' && isRoomPrivileged(room, meta.userId)) {
      const targetUserId = String(msg.targetUserId || '');
      const reqItem = room.micRequests.find((r) => r.userId === targetUserId);
      const openSeat = room.seats.find((s) => s.userId === null && !s.isLocked);
      if (reqItem && openSeat) {
        const acceptMember = Array.from(room.members.values()).find((m) => m.userId === targetUserId);
        openSeat.userId = reqItem.userId;
        openSeat.displayName = reqItem.displayName;
        openSeat.avatarUrl = userAvatarOverrides.get(targetUserId) || acceptMember?.avatarUrl || reqItem.avatarUrl || '';
        openSeat.vipLevel = acceptMember?.vipLevel ?? reqItem.vipLevel;
        openSeat.level = acceptMember?.level ?? openSeat.level;
        openSeat.frameId = acceptMember?.frameId ?? openSeat.frameId;
        openSeat.role = room.ownerId === targetUserId ? 'owner' : room.coOwners.has(targetUserId) ? 'co-owner' : room.moderators.has(targetUserId) ? 'mod' : 'speaker';
        openSeat.isMuted = Boolean(room.forceMutedUsers?.has(targetUserId));
        room.micRequests = room.micRequests.filter((r) => r.userId !== targetUserId);
        broadcastToRoom(room.id, { type: 'room:updated', room: serializeRoom(room) });
      }
      return;
    }

    if (type === 'room:seat:reject' && isRoomPrivileged(room, meta.userId)) {
      const targetUserId = String(msg.targetUserId || '');
      room.micRequests = room.micRequests.filter((r) => r.userId !== targetUserId);
      broadcastToRoom(room.id, { type: 'room:updated', room: serializeRoom(room) });
      return;
    }

    if (type === 'room:seat:lock' && isRoomPrivileged(room, meta.userId)) {
      const idx = Math.floor(Number(msg.seatIndex));
      if (room.seats[idx]) {
        room.seats[idx].isLocked = !room.seats[idx].isLocked;
        broadcastToRoom(room.id, { type: 'room:updated', room: serializeRoom(room) });
      }
      return;
    }

    if (type === 'room:seat:mute') {
      const targetUserId = String(msg.targetUserId || meta.userId);
      if (targetUserId !== meta.userId && !isRoomPrivileged(room, meta.userId)) return;
      if (targetUserId !== meta.userId && meta.userId !== room.ownerId && (targetUserId === room.ownerId || room.coOwners.has(targetUserId) || room.moderators.has(targetUserId))) return;
      if (!room.forceMutedUsers) room.forceMutedUsers = new Set();
      let nextMuted = true;
      const explicit = typeof msg.isMuted === 'boolean' ? msg.isMuted : undefined;
      for (const s of room.seats) {
        if (s.userId === targetUserId) {
          nextMuted = explicit !== undefined ? explicit : !s.isMuted;
          s.isMuted = nextMuted;
          if (s.isMuted) s.isSpeaking = false;
        }
      }
      if (targetUserId !== meta.userId) {
        nextMuted = explicit !== undefined ? explicit : !room.forceMutedUsers.has(targetUserId);
        if (nextMuted) room.forceMutedUsers.add(targetUserId);
        else room.forceMutedUsers.delete(targetUserId);
        for (const c of clients.values()) {
          if (c.roomId === room.id && c.userId === targetUserId) {
            sendJson(c.ws, {
              type: 'room:force-muted',
              roomId: room.id,
              isMuted: nextMuted,
              message: nextMuted ? 'تم كتم الميكروفون الخاص بك من قبل مشرف الغرفة.' : 'تم رفع الكتم عن الميكروفون الخاص بك.',
            });
          }
        }
      } else if (!nextMuted && !isRoomPrivileged(room, meta.userId) && room.forceMutedUsers.has(targetUserId)) {
        for (const s of room.seats) {
          if (s.userId === targetUserId) { s.isMuted = true; s.isSpeaking = false; }
        }
        sendJson(ws, { type: 'room:force-muted', roomId: room.id, isMuted: true, message: 'لا يمكنك فتح المايك لأنك مكتوم من المشرف.' });
      }
      broadcastToRoom(room.id, { type: 'room:updated', room: serializeRoom(room) });
      return;
    }

    if (type === 'room:seat:kick' && isRoomPrivileged(room, meta.userId)) {
      const targetUserId = String(msg.targetUserId || '');
      if (!targetUserId || targetUserId === room.ownerId) return;
      // Non-owner moderators cannot kick/ban other moderators or co-owners
      if (meta.userId !== room.ownerId && (room.coOwners.has(targetUserId) || room.moderators.has(targetUserId))) return;
      for (const s of room.seats) {
        if (s.userId === targetUserId) {
          s.userId = null;
          s.displayName = null;
          s.avatarUrl = null;
          s.isMuted = true;
          s.isSpeaking = false;
          s.voiceEffect = 'normal';
        }
      }
      const banFromRoom = Boolean(msg.banFromRoom);
      const kickFromRoom = Boolean(msg.kickFromRoom) || banFromRoom;
      if (banFromRoom) {
        room.bannedUsers.add(targetUserId);
        room.moderators.delete(targetUserId);
        room.coOwners.delete(targetUserId);
        saveRoomsPersistence();
      }
      if (kickFromRoom) {
        for (const c of clients.values()) {
          if (c.roomId === room.id && c.userId === targetUserId) {
            sendJson(c.ws, {
              type: 'room:kicked',
              roomId: room.id,
              permanent: banFromRoom,
              message: banFromRoom ? 'تم طردك وحظرك نهائياً من دخول هذه الغرفة.' : 'تم إخراجك من الغرفة من قبل المشرف.',
            });
            leaveCurrentRoom(c);
          }
        }
      } else {
        broadcastToRoom(room.id, { type: 'room:updated', room: serializeRoom(room) });
      }
      return;
    }

    if (type === 'room:mod:assign' && room.ownerId === meta.userId) {
      const targetUserId = String(msg.targetUserId || '');
      if (!targetUserId || targetUserId === room.ownerId) return;
      const action = msg.action === 'remove' ? 'remove' : 'assign';
      const role = msg.role === 'co-owner' ? 'co-owner' : 'mod';
      if (action === 'remove') {
        room.coOwners.delete(targetUserId);
        room.moderators.delete(targetUserId);
      } else if (role === 'co-owner') {
        room.moderators.delete(targetUserId);
        room.coOwners.add(targetUserId);
      } else {
        room.coOwners.delete(targetUserId);
        room.moderators.add(targetUserId);
      }
      const resolvedRole: ServerMember['role'] =
        room.ownerId === targetUserId ? 'owner' : room.coOwners.has(targetUserId) ? 'co-owner' : room.moderators.has(targetUserId) ? 'mod' : 'listener';
      for (const m of room.members.values()) {
        if (m.userId === targetUserId) m.role = resolvedRole;
      }
      for (const s of room.seats) {
        if (s.userId === targetUserId) s.role = resolvedRole === 'listener' ? 'speaker' : resolvedRole;
      }
      saveRoomsPersistence();
      broadcastToRoom(room.id, { type: 'room:updated', room: serializeRoom(room) });
      return;
    }

    if (type === 'room:mic:state') {
      const isForceMuted = Boolean(!isRoomPrivileged(room, meta.userId) && room.forceMutedUsers?.has(meta.userId));
      const isSpeaking = isForceMuted ? false : Boolean(msg.isSpeaking);
      const isMuted = isForceMuted ? true : typeof msg.isMuted === 'boolean' ? msg.isMuted : undefined;
      const voiceEffect = typeof msg.voiceEffect === 'string' ? msg.voiceEffect.slice(0, 20) : undefined;
      for (const s of room.seats) {
        if (s.userId === meta.userId) {
          if (isMuted !== undefined) s.isMuted = isMuted;
          s.isSpeaking = s.isMuted ? false : isSpeaking;
          if (voiceEffect) s.voiceEffect = voiceEffect;
        }
      }
      broadcastToRoom(room.id, { type: 'room:updated', room: serializeRoom(room) });
      return;
    }

    // Real WebRTC P2P signaling
    if (type === 'webrtc:offer' || type === 'webrtc:answer' || type === 'webrtc:ice-candidate') {
      const targetPeerId = String(msg.targetPeerId || '');
      if (!targetPeerId || targetPeerId === meta.peerId) return;
      const target = clients.get(targetPeerId);
      if (target && target.roomId === room.id && target.ws.readyState === WebSocket.OPEN) {
        sendJson(target.ws, {
          type,
          fromPeerId: meta.peerId,
          ...(msg.sdp !== undefined ? { sdp: msg.sdp } : {}),
          ...(msg.candidate !== undefined ? { candidate: msg.candidate } : {}),
        });
      }
      return;
    }

    // Real-time WebSocket PCM voice relay fallback for symmetric NAT / mobile 4G-5G networks
    if (type === 'room:audio:chunk') {
      if (!isRoomPrivileged(room, meta.userId) && room.forceMutedUsers?.has(meta.userId)) return;
      const pcm = typeof msg.pcm === 'string' ? msg.pcm : '';
      if (!pcm || pcm.length > 22000) return;
      const sampleRate = Math.min(48000, Math.max(8000, Number(msg.sampleRate) || 16000));
      broadcastToRoom(
        room.id,
        {
          type: 'room:audio:chunk',
          fromPeerId: meta.peerId,
          userId: meta.userId,
          sampleRate,
          pcm,
        },
        meta.peerId,
      );
      return;
    }
    // --- Real-Time Server-Authoritative Multiplayer Carrom (2 or 4 Players inside Room!) ---
    if (
      type === 'carrom:create' ||
      type === 'carrom:join' ||
      type === 'carrom:start' ||
      type === 'carrom:shoot' ||
      type === 'carrom:score' ||
      type === 'carrom:reset' ||
      type === 'carrom:leave'
    ) {
      let match = carromMatches.get(room.id);
      if (type === 'carrom:create') {
        const maxPlayers: 2 | 4 = Number(msg.maxPlayers) === 4 ? 4 : 2;
        const w = wallets.get(meta.userId);
        match = {
          roomId: room.id,
          maxPlayers,
          status: 'lobby',
          players: [
            {
              uid: meta.userId,
              tafranId: w?.tafranId || meta.tafranId || '',
              displayName: meta.displayName,
              avatarUrl: userAvatarOverrides.get(meta.userId) || meta.avatarUrl || '',
              seatIndex: 0,
              score: 0,
            },
          ],
          turnSeatIndex: 0,
          winnerUid: null,
          winnerName: null,
          roundNumber: 1,
          lastShot: null,
        };
        carromMatches.set(room.id, match);
        broadcastToRoom(room.id, { type: 'carrom:state', match });
        return;
      }
      if (!match) {
        sendJson(ws, { type: 'carrom:error', message: 'لا توجد طاولة كيرم نشطة في الغرفة. أنشئ طاولة جديدة!' });
        return;
      }
      if (type === 'carrom:join') {
        if (!match.players.some((p) => p.uid === meta.userId) && match.players.length < match.maxPlayers && match.status === 'lobby') {
          const w = wallets.get(meta.userId);
          match.players.push({
            uid: meta.userId,
            tafranId: w?.tafranId || meta.tafranId || '',
            displayName: meta.displayName,
            avatarUrl: userAvatarOverrides.get(meta.userId) || meta.avatarUrl || '',
            seatIndex: match.players.length,
            score: 0,
          });
        }
        broadcastToRoom(room.id, { type: 'carrom:state', match });
        return;
      }
      if (type === 'carrom:start') {
        if (match.players.length >= 2 && match.status === 'lobby') {
          match.status = 'playing';
          match.turnSeatIndex = 0;
          match.winnerUid = null;
          match.winnerName = null;
          broadcastToRoom(room.id, { type: 'carrom:state', match });
        }
        return;
      }
      if (type === 'carrom:shoot') {
        const activePlayer = match.players[match.turnSeatIndex];
        if (match.status !== 'playing' || !activePlayer || activePlayer.uid !== meta.userId) return;
        const strikerX = Math.max(80, Math.min(420, Number(msg.strikerX) || 250));
        const angle = Number(msg.angle) || 0;
        const power = Math.max(2, Math.min(28, Number(msg.power) || 12));
        match.lastShot = { byUid: meta.userId, strikerX, angle, power, ts: Date.now() };
        broadcastToRoom(room.id, { type: 'carrom:state', match });
        return;
      }
      if (type === 'carrom:score') {
        const activePlayer = match.players[match.turnSeatIndex];
        if (match.status !== 'playing' || !activePlayer || activePlayer.uid !== meta.userId) return;
        const pts = Math.max(0, Math.min(120, Math.floor(Number(msg.points) || 0)));
        const keepTurn = Boolean(msg.keepTurn);
        activePlayer.score += pts;
        if (activePlayer.score >= 100 || Boolean(msg.gameOver)) {
          const top = [...match.players].sort((a, b) => b.score - a.score)[0];
          match.status = 'finished';
          match.winnerUid = top?.uid || null;
          match.winnerName = top?.displayName || null;
        } else if (!keepTurn) {
          match.turnSeatIndex = (match.turnSeatIndex + 1) % match.players.length;
        }
        broadcastToRoom(room.id, { type: 'carrom:state', match });
        return;
      }
      if (type === 'carrom:reset') {
        match.status = 'playing';
        match.players.forEach((p) => { p.score = 0; });
        match.turnSeatIndex = 0;
        match.winnerUid = null;
        match.winnerName = null;
        match.roundNumber += 1;
        match.lastShot = null;
        broadcastToRoom(room.id, { type: 'carrom:state', match });
        return;
      }
      if (type === 'carrom:leave') {
        match.players = match.players.filter((p) => p.uid !== meta.userId);
        if (match.players.length === 0) {
          carromMatches.delete(room.id);
          broadcastToRoom(room.id, { type: 'carrom:state', match: null });
        } else {
          match.players.forEach((p, idx) => { p.seatIndex = idx; });
          match.turnSeatIndex = match.turnSeatIndex % match.players.length;
          broadcastToRoom(room.id, { type: 'carrom:state', match });
        }
        return;
      }
    }
  });

  ws.on('close', () => {
    leaveCurrentRoom(meta);
    clients.delete(peerId);
    broadcastGlobal({
      type: 'rooms:summary',
      rooms: Array.from(rooms.values()).map(serializeRoomSummary),
      onlineSockets: wss.clients.size,
    });
  });
});

// --- Frontend Mounting ---
async function start() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    // HMR is disabled in this environment: intercept /@vite/client so Vite never opens
    // a dead HMR WebSocket while preserving full CSS injection and client APIs.
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(`
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if (typeof document !== 'undefined') {
  document.querySelectorAll('style[data-vite-dev-id]').forEach((el) => sheetsMap.set(el.getAttribute('data-vite-dev-id'), el));
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => linkSheetsMap.set(el.getAttribute('data-vite-dev-id'), el));
}
let lastInsertedStyle;
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement('afterend', style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id="' + CSS.escape(id) + '"]').forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  const noop = () => {};
  return {
    data: {},
    accept: noop,
    acceptExports: noop,
    dispose: noop,
    prune: noop,
    decline: noop,
    invalidate: noop,
    on: noop,
    off: noop,
    send: noop,
  };
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay extends HTMLElement {
  constructor() { super(); }
}
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, ws: false, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html') || filePath.endsWith('sw.js') || filePath.endsWith('manifest.webmanifest')) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
          }
        },
      }),
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`TAFRAN CHAT server running on http://0.0.0.0:${PORT}`);
    startNextGreedyRound();
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
