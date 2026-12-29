import React, { useState } from 'react';
import {
  Award,
  Ban,
  Brush,
  ClipboardList,
  Copy,
  Gift,
  Lock,
  Megaphone,
  MessageCircle,
  Mic,
  Music,
  Palette,
  Rocket,
  Settings,
  Share2,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
  Waves,
  X,
} from 'lucide-react';
import { BRAND_ASSETS, formatCoins, formatCompactCoins, ROOM_THEMES } from '../data/catalog';
import { sfx } from '../lib/sound';
import type { Language, LiveRoom, RoomSettingsConfig, RoomSettingsPatch, WalletSummary } from '../types';
import type { AppPreferences } from './AppSettingsView';

const DEFAULT_SETTINGS: RoomSettingsConfig = {
  allowGuestMic: true,
  allowGuestChat: true,
  allowGuestImages: true,
  ownerOnlySocialGames: false,
  ownerOnlyPk: false,
  ownerOnlySharedGames: false,
};

/* -------------------------------------------------------------------------- */
/* 1. Room Settings Modal (إعدادات المجموعة)                                   */
/* -------------------------------------------------------------------------- */
export const RoomSettingsModal: React.FC<{
  lang: Language;
  room: LiveRoom;
  isPrivileged: boolean;
  onClose: () => void;
  onSaveSettings: (patch: RoomSettingsPatch) => Promise<{ ok?: boolean; error?: string }>;
  onToast: (msg: string) => void;
}> = ({ lang, room, isPrivileged, onClose, onSaveSettings, onToast }) => {
  const isAr = lang === 'ar';
  const [settings, setSettings] = useState<RoomSettingsConfig>({
    ...DEFAULT_SETTINGS,
    ...(room.roomSettings || {}),
  });
  const [titleDraft, setTitleDraft] = useState(room.title || '');
  const [descDraft, setDescDraft] = useState(room.description || '');
  const [noticeDraft, setNoticeDraft] = useState(room.pinnedNotice || '');
  const [welcomeDraft, setWelcomeDraft] = useState(room.autoWelcomeMessage || '');
  const [themeDraft, setThemeDraft] = useState<LiveRoom['theme']>(room.theme || 'royal');
  const [seatCountDraft, setSeatCountDraft] = useState(room.seatCount || 10);
  const [diceCountDraft, setDiceCountDraft] = useState(room.diceCount || 5);
  const [pwdDraft, setPwdDraft] = useState('');
  const [subView, setSubView] = useState<'main' | 'blacklist' | 'log'>('main');
  const [saving, setSaving] = useState(false);

  const toggleItem = async (key: keyof RoomSettingsConfig) => {
    if (!isPrivileged) {
      onToast(isAr ? 'هذه الإعدادات للمالك والمشرفين فقط.' : 'Owner/Mod only.');
      return;
    }
    const next = { ...settings, [key]: !settings[key] };
    setSettings(next);
    sfx.tap();
    const res = await onSaveSettings({ [key]: next[key] });
    if (res.error) onToast(res.error);
  };

  const handleSaveMeta = async () => {
    if (!isPrivileged) return;
    setSaving(true);
    const res = await onSaveSettings({
      title: titleDraft.trim() || room.title,
      description: descDraft.trim(),
      pinnedNotice: noticeDraft.trim(),
      autoWelcomeMessage: welcomeDraft.trim(),
      theme: themeDraft,
      seatCount: seatCountDraft,
      diceCount: diceCountDraft,
    });
    setSaving(false);
    if (res.error) onToast(res.error);
    else {
      sfx.win();
      onToast(isAr ? 'تم حفظ معلومات المجموعة بنجاح!' : 'Room details saved!');
    }
  };

  const handleSavePassword = async () => {
    if (!isPrivileged) return;
    setSaving(true);
    const res = await onSaveSettings({ password: pwdDraft });
    setSaving(false);
    if (res.error) onToast(res.error);
    else {
      onToast(pwdDraft ? (isAr ? 'تم تفعيل كلمة المرور للغرفة.' : 'Password set.') : isAr ? 'أصبحت الغرفة عامة.' : 'Room is now public.');
      setPwdDraft('');
    }
  };

  const toggleRows: Array<{ key: keyof RoomSettingsConfig; ar: string; en: string }> = [
    { key: 'allowGuestMic', ar: 'الضيوف يطلعون الميكروفون', en: 'Allow guests on mic' },
    { key: 'allowGuestChat', ar: 'الضيوف يرسلون الرسائل', en: 'Allow guests to chat' },
    { key: 'allowGuestImages', ar: 'الضيوف يرسلون الصور', en: 'Allow guests to send images' },
    { key: 'ownerOnlySocialGames', ar: 'ألعاب اجتماعية مفتوحة فقط لصاحب الغرفة', en: 'Social games owner-only' },
    { key: 'ownerOnlyPk', ar: 'لا يفتح PK إلا مالك الغرفة', en: 'PK owner-only' },
    { key: 'ownerOnlySharedGames', ar: 'يفتح مالك الغرفة فقط الألعاب المشتركة', en: 'Shared games owner-only' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4" onClick={onClose}>
      <div className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl border border-[#D4AF37]/35 bg-[#120E09] p-5 space-y-4 max-h-[86vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-[#FDE68A]" />
            <h2 className="text-base font-black text-white">{isAr ? 'إعدادات المجموعة' : 'Group Settings'}</h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white"><X className="h-5 w-5" /></button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[
            { id: 'main' as const, label: isAr ? 'الإعدادات' : 'Settings' },
            { id: 'blacklist' as const, label: isAr ? `القائمة السوداء (${room.bannedUserIds?.length || 0})` : 'Blacklist' },
            { id: 'log' as const, label: isAr ? 'سجل العملية' : 'Activity Log' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setSubView(t.id)}
              className={`min-h-[36px] rounded-xl text-[11px] font-bold transition ${
                subView === t.id ? 'bg-[#9A6B16] text-white' : 'bg-[#060504] text-slate-300 border border-white/10'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {subView === 'main' && (
          <div className="space-y-3">
            {/* Group Profile Metadata (الصورة الرمزية / اسم المجموعة / مقدمة / إعلان / ترحيب تلقائي / خلفيات / مايك / نرد) */}
            <div className="rounded-2xl border border-white/10 bg-[#060504] p-3.5 space-y-3">
              <div className="flex items-center gap-3">
                <img
                  src={room.customImageUrl || BRAND_ASSETS.logo}
                  alt={room.title}
                  className="h-12 w-12 rounded-2xl object-cover ring-1 ring-[#D4AF37]/60 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-extrabold text-white">{isAr ? 'هوية المجموعة والرسائل' : 'Group Profile'}</p>
                  <p className="text-[10px] text-slate-400">
                    {isAr ? `رسوم المجموعة: ${formatCoins(room.groupFeeBadge || 500000)} · التزام بقواعد الاحترام` : 'Keep content respectful'}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-slate-300">{isAr ? 'اسم المجموعة' : 'Room Name'}</span>
                  <input
                    disabled={!isPrivileged}
                    value={titleDraft}
                    onChange={(e) => setTitleDraft(e.target.value)}
                    className="w-full min-h-[36px] rounded-xl border border-white/12 bg-[#140D21] px-3 text-xs text-white disabled:opacity-60"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-slate-300">{isAr ? 'مقدمة المجموعة' : 'Description'}</span>
                  <input
                    disabled={!isPrivileged}
                    value={descDraft}
                    onChange={(e) => setDescDraft(e.target.value)}
                    placeholder={isAr ? 'اكتب نبذة قصيرة عن الغرفة...' : 'Short room bio...'}
                    className="w-full min-h-[36px] rounded-xl border border-white/12 bg-[#140D21] px-3 text-xs text-white disabled:opacity-60"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-slate-300">{isAr ? 'إعلان المجموعة' : 'Announcement'}</span>
                  <input
                    disabled={!isPrivileged}
                    value={noticeDraft}
                    onChange={(e) => setNoticeDraft(e.target.value)}
                    placeholder={isAr ? 'إعلان مثبت يظهر في أعلى الغرفة...' : 'Pinned notice...'}
                    className="w-full min-h-[36px] rounded-xl border border-white/12 bg-[#140D21] px-3 text-xs text-white disabled:opacity-60"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-slate-300">{isAr ? 'ترحيب تلقائي (استخدم {name} لاسم العضو)' : 'Auto-Welcome'}</span>
                  <input
                    disabled={!isPrivileged}
                    value={welcomeDraft}
                    onChange={(e) => setWelcomeDraft(e.target.value)}
                    placeholder={isAr ? 'أهلاً وسهلاً بك يا {name} نورت الغرفة!' : 'Welcome {name}!'}
                    className="w-full min-h-[36px] rounded-xl border border-white/12 bg-[#140D21] px-3 text-xs text-white disabled:opacity-60"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-slate-300">{isAr ? 'المايك (عدد المقاعد)' : 'Mic Seats'}</span>
                  <select
                    disabled={!isPrivileged}
                    value={seatCountDraft}
                    onChange={(e) => setSeatCountDraft(Number(e.target.value))}
                    className="w-full min-h-[36px] rounded-xl border border-white/12 bg-[#140D21] px-2.5 text-xs text-white disabled:opacity-60"
                  >
                    {[8, 10, 12, 16].map((n) => (
                      <option key={n} value={n}>{n} {isAr ? 'مقعد' : 'seats'}</option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-slate-300">{isAr ? 'حجر النرد' : 'Dice Count'}</span>
                  <select
                    disabled={!isPrivileged}
                    value={diceCountDraft}
                    onChange={(e) => setDiceCountDraft(Number(e.target.value))}
                    className="w-full min-h-[36px] rounded-xl border border-white/12 bg-[#140D21] px-2.5 text-xs text-white disabled:opacity-60"
                  >
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#FDE68A]">
                    <Palette className="h-3.5 w-3.5" />
                    {isAr ? 'ألوان وثيم الغرفة (يتغير فوراً)' : 'Room Colors (Instant Live)'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(Object.values(ROOM_THEMES)).map((th) => {
                    const active = themeDraft === th.id;
                    return (
                      <button
                        key={th.id}
                        type="button"
                        disabled={!isPrivileged}
                        onClick={async () => {
                          setThemeDraft(th.id);
                          sfx.tap();
                          const res = await onSaveSettings({ theme: th.id });
                          if (res.error) onToast(res.error);
                          else onToast(isAr ? `تم تغيير لون الغرفة إلى ${th.nameAr} 🎨` : `Theme changed to ${th.nameEn}`);
                        }}
                        className={`min-h-[38px] rounded-xl px-2 flex items-center gap-2 text-[10px] font-bold border transition disabled:opacity-60 ${
                          active
                            ? 'border-[#FDE68A] bg-white/15 text-white ring-1 ring-[#FDE68A]/50'
                            : 'border-white/10 bg-[#140D21] text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <span
                          className="h-4 w-4 rounded-full border border-white/40 shrink-0 shadow-inner"
                          style={{ backgroundColor: th.swatchHex }}
                        />
                        <span className="truncate">{isAr ? th.nameAr : th.nameEn}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {isPrivileged && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveMeta()}
                  className="w-full min-h-[40px] rounded-xl bg-gradient-to-l from-[#9A6B16] to-[#D4AF37] text-xs font-black text-white disabled:opacity-50"
                >
                  {saving ? '...' : isAr ? 'حفظ معلومات المجموعة' : 'Save Room Info'}
                </button>
              )}
            </div>

            {/* Password lock */}
            <div className="rounded-2xl border border-white/10 bg-[#060504] p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <Lock className="h-4 w-4 text-[#D4AF37]" />
                  <span>{isAr ? 'كلمة السر' : 'Room Password'}</span>
                </div>
                <span className={`text-[11px] font-bold ${room.isLocked ? 'text-amber-300' : 'text-emerald-400'}`}>
                  {room.isLocked ? (isAr ? 'مقفلة بكلمة سر' : 'Locked') : isAr ? 'عامة' : 'Public'}
                </span>
              </div>
              <p className="text-[10px] text-slate-400">
                {isAr ? 'أي شخص يدخل الغرفة يحتاج كلمة المرور عند تفعيلها.' : 'Anyone entering will need the password.'}
              </p>
              {isPrivileged && (
                <div className="flex gap-2">
                  <input
                    value={pwdDraft}
                    onChange={(e) => setPwdDraft(e.target.value)}
                    placeholder={isAr ? 'أدخل كلمة سر جديدة (أو اتركه فارغاً لفتحها)' : 'New password (empty = public)'}
                    className="flex-1 min-h-[36px] rounded-xl border border-white/12 bg-[#140D21] px-3 text-xs text-white"
                  />
                  <button
                    disabled={saving}
                    onClick={handleSavePassword}
                    className="min-h-[36px] rounded-xl bg-[#D4AF37] px-3 text-xs font-black text-[#060504]"
                  >
                    {isAr ? 'تطبيق' : 'Apply'}
                  </button>
                </div>
              )}
            </div>

            {/* Group Support Boost */}
            <div className="rounded-2xl border border-[#D4AF37]/30 bg-gradient-to-l from-[#2A1544] to-[#120E09] p-3.5 flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-extrabold text-[#FDE68A]">{isAr ? 'دعم المجموعة' : 'Group Support'}</p>
                <p className="text-[10px] text-slate-300">
                  {isAr ? `إجمالي الدعم الحالي: ${room.groupSupportTotal || 0} نقطة · يشحن الصاروخ +10%` : `Total support: ${room.groupSupportTotal || 0}`}
                </p>
              </div>
              <button
                onClick={async () => {
                  sfx.tap();
                  const res = await onSaveSettings({ supportBoost: true });
                  if (res.error) onToast(res.error);
                  else onToast(isAr ? 'تم دعم المجموعة وشحن الصاروخ 🚀' : 'Boosted!');
                }}
                className="min-h-[36px] rounded-xl bg-gradient-to-l from-[#D4AF37] to-[#B45309] px-3.5 text-xs font-black text-[#060504]"
              >
                {isAr ? 'دعم الآن' : 'Boost'}
              </button>
            </div>

            {/* 6 Toggles */}
            <div className="rounded-2xl border border-white/10 bg-[#060504] divide-y divide-white/8">
              {toggleRows.map((row) => {
                const on = settings[row.key];
                return (
                  <button
                    key={row.key}
                    type="button"
                    onClick={() => toggleItem(row.key)}
                    className="w-full px-3.5 py-3 flex items-center justify-between gap-3 text-start hover:bg-white/5 transition"
                  >
                    <span className="text-xs font-semibold text-slate-100">{isAr ? row.ar : row.en}</span>
                    <span className={`relative w-11 h-6 rounded-full transition shrink-0 ${on ? 'bg-[#9A6B16]' : 'bg-white/15'}`}>
                      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? 'end-0.5' : 'start-0.5'}`} />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {subView === 'blacklist' && (
          <div className="space-y-2">
            {(room.bannedUserIds || []).length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
                <Ban className="h-6 w-6 opacity-40" />
                {isAr ? 'القائمة السوداء فارغة حالياً.' : 'Blacklist is empty.'}
              </p>
            ) : (
              (room.bannedUserIds || []).map((uid) => (
                <div key={uid} className="rounded-xl border border-white/10 bg-[#060504] px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-slate-200 truncate">{uid}</span>
                  {isPrivileged && (
                    <button
                      onClick={async () => {
                        const res = await onSaveSettings({ unbanUid: uid });
                        if (res.error) onToast(res.error);
                        else onToast(isAr ? 'تم رفع الحظر.' : 'Unbanned.');
                      }}
                      className="rounded-lg bg-emerald-600/25 px-3 py-1 text-[11px] font-bold text-emerald-300"
                    >
                      {isAr ? 'إلغاء الحظر' : 'Unban'}
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {subView === 'log' && (
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {(room.activityLog || []).length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
                <ClipboardList className="h-6 w-6 opacity-40" />
                {isAr ? 'لا توجد عمليات مسجلة بعد.' : 'No activity yet.'}
              </p>
            ) : (
              (room.activityLog || []).map((entry) => (
                <div key={entry.id} className="rounded-xl border border-white/8 bg-[#060504] px-3 py-2 text-xs">
                  <p className="text-white font-semibold">{entry.action}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">{entry.actorName}</p>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. Global Broadcast Modal (إذاعة عالمية — 2,000,000 كونز)                  */
/* -------------------------------------------------------------------------- */
export const GlobalBroadcastModal: React.FC<{
  lang: Language;
  onClose: () => void;
  onSend: (text: string) => Promise<{ ok?: boolean; error?: string }>;
  onToast: (msg: string) => void;
}> = ({ lang, onClose, onSend, onToast }) => {
  const isAr = lang === 'ar';
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-3xl border border-[#D4AF37]/45 bg-[#120E09] p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Megaphone className="h-5 w-5 text-[#FDE68A]" />
            <h2 className="text-base font-black text-white">{isAr ? 'إذاعة عالمية' : 'Global Broadcast'}</h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white"><X className="h-5 w-5" /></button>
        </div>

        <p className="rounded-xl bg-amber-500/10 border border-amber-500/25 px-3 py-2 text-[11px] text-amber-200 leading-relaxed">
          {isAr
            ? 'لا تبث محتوى غير لائق أو مسيء حتى لا يتعرض حسابك للتقييد. ستظهر رسالتك لجميع مستخدمي طفران شات.'
            : 'Please avoid inappropriate content. Your message broadcasts to all users.'}
        </p>

        <div className="space-y-1.5">
          <textarea
            value={text}
            maxLength={100}
            rows={3}
            onChange={(e) => setText(e.target.value)}
            placeholder={isAr ? 'اكتب رسالتك للإذاعة العالمية...' : 'Type your broadcast...'}
            className="w-full rounded-xl border border-white/15 bg-[#060504] p-3 text-sm text-white focus:border-[#9A6B16] focus:outline-none"
          />
          <p className="text-end font-mono text-[11px] text-slate-400">{text.length}/100</p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-white/15 bg-[#060504] text-xs font-bold text-slate-200"
          >
            {isAr ? 'إلغاء' : 'Cancel'}
          </button>
          <button
            type="button"
            disabled={sending || !text.trim()}
            onClick={async () => {
              setSending(true);
              const res = await onSend(text.trim());
              setSending(false);
              if (res.error) onToast(res.error);
              else {
                sfx.win();
                onToast(isAr ? 'تم إرسال الإذاعة العالمية لجميع الغرف!' : 'Broadcast sent!');
                onClose();
              }
            }}
            className="min-h-[44px] rounded-xl bg-gradient-to-l from-[#9A6B16] to-[#C58E22] text-xs font-black text-white disabled:opacity-50"
          >
            {sending ? '...' : isAr ? 'إرسال (2,000,000 كونز)' : 'Send (2M)'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Gather Users Modal (تجميع المستخدمون — 20,000 كونز)                     */
/* -------------------------------------------------------------------------- */
export const GatherUsersModal: React.FC<{
  lang: Language;
  roomTitle: string;
  onClose: () => void;
  onSend: () => Promise<{ ok?: boolean; error?: string }>;
  onToast: (msg: string) => void;
}> = ({ lang, roomTitle, onClose, onSend, onToast }) => {
  const isAr = lang === 'ar';
  const [sending, setSending] = useState(false);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="w-full max-w-sm rounded-3xl border border-[#D4AF37]/45 bg-[#120E09] p-6 space-y-5 text-center" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto h-14 w-14 rounded-2xl bg-[#9A6B16]/25 border border-[#D4AF37]/50 flex items-center justify-center">
          <Users className="h-7 w-7 text-[#FDE68A]" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-black text-white">{isAr ? 'تجميع المستخدمون' : 'Gather Users'}</h2>
          <p className="text-xs text-slate-300">
            {isAr
              ? `هل تريد تجميع المستخدمين ودعوتهم فوراً للدخول إلى «${roomTitle}»؟`
              : `Invite online users to join "${roomTitle}" now?`}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-white/15 bg-[#060504] text-xs font-bold text-slate-200"
          >
            {isAr ? 'إلغاء' : 'Cancel'}
          </button>
          <button
            type="button"
            disabled={sending}
            onClick={async () => {
              setSending(true);
              const res = await onSend();
              setSending(false);
              if (res.error) onToast(res.error);
              else {
                sfx.win();
                onToast(isAr ? 'تم إرسال نداء تجميع المستخدمين!' : 'Gather invite sent!');
                onClose();
              }
            }}
            className="min-h-[44px] rounded-xl bg-gradient-to-l from-[#9A6B16] to-[#C58E22] text-xs font-black text-white disabled:opacity-50"
          >
            {sending ? '...' : isAr ? 'إرسال (20,000 كونز)' : 'Send (20K)'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. Lucky Bag Modal (حقيبة الحظ: العالم / الغرفة)                           */
/* -------------------------------------------------------------------------- */
const WORLD_AMOUNTS = [
  { label: '1M', value: '1000000' },
  { label: '20M', value: '20000000' },
  { label: '50M', value: '50000000' },
  { label: '100M', value: '100000000' },
];
const WORLD_COUNTS = [30, 50, 70, 100];
const ROOM_AMOUNTS = [
  { label: '100K', value: '100000' },
  { label: '1M', value: '1000000' },
  { label: '2M', value: '2000000' },
  { label: '3M', value: '3000000' },
];
const ROOM_COUNTS = [3, 6, 10, 20];

export const LuckyBagModal: React.FC<{
  lang: Language;
  wallet: WalletSummary | null;
  onClose: () => void;
  onSend: (scope: 'world' | 'room', amount: string, count: number) => Promise<{ ok?: boolean; error?: string }>;
  onToast: (msg: string) => void;
}> = ({ lang, wallet, onClose, onSend, onToast }) => {
  const isAr = lang === 'ar';
  const [scope, setScope] = useState<'world' | 'room'>('room');
  const [amount, setAmount] = useState('1000000');
  const [count, setCount] = useState(10);
  const [sending, setSending] = useState(false);

  const amounts = scope === 'world' ? WORLD_AMOUNTS : ROOM_AMOUNTS;
  const counts = scope === 'world' ? WORLD_COUNTS : ROOM_COUNTS;

  const switchScope = (next: 'world' | 'room') => {
    setScope(next);
    setAmount(next === 'world' ? '1000000' : '1000000');
    setCount(next === 'world' ? 30 : 10);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-3xl border-2 border-[#FDE68A]/70 bg-gradient-to-b from-[#991B1B] via-[#7F1D1D] to-[#450A0A] p-5 space-y-4 shadow-[0_20px_70px_rgba(220,38,38,0.45)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🧧</span>
            <h2 className="text-lg font-black text-[#FDE68A]">{isAr ? 'حقيبة الحظ' : 'Lucky Bag'}</h2>
          </div>
          <button onClick={onClose} className="text-amber-100/80 hover:text-white"><X className="h-5 w-5" /></button>
        </div>

        {/* World / Room tabs */}
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-black/30 p-1">
          {([
            { id: 'world' as const, label: isAr ? 'العالم 🌍' : 'World' },
            { id: 'room' as const, label: isAr ? 'الغرفة 🏠' : 'Room' },
          ]).map((t) => (
            <button
              key={t.id}
              onClick={() => switchScope(t.id)}
              className={`min-h-[38px] rounded-xl text-xs font-black transition ${
                scope === t.id ? 'bg-[#FDE68A] text-[#7F1D1D]' : 'text-amber-100/80 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="space-y-2">
          <p className="text-[11px] font-bold text-amber-100">{isAr ? 'اختر قيمة الكونز:' : 'Coins Amount:'}</p>
          <div className="grid grid-cols-4 gap-2">
            {amounts.map((a) => (
              <button
                key={a.value}
                onClick={() => setAmount(a.value)}
                className={`min-h-[40px] rounded-xl border text-xs font-black font-mono transition ${
                  amount === a.value
                    ? 'border-[#FDE68A] bg-[#FDE68A] text-[#7F1D1D]'
                    : 'border-amber-200/30 bg-black/25 text-amber-100'
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-[11px] font-bold text-amber-100">{isAr ? 'عدد المستفيدين:' : 'Recipients Count:'}</p>
          <div className="grid grid-cols-4 gap-2">
            {counts.map((c) => (
              <button
                key={c}
                onClick={() => setCount(c)}
                className={`min-h-[40px] rounded-xl border text-xs font-black font-mono transition ${
                  count === c
                    ? 'border-[#FDE68A] bg-[#FDE68A] text-[#7F1D1D]'
                    : 'border-amber-200/30 bg-black/25 text-amber-100'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-amber-100/90 px-1">
          <span>{isAr ? 'رصيدك الحالي:' : 'Balance:'}</span>
          <span className="font-mono font-black text-[#FDE68A]">💎 {wallet ? formatCompactCoins(wallet.balance) : '0'}</span>
        </div>

        <button
          disabled={sending}
          onClick={async () => {
            setSending(true);
            const res = await onSend(scope, amount, count);
            setSending(false);
            if (res.error) onToast(res.error);
            else {
              sfx.win();
              onToast(isAr ? 'تم إطلاق حقيبة الحظ! 🧧' : 'Lucky Bag sent!');
              onClose();
            }
          }}
          className="w-full min-h-[48px] rounded-2xl bg-gradient-to-l from-[#FDE68A] via-[#F59E0B] to-[#FDE68A] text-sm font-black text-[#7F1D1D] shadow-lg hover:brightness-110 transition disabled:opacity-50"
        >
          {sending ? '...' : isAr ? 'إرسال حقيبة الحظ' : 'Send Lucky Bag'}
        </button>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. Rocket Event Modal (الصاروخ — 5 مراحل يومية)                            */
/* -------------------------------------------------------------------------- */
const ROCKET_STAGES = [
  { label: 'أخضر', color: 'from-emerald-500 to-green-600', threshold: 20, reward: '🍭 مصاصة' },
  { label: 'أزرق', color: 'from-sky-500 to-blue-600', threshold: 40, reward: '🖼️ إطار خاص' },
  { label: 'وردي', color: 'from-pink-500 to-rose-600', threshold: 60, reward: '🪙 50K كونز' },
  { label: 'بنفسجي', color: 'from-purple-500 to-violet-700', threshold: 80, reward: '💎 250K كونز' },
  { label: 'ذهبي مجنح', color: 'from-amber-400 to-yellow-500', threshold: 100, reward: '🏍️ دراجة حمراء' },
];

export const RocketEventModal: React.FC<{
  lang: Language;
  progress: number;
  onClose: () => void;
  onBoost: () => void;
  onQuickBoost?: () => Promise<void>;
}> = ({ lang, progress, onClose, onBoost, onQuickBoost }) => {
  const isAr = lang === 'ar';
  const pct = Math.min(100, Math.max(0, progress));
  const [boosting, setBoosting] = useState(false);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4" onClick={onClose}>
      <div
        className="relative w-full max-w-md overflow-hidden rounded-[28px] border-2 border-[#D4AF37]/60 bg-gradient-to-b from-[#1E1038] via-[#120922] to-[#08040E] p-5 space-y-4 shadow-[0_0_70px_rgba(212,175,55,0.32)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 h-44 w-44 rounded-full bg-gradient-to-b from-[#FDE68A]/30 via-amber-500/15 to-transparent blur-2xl" />

        <div className="relative flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="h-10 w-10 rounded-2xl bg-gradient-to-br from-[#FDE68A] via-[#D4AF37] to-[#B45309] flex items-center justify-center shadow-[0_0_24px_rgba(212,175,55,0.65)]">
              <Rocket className="h-5 w-5 text-[#110D08] -rotate-45" />
            </span>
            <div>
              <h2 className="text-base font-black text-[#FDE68A]">{isAr ? 'الصاروخ الملكي' : 'Royal Rocket'}</h2>
              <p className="text-[10px] text-amber-200/75">{isAr ? 'يرتفع بالهدايا والوقود الذهبي' : 'Rises with gifts & golden fuel'}</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-xl p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"><X className="h-5 w-5" /></button>
        </div>

        {/* Hero Launch Chamber */}
        <div className="relative rounded-2xl border border-[#D4AF37]/30 bg-black/45 p-4 flex flex-col items-center gap-2.5">
          <div className="relative h-24 w-24 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full border-2 border-[#D4AF37]/25" />
            <div
              className="absolute inset-0 rounded-full border-2 border-[#FDE68A] transition-all duration-700"
              style={{ clipPath: `inset(${100 - pct}% 0 0 0)` }}
            />
            <div
              className="relative flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-[#9A6B16] via-[#B45309] to-[#FDE68A] shadow-[0_0_32px_rgba(251,191,36,0.55)] transition-transform duration-500"
              style={{ transform: `translateY(${-((pct / 100) * 8)}px)` }}
            >
              <span className={`text-3xl ${pct >= 80 ? 'animate-bounce' : ''}`}>🚀</span>
            </div>
          </div>
          <div className="text-center">
            <p className="font-mono text-2xl font-black text-[#FDE68A]">{pct}%</p>
            <p className="text-[11px] font-bold text-slate-300">
              {pct >= 90
                ? (isAr ? 'جاهز للإقلاع والانفجار!' : 'Ready for liftoff!')
                : (isAr ? 'أرسل الهدايا لرفع الصاروخ وإشعال الجوائز' : 'Send gifts to lift the rocket!')}
            </p>
          </div>
        </div>

        {/* 5 rocket stages */}
        <div className="grid grid-cols-5 gap-1.5">
          {ROCKET_STAGES.map((st, idx) => {
            const reached = pct >= st.threshold;
            return (
              <div
                key={st.label}
                className={`rounded-2xl border p-1.5 flex flex-col items-center gap-0.5 text-center transition ${
                  reached
                    ? 'border-[#FDE68A] bg-gradient-to-b from-[#D4AF37]/25 to-[#9A6B16]/20 shadow-[0_0_12px_rgba(212,175,55,0.3)]'
                    : 'border-white/10 bg-black/35 opacity-60'
                }`}
              >
                <div className={`h-8 w-8 rounded-full bg-gradient-to-b ${st.color} flex items-center justify-center text-sm shadow`}>
                  🚀
                </div>
                <span className="text-[9px] font-bold text-white leading-tight">{st.label}</span>
                <span className="text-[8px] text-[#FDE68A]">{st.reward}</span>
                <span className="text-[8px] font-mono text-slate-300">{idx + 1}/5</span>
              </div>
            );
          })}
        </div>

        {/* Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-white">
            <span>{isAr ? 'شحن محرك الإقلاع' : 'Launch Thruster'}</span>
            <span className="font-mono text-[#FDE68A]">{pct}%</span>
          </div>
          <div className="h-3.5 rounded-full bg-black/60 overflow-hidden border border-[#D4AF37]/30 p-0.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#9A6B16] via-[#EC4899] via-[#F59E0B] to-[#FDE68A] transition-all duration-500 shadow-[0_0_14px_rgba(253,230,138,0.65)]"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onBoost}
            className="min-h-[44px] rounded-xl bg-gradient-to-l from-[#B45309] via-[#D4AF37] to-[#F59E0B] text-xs font-black text-[#060504] flex items-center justify-center gap-1.5 shadow-[0_0_20px_rgba(212,175,55,0.4)] hover:brightness-110 transition"
          >
            <Gift className="h-4 w-4" />
            {isAr ? 'أرسل هدية للرفع' : 'Gift to Lift'}
          </button>
          {onQuickBoost && (
            <button
              type="button"
              disabled={boosting}
              onClick={async () => {
                setBoosting(true);
                try {
                  await onQuickBoost();
                } finally {
                  setBoosting(false);
                }
              }}
              className="min-h-[44px] rounded-xl border border-[#D4AF37]/60 bg-gradient-to-l from-[#82550E] to-[#C58E22] text-xs font-black text-white flex items-center justify-center gap-1.5 hover:brightness-110 disabled:opacity-60 transition"
            >
              <Rocket className="h-4 w-4" />
              {boosting ? '...' : isAr ? 'دفع وإطلاق الصاروخ' : 'Boost & Launch'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. Categorized Sticker & Emoji Drawer (4 تبويبات ملصقات ورموز تعبيرية)      */
/* -------------------------------------------------------------------------- */
const FUNNY_SOUND_STICKERS: Array<{ emoji: string; label: string; soundTag: string }> = [
  { emoji: '😘', label: 'بوسة', soundTag: '🔊 صوت بوس' },
  { emoji: '💋', label: 'بوس', soundTag: '🔊 مواه!' },
  { emoji: '💨', label: 'فسو', soundTag: '🔊 صوت فسو' },
  { emoji: '🫣', label: 'فسا', soundTag: '🔊 هسسس' },
  { emoji: '💩', label: 'ضرط', soundTag: '🔊 صوت ضرط' },
  { emoji: '💖', label: 'قلوب', soundTag: '🔊 رنين حب' },
  { emoji: '❤️', label: 'قلب', soundTag: '🔊 نبض قلب' },
  { emoji: '🤣', label: 'ضحك', soundTag: '🔊 ههههه' },
  { emoji: '🥰', label: 'غرام', soundTag: '🔊 قلوب' },
  { emoji: '😍', label: 'إعجاب', soundTag: '🔊 قلوب' },
  { emoji: '😂', label: 'فطس', soundTag: '🔊 ضحك' },
  { emoji: '🔥', label: 'نار', soundTag: 'تفاعل' },
];

const STICKER_TABS = [
  {
    id: 'funny',
    label: 'مضحكة وصوتية 🤣',
    items: FUNNY_SOUND_STICKERS.map((x) => x.emoji),
  },
  {
    id: 'classic',
    label: 'إيموجي',
    items: ['😘', '😂', '😡', '🤑', '🤐', '😍', '🥳', '😎', '🤩', '😭', '🥰', '🤯', '😇', '🤤', '😴', '🤗'],
  },
  {
    id: 'actions',
    label: 'تفاعلات',
    items: ['🙄', '😅', '👏', '🤫', '🤷', '🙏', '👍', '🔥', '💯', '👑', '💎', '💪', '🎉', '✨', '❤️', '💔'],
  },
  {
    id: 'party',
    label: 'حفلات وتحية',
    items: ['🥁', '🪕', '🎺', '🕶️', '💖', 'Thank You', 'Welcome', 'Sorry', 'Bye~', '🏀', '⚽', '🎊', '🎤', '🎶', '🌟', '🚀'],
  },
];

export const StickerDrawerModal: React.FC<{
  lang: Language;
  onClose: () => void;
  onPick: (sticker: string) => void;
}> = ({ lang, onClose, onPick }) => {
  const [tabId, setTabId] = useState('funny');
  const activeTab = STICKER_TABS.find((t) => t.id === tabId) || STICKER_TABS[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A0610]/70 backdrop-blur-sm p-3" onClick={onClose}>
      <div
        className="relative w-full max-w-sm mt-10 rounded-[30px] border-[2.5px] border-[#F5C542] bg-gradient-to-b from-[#FBF4F8] via-[#F2E6F2] to-[#E6DCF0] shadow-[0_18px_50px_rgba(74,11,28,0.55),0_0_28px_rgba(245,197,66,0.35)] overflow-visible"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Ornate Crowned Golden Lion Crest Header */}
        <div className="pointer-events-none absolute -top-11 left-1/2 -translate-x-1/2 flex flex-col items-center z-20">
          <span className="text-lg leading-none -mb-2 drop-shadow-[0_2px_6px_rgba(212,175,55,0.9)]">👑</span>
          <div className="h-[64px] w-[64px] rounded-full border-[3px] border-[#FFE28A] bg-gradient-to-b from-[#FFE68C] via-[#D49A21] to-[#8C5B0B] shadow-[0_8px_22px_rgba(74,11,28,0.45)] flex items-center justify-center">
            <span className="text-[36px] leading-none">🦁</span>
          </div>
        </div>

        {/* Top Gold Header Strip & Close Button */}
        <div className="pt-9 px-3.5 pb-2.5 flex flex-col items-center gap-2 border-b border-[#D4AF37]/40 bg-gradient-to-b from-[#FFF9ED] to-transparent rounded-t-[28px]">
          <h3 className="text-base font-black text-[#6E142C] tracking-tight">
            {lang === 'ar' ? 'إيموجي وصوتية' : 'Sound Emojis'}
          </h3>
          <div className="flex items-center justify-between gap-2 w-full">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar flex-1">
              {STICKER_TABS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTabId(t.id)}
                  className={`min-h-[34px] shrink-0 rounded-full px-3 text-[11px] font-black transition ${
                    tabId === t.id
                      ? 'royal-gold-btn'
                      : 'bg-white/90 text-[#5C2332] border border-[#D4AF37]/50 hover:bg-[#FFF6E5]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <button
              onClick={onClose}
              aria-label="Close"
              className="h-8 w-8 rounded-full royal-crimson-btn flex items-center justify-center shrink-0"
            >
              <X className="h-4 w-4 text-[#FFE28A]" />
            </button>
          </div>
        </div>

        {/* 3x3 Iridescent Glassmorphic Emoji Tiles */}
        <div className="p-3">
          {tabId === 'funny' ? (
            <div className="grid grid-cols-3 gap-2.5 max-h-[50dvh] overflow-y-auto no-scrollbar pb-1">
              {FUNNY_SOUND_STICKERS.map((entry) => (
                <button
                  key={entry.emoji}
                  onClick={() => {
                    onPick(entry.emoji);
                    onClose();
                  }}
                  className="royal-emoji-tile min-h-[96px] rounded-[20px] hover:scale-[1.04] active:scale-95 flex flex-col items-center justify-center gap-1 p-2 transition"
                >
                  <span className="text-[40px] leading-none drop-shadow-[0_4px_6px_rgba(74,11,28,0.22)]">{entry.emoji}</span>
                  <span className="text-[12px] font-black text-[#4A0B1C] leading-tight">{entry.label}</span>
                  <span className="text-[9px] font-bold text-[#6E4D57] leading-tight">{entry.soundTag}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-2 max-h-[50dvh] overflow-y-auto no-scrollbar pb-1">
              {activeTab.items.map((item) => {
                const isTextSticker = item.length > 4;
                return (
                  <button
                    key={item}
                    onClick={() => {
                      sfx.tap();
                      onPick(item);
                      onClose();
                    }}
                    className={`royal-emoji-tile min-h-[56px] rounded-2xl hover:scale-[1.04] flex items-center justify-center transition ${
                      isTextSticker ? 'text-[10.5px] font-black text-[#4A0B1C] px-1.5' : 'text-2xl'
                    }`}
                  >
                    {isTextSticker ? (
                      <span className="inline-flex items-center gap-1">
                        <Sparkles className="h-3 w-3 text-[#C89222]" />
                        {item}
                      </span>
                    ) : (
                      item
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Royal Burgundy Footer Strip */}
        <div className="rounded-b-[28px] bg-gradient-to-b from-[#7A1830] to-[#4A0B1C] border-t border-[#FFE28A]/60 px-4 py-2.5 text-center">
          <p className="text-[10.5px] font-bold text-[#FFF3DB] leading-snug">
            {lang === 'ar'
              ? 'يظهر الإيموجي متحركاً داخل دائرة المايك مع صوت مضحك يُسمع لجميع أعضاء الغرفة!'
              : 'Animated emoji plays right inside your mic seat with sound for everyone!'}
          </p>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 7. Invite Friends Sheet (ادعو أصدقاء: واتساب / نسخ الرابط / جهات الاتصال)   */
/* -------------------------------------------------------------------------- */
export const InviteFriendsModal: React.FC<{
  lang: Language;
  room: LiveRoom;
  onClose: () => void;
  onToast: (msg: string) => void;
}> = ({ lang, room, onClose, onToast }) => {
  const isAr = lang === 'ar';
  const shareUrl = `${window.location.origin}?room=${encodeURIComponent(room.id)}`;
  const shareText = isAr
    ? `تعال وانضم معنا في غرفة «${room.title}» على تطبيق طفران شات! ${shareUrl}`
    : `Join "${room.title}" on Tafran Chat! ${shareUrl}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      onToast(isAr ? 'تم نسخ رابط الغرفة بنجاح!' : 'Room link copied!');
    } catch {
      onToast(shareUrl);
    }
    onClose();
  };

  const shareContacts = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: room.title, text: shareText, url: shareUrl });
        onClose();
        return;
      } catch {
        // fallback to copy
      }
    }
    await copyLink();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-md rounded-t-3xl border-t border-white/15 bg-[#140E22] p-5 space-y-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-base font-black text-white">{isAr ? 'ادعو أصدقاء' : 'Invite Friends'}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white"><X className="h-5 w-5" /></button>
        </div>

        <div className="grid grid-cols-3 gap-4 text-center">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onClose}
            className="flex flex-col items-center gap-2 group"
          >
            <div className="h-14 w-14 rounded-full bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center group-hover:scale-105 transition">
              <MessageCircle className="h-6 w-6 text-emerald-300" />
            </div>
            <span className="text-xs font-bold text-white">WhatsApp</span>
          </a>

          <button onClick={copyLink} className="flex flex-col items-center gap-2 group">
            <div className="h-14 w-14 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/50 flex items-center justify-center group-hover:scale-105 transition">
              <Copy className="h-6 w-6 text-[#FDE68A]" />
            </div>
            <span className="text-xs font-bold text-white">{isAr ? 'انسخ الرابط' : 'Copy Link'}</span>
          </button>

          <button onClick={shareContacts} className="flex flex-col items-center gap-2 group">
            <div className="h-14 w-14 rounded-full bg-[#9A6B16]/20 border border-[#D4AF37]/50 flex items-center justify-center group-hover:scale-105 transition">
              <Share2 className="h-6 w-6 text-[#FDE68A]" />
            </div>
            <span className="text-xs font-bold text-white">{isAr ? 'جهات الاتصال' : 'Contacts'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 8. Room Profile Card Sheet (بطاقة المجموعة: الملف الشخصي / مسابقة)          */
/* -------------------------------------------------------------------------- */
export const RoomProfileCardModal: React.FC<{
  lang: Language;
  room: LiveRoom;
  userRole?: 'owner' | 'co-owner' | 'mod' | 'member';
  isPrivileged?: boolean;
  onClose: () => void;
  onOpenSettings: () => void;
  onOpenColors?: () => void;
  onOpenInvite?: () => void;
  onOpenBoost: () => void;
}> = ({ lang, room, userRole = 'member', isPrivileged = false, onClose, onOpenSettings, onOpenColors, onOpenInvite, onOpenBoost }) => {
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<'profile' | 'contest'>('profile');
  const contribution = 825_000_000 + room.messages.reduce((s, m) => s + (m.giftValue || 0), 0);
  const roleLabelAr =
    userRole === 'owner'
      ? 'مالك الغرفة · صلاحيات كاملة'
      : userRole === 'co-owner'
        ? 'شريك مالك · صلاحيات إشراف'
        : userRole === 'mod'
          ? 'مشرف الغرفة · إدارة المايكات والأعضاء'
          : 'عضو في الغرفة · عرض المعلومات فقط';
  const roleLabelEn =
    userRole === 'owner'
      ? 'Owner · Full Permissions'
      : userRole === 'co-owner'
        ? 'Co-Owner · Moderation'
        : userRole === 'mod'
          ? 'Moderator · Seats & Chat'
          : 'Member · View Info';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-[2px] p-0 sm:p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-t-[26px] sm:rounded-3xl border border-white/15 bg-[#0B090E]/92 backdrop-blur-xl overflow-hidden max-h-[82dvh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        {/* Cover */}
        <div className="relative h-24 bg-gradient-to-br from-[#5C3B08] via-[#2B1F0E] to-[#060504]">
          <img
            src={room.customImageUrl || BRAND_ASSETS.heroLounge}
            alt={room.title}
            className="h-full w-full object-cover opacity-55"
          />
          <button
            onClick={onClose}
            className="absolute top-3 end-3 rounded-full bg-black/55 px-3 py-1 text-[11px] font-bold text-white hover:bg-black/80"
          >
            {isAr ? 'إغلاق' : 'Close'}
          </button>
        </div>

        <div className="p-4 pt-0 space-y-3.5 overflow-y-auto">
          <div className="-mt-8 flex items-end gap-3">
            <img
              src={room.customImageUrl || BRAND_ASSETS.logo}
              alt={room.title}
              className="h-16 w-16 rounded-2xl object-cover border-2 border-[#FDE68A] shadow-xl shrink-0"
            />
            <div className="min-w-0 pb-0.5">
              <h2 className="text-base font-black text-white truncate">{room.title}</h2>
              <p className="font-mono text-[11px] text-[#FDE68A] truncate">ID: {room.id.slice(0, 12)}</p>
            </div>
          </div>

          {/* User Permissions Summary */}
          <div className="rounded-xl border border-[#D4AF37]/30 bg-white/5 px-3 py-2 flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-300 font-semibold">{isAr ? 'صلاحياتك' : 'Permissions'}</span>
            <span className={`font-bold text-[11px] ${isPrivileged ? 'text-[#FDE68A]' : 'text-slate-200'}`}>
              {isAr ? roleLabelAr : roleLabelEn}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-black/40 p-1">
            {([
              { id: 'profile' as const, label: isAr ? 'معلومات الغرفة' : 'Room Info' },
              { id: 'contest' as const, label: isAr ? 'مسابقة' : 'Contest' },
            ]).map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`min-h-[36px] rounded-xl text-xs font-extrabold transition ${
                  tab === t.id ? 'bg-[#9A6B16] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'profile' ? (
            <div className="space-y-3">
              {/* Members Row */}
              <div className="rounded-2xl border border-white/10 bg-black/35 p-3 space-y-2">
                <p className="text-[11px] font-bold text-slate-300">
                  {isAr ? `الأعضاء المتواجدون (${room.memberCount})` : `Members (${room.memberCount})`}
                </p>
                <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                  {room.members.slice(0, 10).map((m) => (
                    <img
                      key={m.peerId}
                      src={m.avatarUrl || BRAND_ASSETS.logo}
                      alt={m.displayName}
                      title={m.displayName}
                      referrerPolicy="no-referrer"
                      className="h-9 w-9 rounded-full object-cover ring-1 ring-[#D4AF37]/50 shrink-0"
                    />
                  ))}
                </div>
              </div>

              {/* Contribution & Owner */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl border border-white/10 bg-black/35 p-3 space-y-1">
                  <p className="text-[10px] text-slate-400">{isAr ? 'مساهمة الغرفة' : 'Contribution'}</p>
                  <p className="font-mono text-sm font-black text-[#FDE68A] inline-flex items-center gap-1">
                    <Trophy className="h-3.5 w-3.5 text-[#D4AF37]" />
                    {formatCompactCoins(room.trophyTotal || String(contribution))}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/35 p-3 space-y-1">
                  <p className="text-[10px] text-slate-400">{isAr ? 'مالك الغرفة' : 'Room Owner'}</p>
                  <p className="text-xs font-black text-white truncate">{room.ownerName || (isAr ? 'المالك' : 'Owner')}</p>
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/35 p-3 space-y-2 text-xs">
                <div>
                  <p className="text-[10px] text-slate-400">{isAr ? 'وصف الغرفة' : 'Description'}</p>
                  <p className="text-slate-100 mt-0.5">{room.description || (isAr ? 'أهلاً بالجميع في سهرتنا!' : 'Welcome!')}</p>
                </div>
                {room.pinnedNotice && (
                  <div className="border-t border-white/8 pt-2">
                    <p className="text-[10px] text-[#FDE68A]">{isAr ? 'إعلان الغرفة' : 'Announcement'}</p>
                    <p className="text-slate-100 mt-0.5">{room.pinnedNotice}</p>
                  </div>
                )}
              </div>

              {/* Action Buttons (Settings, Colors, Share, Boost) */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  onClick={() => {
                    onClose();
                    onOpenSettings();
                  }}
                  className="min-h-[42px] rounded-xl bg-[#9A6B16] text-xs font-black text-white inline-flex items-center justify-center gap-1.5"
                >
                  <Settings className="h-4 w-4" />
                  {isAr ? 'إعدادات الغرفة' : 'Room Settings'}
                </button>
                <button
                  onClick={() => {
                    onClose();
                    onOpenBoost();
                  }}
                  className="min-h-[42px] rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/15 text-xs font-black text-[#FDE68A]"
                >
                  {isAr ? 'دعم الغرفة 🚀' : 'Boost Room'}
                </button>
                {onOpenColors && (
                  <button
                    onClick={() => {
                      onClose();
                      onOpenColors();
                    }}
                    className="min-h-[40px] rounded-xl border border-white/15 bg-white/5 text-xs font-bold text-white inline-flex items-center justify-center gap-1.5"
                  >
                    <Palette className="h-4 w-4 text-[#FDE68A]" />
                    {isAr ? 'ألوان الغرفة' : 'Room Colors'}
                  </button>
                )}
                {onOpenInvite && (
                  <button
                    onClick={() => {
                      onClose();
                      onOpenInvite();
                    }}
                    className="min-h-[40px] rounded-xl border border-white/15 bg-white/5 text-xs font-bold text-white inline-flex items-center justify-center gap-1.5"
                  >
                    <Share2 className="h-4 w-4 text-sky-300" />
                    {isAr ? 'مشاركة الغرفة' : 'Share Room'}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="py-8 text-center space-y-2">
              <p className="text-3xl">🏆</p>
              <p className="text-sm font-black text-white">{isAr ? 'مسابقة السهرة المفتوحة' : 'Open Lounge Contest'}</p>
              <p className="text-xs text-slate-400">
                {isAr
                  ? 'نشاط جماعي ترفيهي بدون تارجت — أكثر الأعضاء تفاعلاً يحصلون على ميداليات وألقاب.'
                  : 'Entertainment-only room contest with zero targets.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 9. Basic Tools Drawer (الأدوات الأساسية — نافذة سفلية شفافة)               */
/* -------------------------------------------------------------------------- */
export const BasicToolsDrawer: React.FC<{
  lang: Language;
  noiseSuppression: boolean;
  onClose: () => void;
  onGather: () => void;
  onBroadcast: () => void;
  onMusic: () => void;
  onInvite: () => void;
  onEffects: () => void;
  onClearChat: () => void;
  onToggleNoise: () => void;
  onRocket?: () => void;
  onLuckyBag?: () => void;
  onColors?: () => void;
  onSettings?: () => void;
}> = ({
  lang,
  noiseSuppression,
  onClose,
  onGather,
  onBroadcast,
  onMusic,
  onInvite,
  onEffects,
  onClearChat,
  onToggleNoise,
  onRocket,
  onLuckyBag,
  onColors,
  onSettings,
}) => {
  const isAr = lang === 'ar';
  type ToolDef = { id: string; label: string; icon: React.ReactNode; action: () => void; active?: boolean };

  const playTools: ToolDef[] = [];
  if (onRocket) playTools.push({ id: 'rocket', label: isAr ? 'الصاروخ' : 'Rocket', icon: <span className="text-xl leading-none">🚀</span>, action: onRocket });
  if (onLuckyBag) playTools.push({ id: 'lucky-bag', label: isAr ? 'حقيبة حظ' : 'Lucky Bag', icon: <span className="text-xl leading-none">🧧</span>, action: onLuckyBag });
  playTools.push({ id: 'music', label: isAr ? 'موسيقى' : 'Music', icon: <Music className="h-5 w-5 text-fuchsia-300" />, action: onMusic });

  const decorTools: ToolDef[] = [
    { id: 'effects', label: isAr ? 'تأثير' : 'Effects', icon: <Sparkles className="h-5 w-5 text-[#FDE68A]" />, action: onEffects },
  ];
  if (onColors) decorTools.push({ id: 'colors', label: isAr ? 'ألوان الغرفة' : 'Colors', icon: <Palette className="h-5 w-5 text-pink-300" />, action: onColors });

  const utilityTools: ToolDef[] = [
    { id: 'gather', label: isAr ? 'التجمع' : 'Gather', icon: <Users className="h-5 w-5 text-sky-300" />, action: onGather },
    { id: 'broadcast', label: isAr ? 'إذاعة' : 'Broadcast', icon: <Megaphone className="h-5 w-5 text-amber-300" />, action: onBroadcast },
    { id: 'invite', label: isAr ? 'يدعو' : 'Invite', icon: <UserPlus className="h-5 w-5 text-emerald-300" />, action: onInvite },
    { id: 'clear', label: isAr ? 'ينظف' : 'Clear', icon: <Brush className="h-5 w-5 text-rose-300" />, action: onClearChat },
    {
      id: 'noise',
      label: isAr ? (noiseSuppression ? 'خفض الضوضاء ✓' : 'تخفيض الضوضاء') : 'Noise Cut',
      icon: noiseSuppression ? <Mic className="h-5 w-5 text-emerald-400" /> : <Waves className="h-5 w-5 text-slate-300" />,
      action: onToggleNoise,
      active: noiseSuppression,
    },
  ];
  if (onSettings) utilityTools.push({ id: 'settings', label: isAr ? 'إعدادات الغرفة' : 'Settings', icon: <Settings className="h-5 w-5 text-slate-200" />, action: onSettings });

  const sections: Array<{ key: string; title: string; items: ToolDef[] }> = [
    { key: 'play', title: isAr ? 'اللعب' : 'Play', items: playTools },
    { key: 'decor', title: isAr ? 'الزينة' : 'Decor', items: decorTools },
    { key: 'tools', title: isAr ? 'الأدوات' : 'Tools', items: utilityTools },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#1F030B]/70 backdrop-blur-[2px]" onClick={onClose}>
      <div
        className="w-full max-w-lg rounded-t-[30px] border-t-2 border-x border-[#F2C344]/85 bg-gradient-to-b from-[#6E1A2F]/96 via-[#4A0B1C]/97 to-[#28040E]/99 backdrop-blur-xl px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 shadow-[0_-16px_50px_rgba(0,0,0,0.65),0_0_28px_rgba(242,195,68,0.25)] max-h-[78dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
        dir={isAr ? 'rtl' : 'ltr'}
      >
        <div className="mx-auto h-1.5 w-12 rounded-full bg-[#FFE28A]/50" />

        {/* Crowned Golden Lion Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="relative h-11 w-11 rounded-full border-2 border-[#FFE28A] bg-gradient-to-b from-[#FFE68C] via-[#D49A21] to-[#8C5B0B] flex items-center justify-center shadow-[0_4px_16px_rgba(212,175,55,0.45)] shrink-0">
              <span className="absolute -top-2 text-xs leading-none">👑</span>
              <span className="text-2xl leading-none">🦁</span>
            </div>
            <div>
              <h2 className="text-base font-black text-[#FFE28A] drop-shadow">{isAr ? 'أدوات الغرفة' : 'Room Tools'}</h2>
              <p className="text-[10px] font-bold text-[#FFF3DB]/75">{isAr ? 'التحكم السريع والزينة والألعاب' : 'Quick controls, decor & play'}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="h-9 w-9 rounded-full border-2 border-[#FFE28A]/75 bg-gradient-to-b from-[#B2223F] to-[#520918] text-[#FFE28A] flex items-center justify-center shadow-lg hover:brightness-110 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4">
          {sections.filter((s) => s.items.length > 0).map((sec) => (
            <div key={sec.key} className="space-y-2.5">
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-black text-[#FFE28A] inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FFE28A]" />
                  {sec.title}
                </h3>
                <span className="h-px flex-1 bg-gradient-to-l from-transparent via-[#FFE28A]/45 to-transparent" />
              </div>
              <div className="grid grid-cols-4 gap-x-2 gap-y-3 text-center">
                {sec.items.map((tool) => {
                  const glowClass =
                    tool.id === 'rocket'
                      ? 'from-[#2563EB]/45 to-[#1E1B4B]/90 border-[#93C5FD]/70 shadow-[0_4px_14px_rgba(59,130,246,0.35)]'
                      : tool.id === 'lucky-bag'
                        ? 'from-[#DC2626]/55 to-[#7F1D1D]/90 border-[#FCA5A5]/70 shadow-[0_4px_14px_rgba(220,38,38,0.35)]'
                        : tool.id === 'music'
                          ? 'from-[#9333EA]/50 to-[#3B0764]/90 border-[#D8B4FE]/70 shadow-[0_4px_14px_rgba(147,51,234,0.35)]'
                          : tool.id === 'effects'
                            ? 'from-[#D97706]/55 to-[#78350F]/90 border-[#FDE68A]/80 shadow-[0_4px_14px_rgba(245,158,11,0.4)]'
                            : tool.id === 'colors'
                              ? 'from-[#DB2777]/50 to-[#500724]/90 border-[#F9A8D4]/75 shadow-[0_4px_14px_rgba(219,39,119,0.35)]'
                              : tool.id === 'gather'
                                ? 'from-[#0284C7]/50 to-[#0C4A6E]/90 border-[#7DD3FC]/75 shadow-[0_4px_14px_rgba(2,132,199,0.35)]'
                                : tool.id === 'broadcast'
                                  ? 'from-[#EA580C]/55 to-[#7C2D12]/90 border-[#FDBA74]/75 shadow-[0_4px_14px_rgba(234,88,12,0.35)]'
                                  : tool.id === 'invite'
                                    ? 'from-[#059669]/50 to-[#064E3B]/90 border-[#6EE7B7]/75 shadow-[0_4px_14px_rgba(16,185,129,0.35)]'
                                    : tool.id === 'clear'
                                      ? 'from-[#BE123C]/55 to-[#4C0519]/90 border-[#FDA4AF]/75 shadow-[0_4px_14px_rgba(225,29,72,0.35)]'
                                      : tool.active
                                        ? 'from-[#059669]/60 to-[#064E3B]/95 border-[#6EE7B7] shadow-[0_4px_16px_rgba(16,185,129,0.45)]'
                                        : 'from-[#4A1C2B]/85 to-[#260912]/95 border-[#E8C56E]/45';
                  return (
                    <button
                      key={tool.id}
                      onClick={() => {
                        sfx.tap();
                        tool.action();
                        if (tool.id !== 'noise') onClose();
                      }}
                      className="flex flex-col items-center gap-1.5 group active:scale-95 transition"
                    >
                      <span
                        className={`h-13 w-13 rounded-2xl border-2 bg-gradient-to-br flex items-center justify-center transition group-hover:scale-105 ${glowClass}`}
                      >
                        {tool.icon}
                      </span>
                      <span className="text-[10.5px] font-black text-[#FFF3DB] leading-tight">{tool.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 10. Effects Toggle Panel (تأثير الدخول / تأثير الهدية / تأثير الصاروخ)      */
/* -------------------------------------------------------------------------- */
export const EffectsToggleModal: React.FC<{
  lang: Language;
  prefs: AppPreferences;
  onUpdatePrefs: (patch: Partial<AppPreferences>) => void;
  onClose: () => void;
}> = ({ lang, prefs, onUpdatePrefs, onClose }) => {
  const isAr = lang === 'ar';
  const rows: Array<{ key: keyof AppPreferences; ar: string; en: string; emoji: string }> = [
    { key: 'entranceEffectEnabled', ar: 'تأثير الدخول', en: 'Entrance Effects', emoji: '✨' },
    { key: 'giftEffectEnabled', ar: 'تأثير الهدية', en: 'Gift Effects', emoji: '🎁' },
    { key: 'rocketEffectEnabled', ar: 'تأثير الصاروخ', en: 'Rocket Effects', emoji: '🚀' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4" onClick={onClose}>
      <div className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl border border-[#D4AF37]/35 bg-[#120E09] p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h2 className="text-base font-black text-white inline-flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#FDE68A]" />
            {isAr ? 'تأثير' : 'Effects'}
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white"><X className="h-5 w-5" /></button>
        </div>

        <div className="divide-y divide-white/8 rounded-2xl border border-white/10 bg-[#060504] overflow-hidden">
          {rows.map((r) => {
            const on = prefs[r.key];
            return (
              <button
                key={r.key}
                type="button"
                onClick={() => {
                  sfx.tap();
                  onUpdatePrefs({ [r.key]: !on });
                }}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-start hover:bg-white/5"
              >
                <span className="text-xs font-bold text-white inline-flex items-center gap-2">
                  <span>{r.emoji}</span>
                  {isAr ? r.ar : r.en}
                </span>
                <span className={`relative w-11 h-6 rounded-full transition ${on ? 'bg-[#9A6B16]' : 'bg-white/15'}`}>
                  <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? 'end-0.5' : 'start-0.5'}`} />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
