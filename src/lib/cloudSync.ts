import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase';

export interface CloudWalletRecord {
  uid: string;
  tafranId: string;
  displayName: string;
  balance: string;
  earningsBalance: string;
  totalSent: string;
  totalReceived: string;
  lastDailyClaim?: string;
  vipLevel?: number;
  vipExpiresAt?: string;
  frameId?: string;
  entranceId?: string;
  avatarUrl?: string;
  version: number;
  updatedAtMs?: number;
}

export type CloudEventKind = 'gift_support' | 'coin_transfer' | 'admin_recharge' | 'vip_grant';

export interface CloudEventRecord {
  id: string;
  kind: CloudEventKind;
  fromUid: string;
  fromName: string;
  toUid: string;
  toTafranId?: string;
  amount: string;
  note?: string;
  roomId?: string;
  giftId?: string;
  giftName?: string;
  vipLevel?: number;
  frameId?: string;
  entranceId?: string;
  avatarUrl?: string;
  claimed: boolean;
}

export interface CloudRoomRecord {
  ownerUid: string;
  roomId: string;
  ownerName: string;
  title: string;
  description?: string;
  category: 'popular' | 'new' | 'featured' | 'golden' | 'agency' | 'games';
  theme?: string;
  customImageUrl?: string;
  seatCount: number;
  isPrivate: boolean;
  isGolden?: boolean;
  pinnedNotice?: string;
  autoWelcomeMessage?: string;
  trophyTotal?: string;
  rocketProgress?: number;
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const NUMERIC_RE = /^[0-9]{1,30}$/;

function safeId(raw: string, prefix: string): string {
  const cleaned = String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  if (cleaned && VALID_ID_RE.test(cleaned)) return cleaned;
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function safeNumericStr(raw: unknown): string {
  const s = String(raw ?? '0').replace(/[^0-9]/g, '').slice(0, 30);
  return s && NUMERIC_RE.test(s) ? s : '0';
}

function safeStr(raw: unknown, maxLen: number): string {
  return String(raw ?? '').trim().slice(0, maxLen);
}

function safeNonEmptyStr(raw: unknown, fallback: string, maxLen: number): string {
  const s = safeStr(raw, maxLen);
  return s.length > 0 ? s : fallback;
}

function safeTafranId(raw: unknown): string {
  const cleaned = String(raw ?? '')
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0))
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(0, 16);
  return cleaned.length >= 2 ? cleaned : 'TF10001';
}

function safeCategory(raw: unknown): CloudRoomRecord['category'] {
  const v = String(raw || '');
  if (v === 'popular' || v === 'new' || v === 'featured' || v === 'golden' || v === 'agency' || v === 'games') {
    return v;
  }
  return 'new';
}

export async function loadCloudWallet(uid: string): Promise<CloudWalletRecord | null> {
  if (!uid || !VALID_ID_RE.test(uid)) return null;
  const ref = doc(db, 'userWallets', uid);
  try {
    let snap;
    try {
      snap = await getDocFromServer(ref);
    } catch {
      snap = await getDoc(ref);
    }
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: String(d.uid || uid),
      tafranId: safeTafranId(d.tafranId),
      displayName: safeNonEmptyStr(d.displayName, 'مستخدم طفران', 60),
      balance: safeNumericStr(d.balance),
      earningsBalance: safeNumericStr(d.earningsBalance),
      totalSent: safeNumericStr(d.totalSent),
      totalReceived: safeNumericStr(d.totalReceived),
      lastDailyClaim: d.lastDailyClaim ? safeStr(d.lastDailyClaim, 16) : undefined,
      vipLevel: typeof d.vipLevel === 'number' ? Math.max(0, Math.min(5, Math.floor(d.vipLevel))) : undefined,
      vipExpiresAt: d.vipExpiresAt ? safeStr(d.vipExpiresAt, 40) : undefined,
      frameId: d.frameId ? safeStr(d.frameId, 64) : undefined,
      entranceId: d.entranceId ? safeStr(d.entranceId, 64) : undefined,
      avatarUrl: d.avatarUrl ? safeStr(d.avatarUrl, 500) : undefined,
      version: Number(d.version || 0),
      updatedAtMs: d.updatedAt?.toDate ? d.updatedAt.toDate().getTime() : undefined,
    };
  } catch {
    return null;
  }
}

export async function saveCloudWallet(
  uid: string,
  wallet: {
    tafranId: string;
    displayName: string;
    balance: string;
    earningsBalance: string;
    totalSent: string;
    totalReceived: string;
    lastDailyClaim?: string | null;
  },
  extra?: {
    vipLevel?: number;
    vipExpiresAt?: string;
    frameId?: string;
    entranceId?: string;
    avatarUrl?: string;
    version?: number;
  },
): Promise<boolean> {
  if (!uid || !VALID_ID_RE.test(uid)) return false;
  try {
    const payload: Record<string, unknown> = {
      uid,
      tafranId: safeTafranId(wallet.tafranId),
      displayName: safeNonEmptyStr(wallet.displayName, 'مستخدم طفران', 60),
      balance: safeNumericStr(wallet.balance),
      earningsBalance: safeNumericStr(wallet.earningsBalance),
      totalSent: safeNumericStr(wallet.totalSent),
      totalReceived: safeNumericStr(wallet.totalReceived),
      version: Math.max(1, Math.floor(extra?.version ?? Date.now())),
      updatedAt: serverTimestamp(),
    };
    if (wallet.lastDailyClaim) payload.lastDailyClaim = safeStr(wallet.lastDailyClaim, 16);
    if (typeof extra?.vipLevel === 'number') {
      payload.vipLevel = Math.max(0, Math.min(5, Math.floor(extra.vipLevel)));
    }
    if (extra?.vipExpiresAt) payload.vipExpiresAt = safeStr(extra.vipExpiresAt, 40);
    if (extra?.frameId) payload.frameId = safeStr(extra.frameId, 64);
    if (extra?.entranceId) payload.entranceId = safeStr(extra.entranceId, 64);
    if (extra?.avatarUrl) payload.avatarUrl = safeStr(extra.avatarUrl, 500);
    await setDoc(doc(db, 'userWallets', uid), payload);
    return true;
  } catch (err) {
    console.warn('saveCloudWallet skipped:', err);
    return false;
  }
}

export async function createCloudEvent(params: {
  id?: string;
  kind: CloudEventKind;
  fromUid: string;
  fromName: string;
  toUid: string;
  toTafranId?: string;
  amount: string;
  note?: string;
  roomId?: string;
  giftId?: string;
  giftName?: string;
  vipLevel?: number;
  frameId?: string;
  entranceId?: string;
  avatarUrl?: string;
}): Promise<string | null> {
  if (!VALID_ID_RE.test(params.fromUid) || !VALID_ID_RE.test(params.toUid)) return null;
  const eventId = safeId(params.id || '', 'ev');
  try {
    const payload: Record<string, unknown> = {
      id: eventId,
      kind: params.kind,
      fromUid: params.fromUid,
      fromName: safeNonEmptyStr(params.fromName, 'مستخدم طفران', 60),
      toUid: params.toUid,
      amount: safeNumericStr(params.amount),
      claimed: false,
      createdAt: serverTimestamp(),
    };
    if (params.toTafranId) payload.toTafranId = safeStr(params.toTafranId, 24);
    if (params.note) payload.note = safeStr(params.note, 200);
    if (params.roomId) payload.roomId = safeStr(params.roomId, 64);
    if (params.giftId) payload.giftId = safeStr(params.giftId, 64);
    if (params.giftName) payload.giftName = safeStr(params.giftName, 80);
    if (typeof params.vipLevel === 'number') {
      payload.vipLevel = Math.max(0, Math.min(5, Math.floor(params.vipLevel)));
    }
    if (params.frameId) payload.frameId = safeStr(params.frameId, 64);
    if (params.entranceId) payload.entranceId = safeStr(params.entranceId, 64);
    if (params.avatarUrl) payload.avatarUrl = safeStr(params.avatarUrl, 500);
    await setDoc(doc(db, 'cloudEvents', eventId), payload);
    return eventId;
  } catch (err) {
    console.warn('createCloudEvent skipped:', err);
    return null;
  }
}

export async function markCloudEventClaimed(eventId: string): Promise<boolean> {
  if (!VALID_ID_RE.test(eventId)) return false;
  try {
    await updateDoc(doc(db, 'cloudEvents', eventId), {
      claimed: true,
      claimedAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    console.warn('markCloudEventClaimed skipped:', err);
    return false;
  }
}

export function subscribePendingCloudEvents(
  uid: string,
  onEvents: (events: CloudEventRecord[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'cloudEvents'),
    where('toUid', '==', uid),
    where('claimed', '==', false),
    limit(25),
  );
  return onSnapshot(
    q,
    (snap) => {
      const events: CloudEventRecord[] = snap.docs.map((d) => {
        const v = d.data();
        return {
          id: d.id,
          kind: (v.kind as CloudEventKind) || 'gift_support',
          fromUid: String(v.fromUid || ''),
          fromName: String(v.fromName || 'عضو'),
          toUid: String(v.toUid || uid),
          toTafranId: v.toTafranId ? String(v.toTafranId) : undefined,
          amount: safeNumericStr(v.amount),
          note: v.note ? String(v.note) : undefined,
          roomId: v.roomId ? String(v.roomId) : undefined,
          giftId: v.giftId ? String(v.giftId) : undefined,
          giftName: v.giftName ? String(v.giftName) : undefined,
          vipLevel: typeof v.vipLevel === 'number' ? v.vipLevel : undefined,
          frameId: v.frameId ? String(v.frameId) : undefined,
          entranceId: v.entranceId ? String(v.entranceId) : undefined,
          avatarUrl: v.avatarUrl ? String(v.avatarUrl) : undefined,
          claimed: Boolean(v.claimed),
        };
      });
      if (events.length > 0) onEvents(events);
    },
    () => {},
  );
}

export async function saveCloudRoom(room: CloudRoomRecord): Promise<boolean> {
  if (!room.ownerUid || !VALID_ID_RE.test(room.ownerUid)) return false;
  const ref = doc(db, 'cloudRooms', room.ownerUid);
  try {
    let existingCreatedAt: unknown = null;
    try {
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        existingCreatedAt = existingSnap.data().createdAt || null;
      }
    } catch {
      existingCreatedAt = null;
    }
    const payload: Record<string, unknown> = {
      ownerUid: room.ownerUid,
      roomId: safeNonEmptyStr(room.roomId, 'room1', 32),
      ownerName: safeNonEmptyStr(room.ownerName, 'طفران', 60),
      title: safeNonEmptyStr(room.title, 'غرفة صوتية', 80),
      category: safeCategory(room.category),
      seatCount: Math.min(16, Math.max(8, Math.floor(Number(room.seatCount) || 8))),
      isPrivate: Boolean(room.isPrivate),
      createdAt: existingCreatedAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (room.description) payload.description = safeStr(room.description, 300);
    if (room.theme) payload.theme = safeStr(room.theme, 64);
    if (room.customImageUrl && !room.customImageUrl.startsWith('data:')) {
      payload.customImageUrl = safeStr(room.customImageUrl, 500);
    }
    if (typeof room.isGolden === 'boolean') payload.isGolden = room.isGolden;
    if (room.pinnedNotice) payload.pinnedNotice = safeStr(room.pinnedNotice, 300);
    if (room.autoWelcomeMessage) payload.autoWelcomeMessage = safeStr(room.autoWelcomeMessage, 300);
    if (room.trophyTotal !== undefined) payload.trophyTotal = safeNumericStr(room.trophyTotal);
    if (typeof room.rocketProgress === 'number') {
      payload.rocketProgress = Math.max(0, Math.min(100, Math.floor(room.rocketProgress)));
    }
    await setDoc(ref, payload);
    return true;
  } catch (err) {
    console.warn('saveCloudRoom skipped:', err);
    return false;
  }
}

export async function deleteCloudRoom(ownerUid: string): Promise<boolean> {
  if (!ownerUid || !VALID_ID_RE.test(ownerUid)) return false;
  try {
    await deleteDoc(doc(db, 'cloudRooms', ownerUid));
    return true;
  } catch {
    return false;
  }
}

export function subscribeCloudRooms(onRooms: (rooms: CloudRoomRecord[]) => void): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'cloudRooms'), limit(60)),
    (snap) => {
      const list: CloudRoomRecord[] = snap.docs.map((d) => {
        const v = d.data();
        return {
          ownerUid: String(v.ownerUid || d.id),
          roomId: String(v.roomId || d.id),
          ownerName: String(v.ownerName || 'طفران'),
          title: String(v.title || 'غرفة صوتية'),
          description: v.description ? String(v.description) : '',
          category: safeCategory(v.category),
          theme: v.theme ? String(v.theme) : 'royal',
          customImageUrl: v.customImageUrl ? String(v.customImageUrl) : '',
          seatCount: Math.min(16, Math.max(8, Math.floor(Number(v.seatCount) || 8))),
          isPrivate: Boolean(v.isPrivate),
          isGolden: Boolean(v.isGolden),
          pinnedNotice: v.pinnedNotice ? String(v.pinnedNotice) : '',
          autoWelcomeMessage: v.autoWelcomeMessage ? String(v.autoWelcomeMessage) : '',
          trophyTotal: v.trophyTotal ? safeNumericStr(v.trophyTotal) : '0',
          rocketProgress: typeof v.rocketProgress === 'number' ? v.rocketProgress : 0,
        };
      });
      onRooms(list);
    },
    () => {},
  );
}

export async function saveAppConfig(
  configId: 'gifts' | 'settings' | 'discover' | 'games' | 'vipTiers' | 'superAdmins',
  payload: unknown,
  updatedBy: string,
): Promise<boolean> {
  if (!VALID_ID_RE.test(updatedBy)) return false;
  try {
    const json = JSON.stringify(payload);
    if (json.length > 395000) {
      console.warn(`saveAppConfig(${configId}) skipped: payload too large (${json.length})`);
      return false;
    }
    await setDoc(doc(db, 'appConfig', configId), {
      id: configId,
      payloadJson: json,
      updatedBy,
      version: Math.max(1, Date.now()),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    console.warn(`saveAppConfig(${configId}) skipped:`, err);
    return false;
  }
}

export function subscribeAppConfig<T = unknown>(
  configId: 'gifts' | 'settings' | 'discover' | 'games' | 'vipTiers' | 'superAdmins',
  onData: (payload: T, version: number) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'appConfig', configId),
    (snap) => {
      if (!snap.exists()) return;
      try {
        const d = snap.data();
        if (typeof d.payloadJson === 'string') {
          const parsed = JSON.parse(d.payloadJson) as T;
          onData(parsed, Number(d.version || 0));
        }
      } catch {
        // ignore malformed config json
      }
    },
    () => {},
  );
}

export async function recordCloudGiftLedger(params: {
  id?: string;
  kind: 'gift' | 'transfer' | 'exchange' | 'admin_recharge' | 'daily_reward' | 'vip_daily';
  fromUid: string;
  fromName: string;
  toUid: string;
  toName: string;
  amount: string;
  roomId?: string;
  giftId?: string;
  note?: string;
}): Promise<void> {
  if (!VALID_ID_RE.test(params.fromUid)) return;
  const txId = safeId(params.id || '', 'tx');
  try {
    const payload: Record<string, unknown> = {
      id: txId,
      kind: params.kind,
      fromUid: params.fromUid,
      fromName: safeNonEmptyStr(params.fromName, 'مستخدم', 80),
      toUid: safeNonEmptyStr(params.toUid, 'ROOM_HOST', 128),
      toName: safeNonEmptyStr(params.toName, 'أعضاء الغرفة', 80),
      amount: safeNumericStr(params.amount),
      createdAt: serverTimestamp(),
    };
    if (params.roomId) payload.roomId = safeStr(params.roomId, 64);
    if (params.giftId) payload.giftId = safeStr(params.giftId, 64);
    if (params.note) payload.note = safeStr(params.note, 200);
    await setDoc(doc(db, 'giftLedger', txId), payload);
  } catch {
    // non-fatal audit mirror
  }
}

export async function saveCloudVideoGift(params: {
  id?: string;
  fromUid: string;
  fromName: string;
  recipientUid: string;
  giftId: string;
  giftName: string;
  imageUrl?: string;
  durationDays: 10 | 20 | 30;
}): Promise<void> {
  if (!VALID_ID_RE.test(params.fromUid) || !VALID_ID_RE.test(params.recipientUid)) return;
  if (!params.imageUrl || params.imageUrl.startsWith('data:')) return;
  const docId = safeId(params.id || '', 'vg');
  const nowMs = Date.now();
  const durationDays = params.durationDays === 10 || params.durationDays === 20 ? params.durationDays : 30;
  try {
    const payload: Record<string, unknown> = {
      id: docId,
      fromUid: params.fromUid,
      fromName: safeNonEmptyStr(params.fromName, 'عضو', 60),
      recipientUid: params.recipientUid,
      giftId: safeNonEmptyStr(params.giftId, 'vip-gift', 64),
      giftName: safeNonEmptyStr(params.giftName, 'هدية VIP', 80),
      imageUrl: safeStr(params.imageUrl, 500),
      durationDays,
      receivedAt: new Date(nowMs).toISOString(),
      expiresAt: new Date(nowMs + durationDays * 24 * 60 * 60 * 1000).toISOString(),
      createdAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'videoGifts', docId), payload);
  } catch {
    // non-fatal VIP gift mirror
  }
}
