import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, Coins, Lock, Megaphone, MessageCircle, Send, Trash2, Users } from 'lucide-react';
import { BRAND_ASSETS, formatCoins } from '../data/catalog';
import { sfx } from '../lib/sound';
import { MediaAvatar } from './MediaAvatar';
import { QuickLoansSection } from './QuickLoansSection';
import type { Language, MomentPost, NotificationRecord, UserProfile, WalletSummary } from '../types';

const WHISPER_COST = 300_000;

interface FriendItem {
  uid: string;
  tafranId: string;
  displayName: string;
  avatarUrl?: string;
  isOnline: boolean;
  vipLevel: number;
}

interface ServerDmItem {
  id: string;
  threadId: string;
  senderId: string;
  recipientId: string;
  senderName: string;
  senderAvatar?: string;
  text: string;
  createdAt: string;
}

interface MessagesViewProps {
  lang: Language;
  profile: UserProfile | null;
  wallet?: WalletSummary | null;
  whispers?: MomentPost[];
  roomsCount?: number;
  notifications: NotificationRecord[];
  authedFetch: (url: string, init?: RequestInit) => Promise<Response>;
  initialFriendUid?: string | null;
  onMarkNotifRead: (id: string) => void;
  onSignIn: () => void;
  onOpenMoments?: () => void;
  onSendWhisper?: (text: string) => Promise<{ ok?: boolean; roomsReached?: number; error?: string }>;
  onOpenAnonymousChat?: () => void;
  onOpenSearchFriends?: () => void;
  incomingDm?: ServerDmItem | null;
  onToast?: (msg: string) => void;
}

export const MessagesView: React.FC<MessagesViewProps> = ({
  lang,
  profile,
  wallet = null,
  whispers = [],
  roomsCount = 0,
  notifications,
  authedFetch,
  initialFriendUid,
  onMarkNotifRead,
  onSignIn,
  onOpenMoments,
  onSendWhisper,
  onOpenAnonymousChat,
  onOpenSearchFriends,
  incomingDm,
  onToast,
}) => {
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<'dms' | 'notifications'>('dms');
  const [friends, setFriends] = useState<FriendItem[]>([]);
  const [messages, setMessages] = useState<ServerDmItem[]>([]);
  const [selectedFriendUid, setSelectedFriendUid] = useState<string>(initialFriendUid || '');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Whisper state inside Messages
  const [whisperOpen, setWhisperOpen] = useState(false);
  const [whisperText, setWhisperText] = useState('');
  const [whisperSending, setWhisperSending] = useState(false);
  const [whisperError, setWhisperError] = useState<string | null>(null);
  const [whisperSuccess, setWhisperSuccess] = useState<string | null>(null);
  const whisperInputRef = useRef<HTMLTextAreaElement | null>(null);

  const loadDms = useCallback(async () => {
    if (!profile) return;
    try {
      const resp = await authedFetch('/api/dm/list');
      if (!resp.ok) return;
      const data = await resp.json();
      setFriends(Array.isArray(data.friends) ? data.friends : []);
      setMessages(Array.isArray(data.messages) ? data.messages : []);
    } catch {
      // ignore transient
    }
  }, [authedFetch, profile]);

  useEffect(() => {
    if (profile) void loadDms();
  }, [profile, loadDms]);

  useEffect(() => {
    if (initialFriendUid) setSelectedFriendUid(initialFriendUid);
  }, [initialFriendUid]);

  useEffect(() => {
    if (!incomingDm) return;
    setMessages((prev) => (prev.some((m) => m.id === incomingDm.id) ? prev : [...prev, incomingDm]));
  }, [incomingDm]);

  if (!profile) {
    return (
      <div className="rounded-3xl border border-[#EADFE2] bg-[#FBF8F9] p-10 text-center">
        <MessageCircle className="h-10 w-10 text-[#6E142C] mx-auto" />
        <h2 className="mt-4 text-lg font-bold text-[#1E1115]">{isAr ? 'الرسائل الخاصة والإشعارات' : 'Messages & Notifications'}</h2>
        <p className="mt-2 text-sm text-[#5E464E]">
          {isAr ? 'سجّل دخولك بحساب Google للوصول إلى محادثاتك الخاصة مع الأصدقاء.' : 'Sign in to chat with friends.'}
        </p>
        <button
          onClick={onSignIn}
          className="mt-5 min-h-[44px] rounded-xl bg-[#6E142C] px-6 text-sm font-bold text-white hover:bg-[#520D20]"
        >
          {isAr ? 'تسجيل الدخول بحساب Google' : 'Sign in with Google'}
        </button>
      </div>
    );
  }

  const activeFriend = friends.find((f) => f.uid === selectedFriendUid) || friends[0] || null;
  const threadMessages = activeFriend
    ? messages.filter(
        (m) =>
          (m.senderId === profile.uid && m.recipientId === activeFriend.uid) ||
          (m.senderId === activeFriend.uid && m.recipientId === profile.uid),
      )
    : [];

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!activeFriend) {
      setErr(isAr ? 'الرسائل الخاصة للأصدقاء فقط. أضف صديقاً أولاً من البحث بالآيدي.' : 'Add a friend first.');
      return;
    }
    const body = text.trim();
    if (!body) return;
    setSending(true);
    try {
      const resp = await authedFetch('/api/dm/send', {
        method: 'POST',
        body: JSON.stringify({ recipientId: activeFriend.uid, text: body }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setErr(data.error || (isAr ? 'تعذر إرسال الرسالة.' : 'Failed to send message.'));
        return;
      }
      if (data.message) {
        setMessages((prev) => (prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message]));
      }
      sfx.tap();
      setText('');
    } catch {
      setErr(isAr ? 'حدث خطأ في الاتصال.' : 'Network error.');
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const resp = await authedFetch(`/api/dm/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (resp.ok) setMessages((prev) => prev.filter((m) => m.id !== id));
    } catch {
      // ignore
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-5 pb-8" dir={isAr ? 'rtl' : 'ltr'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-[#6E142C]">{isAr ? 'الرسائل' : 'Messages'}</h1>
          <p className="text-[11px] text-[#5E464E] inline-flex items-center gap-1 mt-0.5">
            <Lock className="h-3 w-3 text-[#6E142C]" />
            {isAr ? 'ابقَ على تواصل مع دائرتك — الدردشة الخاصة بين الأصدقاء' : 'Direct messages are restricted to friends only'}
          </p>
        </div>
        <div className="grid grid-cols-3 gap-1 rounded-2xl bg-[#F6EEF1] p-1 border border-[#E5D5DA] w-full sm:w-auto">
          <button
            onClick={() => setTab('dms')}
            className={`min-h-[40px] rounded-xl px-4 text-xs font-extrabold transition whitespace-nowrap ${
              tab === 'dms' ? 'bg-[#6E142C] text-white shadow' : 'text-[#5E464E] hover:text-[#6E142C]'
            }`}
          >
            {isAr ? 'الرسائل' : 'Friends'}
          </button>
          <button
            onClick={() => setTab('notifications')}
            className={`min-h-[40px] rounded-xl px-4 text-xs font-extrabold transition whitespace-nowrap ${
              tab === 'notifications' ? 'bg-[#6E142C] text-white shadow' : 'text-[#5E464E] hover:text-[#6E142C]'
            }`}
          >
            {isAr ? `النظام (${unreadCount})` : `System (${unreadCount})`}
          </button>
          <button
            onClick={() => setTab('notifications')}
            className="min-h-[40px] rounded-xl px-4 text-xs font-extrabold transition whitespace-nowrap text-[#5E464E] hover:text-[#6E142C]"
          >
            {isAr ? 'الرسمية' : 'Official'}
          </button>
        </div>
      </div>

      {/* 3 Circular Luxury Top Buttons */}
      <div className="rounded-3xl border border-[#EADFE2] bg-gradient-to-l from-[#FDF4F6] via-white to-[#FBF8F9] px-4 py-4 grid grid-cols-3 gap-2 text-center shadow-sm">
        <button
          type="button"
          onClick={() => {
            sfx.tap();
            setTab('notifications');
          }}
          className="flex flex-col items-center gap-2 group active:scale-95 transition"
        >
          <span className="relative h-14 w-14 rounded-full bg-gradient-to-br from-[#6E142C] to-[#9E2A4B] shadow-md flex items-center justify-center text-2xl group-hover:scale-105 transition">
            👑
            {unreadCount > 0 && (
              <span className="absolute -top-1 -end-1 min-w-[20px] h-5 px-1 rounded-full bg-[#C89222] text-white text-[10px] font-black flex items-center justify-center tabular-nums">
                {unreadCount}
              </span>
            )}
          </span>
          <span className="text-[11px] font-extrabold text-[#6E142C]">{isAr ? 'الرسائل الرسمية' : 'Official'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            sfx.tap();
            setTab('notifications');
          }}
          className="flex flex-col items-center gap-2 group active:scale-95 transition"
        >
          <span className="h-14 w-14 rounded-full bg-gradient-to-br from-[#0F766E] to-[#14B8A6] shadow-md flex items-center justify-center text-white group-hover:scale-105 transition">
            <Bell className="h-6 w-6" />
          </span>
          <span className="text-[11px] font-extrabold text-[#0F766E]">{isAr ? 'رسائل النظام' : 'System'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            sfx.tap();
            if (onOpenMoments) onOpenMoments();
            else setTab('dms');
          }}
          className="flex flex-col items-center gap-2 group active:scale-95 transition"
        >
          <span className="h-14 w-14 rounded-full bg-gradient-to-br from-[#9D2459] to-[#C25586] shadow-md flex items-center justify-center text-2xl group-hover:scale-105 transition">
            💫
          </span>
          <span className="text-[11px] font-extrabold text-[#9D2459]">{isAr ? 'تفاعل' : 'Activity'}</span>
        </button>
      </div>

      {/* Dedicated Whisper Section (قسم همسة — داخل الرسائل مباشرة) */}
      <section
        aria-label={isAr ? 'قسم همسة' : 'Whisper Section'}
        className="rounded-3xl border-2 border-[#E8C56E]/75 bg-gradient-to-l from-[#4A0B1C] via-[#7A1429] to-[#9D2459] p-4 text-white shadow-[0_10px_26px_rgba(110,20,44,0.25)] space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="h-12 w-12 rounded-2xl bg-gradient-to-br from-[#FFE89A] to-[#C89222] text-[#4A0B1C] flex items-center justify-center shadow shrink-0">
              <Megaphone className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-black text-[#FFE28A]">
                  {isAr ? 'قسم همسة' : 'Whisper'}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-black/30 border border-[#FFE28A]/50 px-2 py-0.5 font-mono text-[10px] font-black text-[#FFE28A]">
                  <Coins className="h-3 w-3" />
                  300,000
                </span>
              </div>
              <p className="text-[11px] text-[#FFF3DB]/90">
                {isAr
                  ? 'أرسل همسة ذهبية لتصل فوراً إلى دردشة جميع الغرف الصوتية.'
                  : 'Broadcast a golden whisper to every live voice room chat.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sfx.tap();
              setWhisperOpen((v) => !v);
              setWhisperError(null);
              setWhisperSuccess(null);
              window.setTimeout(() => whisperInputRef.current?.focus(), 60);
            }}
            className="shrink-0 min-h-[40px] rounded-xl bg-gradient-to-b from-[#FFE68C] to-[#D4971B] px-4 text-xs font-black text-[#4A0B1C] shadow hover:brightness-105 transition"
          >
            {whisperOpen ? (isAr ? 'إغلاق' : 'Close') : (isAr ? 'إرسال همسة' : 'Send Whisper')}
          </button>
        </div>

        {whisperOpen && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setWhisperError(null);
              setWhisperSuccess(null);
              const clean = whisperText.trim();
              if (!clean) {
                setWhisperError(isAr ? 'اكتب نص الهمسة أولاً.' : 'Write your whisper first.');
                return;
              }
              if (!onSendWhisper) {
                setWhisperError(isAr ? 'خدمة الهمسة غير متاحة حالياً.' : 'Whisper unavailable.');
                return;
              }
              setWhisperSending(true);
              const res = await onSendWhisper(clean);
              setWhisperSending(false);
              if (res.error) {
                setWhisperError(res.error);
              } else {
                sfx.win();
                setWhisperText('');
                const msg = isAr
                  ? `تم إرسال همستك ووصلت إلى ${res.roomsReached ?? roomsCount} غرفة!`
                  : `Whisper delivered to ${res.roomsReached ?? roomsCount} rooms!`;
                setWhisperSuccess(msg);
                onToast?.(msg);
              }
            }}
            className="rounded-2xl bg-black/25 border border-[#FFE28A]/35 p-3 space-y-2.5"
          >
            <div className="flex items-center justify-between text-[11px] text-[#FFE28A]">
              <span className="font-bold">
                {isAr ? `التكلفة: ${formatCoins(WHISPER_COST)} كونز` : `Cost: ${formatCoins(WHISPER_COST)} COINS`}
              </span>
              {wallet && (
                <span className="font-mono font-black">
                  {isAr ? 'رصيدك:' : 'Balance:'} {formatCoins(wallet.balance)}
                </span>
              )}
            </div>
            <textarea
              ref={whisperInputRef}
              rows={2}
              maxLength={240}
              value={whisperText}
              onChange={(e) => setWhisperText(e.target.value)}
              placeholder={isAr ? 'اكتب همستك الذهبية لتظهر في كل الرومات...' : 'Write your golden whisper...'}
              className="w-full rounded-xl border border-[#FFE28A]/40 bg-white/95 p-2.5 text-xs sm:text-sm text-[#1E1115] placeholder:text-[#8E6D76] focus:outline-none focus:border-[#FFE28A] resize-none"
            />
            {whisperError && <p className="text-[11px] font-bold text-rose-200">{whisperError}</p>}
            {whisperSuccess && <p className="text-[11px] font-bold text-emerald-200">{whisperSuccess}</p>}
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={whisperSending || !whisperText.trim()}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-[#FFE68C] to-[#D4971B] px-5 text-xs font-black text-[#4A0B1C] disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {whisperSending ? (isAr ? 'جاري الإرسال...' : 'Sending...') : (isAr ? 'بث الهمسة الآن' : 'Broadcast Now')}
              </button>
            </div>
          </form>
        )}

        {whispers.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {whispers.slice(0, 8).map((w) => (
              <div
                key={w.id}
                className="min-w-[200px] max-w-[230px] shrink-0 rounded-2xl bg-white/95 p-2.5 text-[#1E1115] shadow-sm space-y-1"
              >
                <div className="flex items-center gap-2">
                  <MediaAvatar
                    src={w.authorAvatar || BRAND_ASSETS.logo}
                    alt={w.authorName}
                    className="h-7 w-7 rounded-full object-cover ring-1 ring-[#C89222] shrink-0"
                  />
                  <span className="text-[11px] font-black text-[#6E142C] truncate">{w.authorName}</span>
                </div>
                <p className="text-[11px] font-bold text-[#35111B] line-clamp-2 leading-snug">“{w.text}”</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Quick Loans Section (قسم السلف — أسفل قسم همسة مباشرة) */}
      <QuickLoansSection
        lang={lang}
        profile={profile}
        authedFetch={authedFetch}
        onSignIn={onSignIn}
        onToast={onToast}
      />

      {/* Separated Quick Cards */}
      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={() => onOpenAnonymousChat?.()}
          className="rounded-2xl border border-[#EADFE2] bg-[#FBF8F9] p-3 flex items-center gap-2.5 text-start hover:border-[#6E142C] transition"
        >
          <span className="h-10 w-10 rounded-full bg-[#6E142C]/10 text-lg flex items-center justify-center shrink-0">🎭</span>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-[#1E1115] truncate">{isAr ? 'دردشة اخفائية' : 'Anonymous'}</p>
            <p className="text-[10px] text-[#0F766E] font-semibold truncate">{isAr ? 'دردشة سريعة' : 'Quick match'}</p>
          </div>
        </button>

        <button
          onClick={() => onOpenSearchFriends?.()}
          className="rounded-2xl border border-[#CFE7E3] bg-[#EFFAF8] p-3 flex items-center gap-2.5 text-start hover:border-[#0F766E] transition"
        >
          <span className="h-10 w-10 rounded-full bg-[#0F766E]/12 flex items-center justify-center shrink-0">
            <Users className="h-5 w-5 text-[#0F766E]" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-[#1E1115] truncate">{isAr ? 'إضافة أصدقاء' : 'Add Friends'}</p>
            <p className="text-[10px] text-[#456D69] truncate">{isAr ? 'ابحث بالآيدي وتابع' : 'Search by ID'}</p>
          </div>
        </button>
      </div>

      {tab === 'dms' ? (
        friends.length === 0 ? (
          <div className="rounded-3xl border border-[#EADFE2] bg-[#FBF8F9] p-10 text-center space-y-3">
            <Lock className="h-10 w-10 text-[#6E142C] mx-auto" />
            <h2 className="text-base font-black text-[#1E1115]">
              {isAr ? 'لا يوجد أصدقاء بعد لمراسلتهم' : 'No friends yet to message'}
            </h2>
            <p className="text-xs text-[#5E464E] max-w-sm mx-auto">
              {isAr
                ? 'لحماية خصوصيتك، لا يمكن إرسال رسائل خاصة إلا للأشخاص المضافين في قائمة أصدقائك.'
                : 'For privacy, direct messages are allowed between friends only.'}
            </p>
            {onOpenSearchFriends && (
              <button
                onClick={onOpenSearchFriends}
                className="min-h-[42px] rounded-2xl bg-[#6E142C] px-6 text-xs font-black text-white hover:bg-[#520D20]"
              >
                {isAr ? 'البحث بالآيدي وإضافة أصدقاء' : 'Find Friends by ID'}
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Friends Sidebar */}
            <div className="rounded-2xl border border-[#EADFE2] bg-white p-3 space-y-2 h-fit shadow-sm">
              <h2 className="text-xs font-black text-[#6E142C] px-2 pt-1">
                {isAr ? `الأصدقاء (${friends.length})` : `Friends (${friends.length})`}
              </h2>
              <div className="space-y-1.5 max-h-[360px] overflow-y-auto">
                {friends.map((f) => {
                  const active = activeFriend?.uid === f.uid;
                  return (
                    <button
                      key={f.uid}
                      onClick={() => {
                        sfx.tap();
                        setSelectedFriendUid(f.uid);
                      }}
                      className={`w-full rounded-xl p-2.5 flex items-center gap-2.5 text-start transition ${
                        active
                          ? 'bg-[#FDF4F6] border border-[#6E142C]/40'
                          : 'bg-[#FBF8F9] border border-transparent hover:border-[#DECED3]'
                      }`}
                    >
                      <div className="relative shrink-0">
                        <MediaAvatar src={f.avatarUrl} alt={f.displayName} className="h-10 w-10 rounded-full object-cover" />
                        <span className={`absolute bottom-0 end-0 h-2.5 w-2.5 rounded-full border border-white ${f.isOnline ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-black text-[#1E1115] truncate">{f.displayName}</p>
                        <p className="text-[10px] font-mono text-[#6E142C] truncate">ID: {f.tafranId}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Conversation */}
            <div className="lg:col-span-2 rounded-2xl border border-[#EADFE2] bg-white p-4 flex flex-col gap-3 shadow-sm">
              {activeFriend && (
                <div className="flex items-center gap-2.5 pb-2.5 border-b border-[#EFE5E8]">
                  <MediaAvatar src={activeFriend.avatarUrl} alt={activeFriend.displayName} className="h-9 w-9 rounded-full object-cover" />
                  <div className="min-w-0">
                    <p className="text-sm font-black text-[#1E1115] truncate">{activeFriend.displayName}</p>
                    <p className="text-[10px] font-mono text-[#0F766E] font-bold">
                      {activeFriend.isOnline ? (isAr ? 'متصل الآن' : 'Online') : `ID: ${activeFriend.tafranId}`}
                    </p>
                  </div>
                </div>
              )}

              <div className="flex-1 space-y-2.5 min-h-[220px] max-h-[380px] overflow-y-auto px-1">
                {threadMessages.length === 0 ? (
                  <p className="py-16 text-center text-xs text-[#7D616B]">
                    {isAr ? 'لا توجد رسائل بعد. أرسل أول تحية لصديقك!' : 'No messages yet.'}
                  </p>
                ) : (
                  threadMessages.map((m) => {
                    const mine = m.senderId === profile.uid;
                    return (
                      <div
                        key={m.id}
                        className={`rounded-2xl p-3 border max-w-[85%] ${
                          mine ? 'ms-auto bg-[#6E142C] border-[#6E142C] text-white' : 'me-auto bg-[#FBF8F9] border-[#EADFE2] text-[#1E1115]'
                        }`}
                      >
                        <div className={`flex items-center justify-between gap-2 text-[10px] ${mine ? 'text-white/80' : 'text-[#7D616B]'}`}>
                          <span className="font-bold">{mine ? (isAr ? 'أنت' : 'You') : m.senderName}</span>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono">
                              {new Date(m.createdAt).toLocaleTimeString(isAr ? 'ar-YE' : 'en-US', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                            <button onClick={() => handleDelete(m.id)} aria-label="Delete" className="hover:text-rose-400">
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                        <p className="mt-1 text-xs sm:text-sm leading-relaxed">{m.text}</p>
                      </div>
                    );
                  })
                )}
              </div>

              {err && <p className="text-xs text-rose-600 font-semibold">{err}</p>}
              <form onSubmit={handleSend} className="flex items-center gap-2 pt-2 border-t border-[#EFE5E8]">
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  maxLength={1000}
                  placeholder={isAr ? 'اكتب رسالتك لصديقك...' : 'Write a message...'}
                  className="flex-1 min-h-[42px] rounded-xl border border-[#DECED3] bg-[#FBF8F9] px-3 text-xs sm:text-sm text-[#1E1115] focus:border-[#6E142C] focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !text.trim()}
                  className="min-h-[42px] rounded-xl bg-[#6E142C] px-4 text-xs font-black text-white inline-flex items-center gap-1.5 disabled:opacity-50 hover:bg-[#520D20]"
                >
                  <Send className="h-4 w-4" />
                  {isAr ? 'إرسال' : 'Send'}
                </button>
              </form>
            </div>
          </div>
        )
      ) : (
        <div className="rounded-2xl border border-[#EADFE2] bg-white divide-y divide-[#F2E6EA] shadow-sm">
          {notifications.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#7D616B]">
              <Bell className="h-8 w-8 text-[#6E142C]/50 mx-auto mb-2" />
              {isAr ? 'لا توجد إشعارات جديدة حالياً.' : 'No notifications right now.'}
            </div>
          ) : (
            notifications.map((n) => (
              <div key={n.id} className="p-4 flex items-start justify-between gap-3">
                <div>
                  <h3 className={`text-sm font-bold ${n.read ? 'text-[#5E464E]' : 'text-[#1E1115]'}`}>{n.title}</h3>
                  <p className="mt-0.5 text-xs text-[#7D616B]">{n.body}</p>
                </div>
                {!n.read && (
                  <button
                    onClick={() => onMarkNotifRead(n.id)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#6E142C] hover:underline whitespace-nowrap shrink-0"
                  >
                    <CheckCheck className="h-4 w-4" />
                    {isAr ? 'قراءة' : 'Mark read'}
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
