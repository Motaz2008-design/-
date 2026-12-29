import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Ban,
  Bell,
  ChevronLeft,
  ChevronRight,
  Copy,
  Gift,
  Globe,
  Lock,
  LogOut,
  MessageSquarePlus,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  User,
  Volume2,
  X,
} from 'lucide-react';
import { isSfxEnabled, setSfxEnabled, sfx } from '../lib/sound';
import type { Language, UserProfile } from '../types';

export interface AppPreferences {
  giftBannerEnabled: boolean;
  messageNotifEnabled: boolean;
  entranceEffectEnabled: boolean;
  giftEffectEnabled: boolean;
  rocketEffectEnabled: boolean;
  noiseSuppressionEnabled: boolean;
}

const PREFS_KEY = 'tafran_app_prefs_v1';

export const DEFAULT_APP_PREFS: AppPreferences = {
  giftBannerEnabled: true,
  messageNotifEnabled: true,
  entranceEffectEnabled: true,
  giftEffectEnabled: true,
  rocketEffectEnabled: true,
  noiseSuppressionEnabled: true,
};

export function loadAppPrefs(): AppPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_APP_PREFS;
    return { ...DEFAULT_APP_PREFS, ...(JSON.parse(raw) as Partial<AppPreferences>) };
  } catch {
    return DEFAULT_APP_PREFS;
  }
}

export function saveAppPrefs(next: AppPreferences) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota
  }
}

export const AppSettingsView: React.FC<{
  lang: Language;
  profile: UserProfile | null;
  prefs: AppPreferences;
  onUpdatePrefs: (patch: Partial<AppPreferences>) => void;
  onToggleLang?: () => void;
  onOpenProfile?: () => void;
  onBack: () => void;
  onSignOut: () => void;
  onToast: (msg: string) => void;
}> = ({ lang, profile, prefs, onUpdatePrefs, onToggleLang, onOpenProfile, onBack, onSignOut, onToast }) => {
  const isAr = lang === 'ar';
  const Chevron = isAr ? ChevronLeft : ChevronRight;
  const [modal, setModal] = useState<null | 'account' | 'password' | 'blocklist' | 'feedback' | 'policy' | 'rate'>(null);
  const [feedbackText, setFeedbackText] = useState('');
  const [rating, setRating] = useState(5);
  const [cacheVersion, setCacheVersion] = useState(0);
  const [sfxOn, setSfxOn] = useState(() => isSfxEnabled());
  const [updatingApp, setUpdatingApp] = useState(false);
  const [appVersionLabel, setAppVersionLabel] = useState('v4.51.0');
  const fixedAppUrl = typeof window !== 'undefined' ? window.location.origin : '';

  useEffect(() => {
    let active = true;
    fetch('/api/app-version', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { version?: string } | null) => {
        if (!active || !data?.version) return;
        const clean = data.version.replace(/^build-/, '').slice(-6);
        setAppVersionLabel(`v${clean}`);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleCheckAndUpdateApp = async () => {
    if (updatingApp) return;
    sfx.tap();
    setUpdatingApp(true);
    try {
      let latestVersion = '';
      try {
        const resp = await fetch('/api/app-version', { cache: 'no-store' });
        if (resp.ok) {
          const data = (await resp.json()) as { version?: string };
          latestVersion = String(data.version || '');
        }
      } catch {
        // continue with local SW & cache refresh even if version ping fails
      }

      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        try {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(
            regs.map(async (reg) => {
              await reg.update().catch(() => {});
              if (reg.waiting) {
                reg.waiting.postMessage({ type: 'SKIP_WAITING' });
              }
            }),
          );
        } catch {
          // ignore SW update errors
        }
      }

      if (typeof window !== 'undefined' && 'caches' in window) {
        try {
          const keys = await window.caches.keys();
          await Promise.all(keys.map((k) => window.caches.delete(k)));
        } catch {
          // ignore cache delete errors
        }
      }

      onToast(
        latestVersion
          ? isAr
            ? 'جاري تحديث التطبيق وتحميل أحدث إصدار...'
            : 'Updating app to the latest version...'
          : isAr
            ? 'جاري تحديث التطبيق وإعادة التحميل...'
            : 'Refreshing app...',
      );

      window.setTimeout(() => {
        window.location.reload();
      }, 650);
    } catch {
      setUpdatingApp(false);
      onToast(isAr ? 'تعذر التحقق من التحديث، حاول مرة أخرى.' : 'Update check failed. Please retry.');
    }
  };

  const cacheSizeMb = useMemo(() => {
    void cacheVersion;
    try {
      let bytes = 0;
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i) || '';
        const v = localStorage.getItem(k) || '';
        bytes += (k.length + v.length) * 2;
      }
      const mb = bytes / (1024 * 1024);
      return mb < 0.1 ? '0.1 MB' : `${mb.toFixed(1)} MB`;
    } catch {
      return '0.0 MB';
    }
  }, [cacheVersion]);

  const handleClearCache = () => {
    sfx.tap();
    try {
      const keepKeys = new Set(['tafran_app_prefs_v1', 'tafran_lang', 'tafran_owned_cosmetics', 'tafran_equipped_cosmetics']);
      const removeKeys: string[] = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i);
        if (k && !keepKeys.has(k) && !k.startsWith('firebase:')) removeKeys.push(k);
      }
      removeKeys.forEach((k) => localStorage.removeItem(k));
    } catch {
      // ignore
    }
    setCacheVersion((v) => v + 1);
    onToast(isAr ? 'تم مسح ذاكرة التخزين المؤقت بنجاح!' : 'Cache cleared!');
  };

  const ToggleRow: React.FC<{
    icon: React.ReactNode;
    label: string;
    desc?: string;
    checked: boolean;
    onToggle: () => void;
  }> = ({ icon, label, desc, checked, onToggle }) => (
    <button
      type="button"
      onClick={() => {
        sfx.tap();
        onToggle();
      }}
      className="w-full min-h-[58px] px-4 py-2.5 flex items-center justify-between gap-3 text-start hover:bg-[#FDF4F6] transition"
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className="h-9 w-9 rounded-xl bg-[#FDF4F6] border border-[#EADFE2] flex items-center justify-center shrink-0">
          {icon}
        </span>
        <div className="min-w-0">
          <span className="block text-sm font-bold text-[#1E1115] truncate">{label}</span>
          {desc && <span className="block text-[11px] text-[#6A4F58] truncate">{desc}</span>}
        </div>
      </div>
      <span
        className={`relative w-12 h-6.5 rounded-full transition-colors shrink-0 ${
          checked ? 'bg-[#6E142C]' : 'bg-[#D9C8CE]'
        }`}
      >
        <span
          className={`absolute top-0.5 h-5.5 w-5.5 rounded-full bg-white shadow transition-all ${
            checked ? 'end-0.5' : 'start-0.5'
          }`}
        />
      </span>
    </button>
  );

  const LinkRow: React.FC<{
    icon: React.ReactNode;
    label: string;
    value?: string;
    onClick: () => void;
  }> = ({ icon, label, value, onClick }) => (
    <button
      type="button"
      onClick={() => {
        sfx.tap();
        onClick();
      }}
      className="w-full min-h-[56px] px-4 flex items-center justify-between gap-3 text-start hover:bg-[#FDF4F6] transition"
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className="h-9 w-9 rounded-xl bg-[#FDF4F6] border border-[#EADFE2] flex items-center justify-center shrink-0">
          {icon}
        </span>
        <span className="text-sm font-bold text-[#1E1115] truncate">{label}</span>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {value && <span className="font-mono text-xs font-semibold text-[#6A4F58]">{value}</span>}
        <Chevron className="h-4 w-4 text-[#8E757E]" />
      </div>
    </button>
  );

  return (
    <div
      className="w-full min-h-full bg-white px-3 sm:px-6 py-4 pb-8"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div className="mx-auto w-full max-w-3xl space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#6E142C]/20 bg-[#FDF4F6] px-3.5 text-xs font-extrabold text-[#6E142C] hover:bg-[#F7E5EA] transition"
            >
              <ArrowRight className={`h-4 w-4 ${isAr ? '' : 'rotate-180'}`} />
              {isAr ? 'رجوع' : 'Back'}
            </button>
            <h1 className="text-xl sm:text-2xl font-black text-[#1E1115]">{isAr ? 'الإعدادات' : 'Settings'}</h1>
          </div>
          {profile && (
            <span className="font-mono text-xs font-bold text-[#6E142C] bg-[#FDF4F6] border border-[#6E142C]/20 px-3 py-1.5 rounded-xl">
              ID: {profile.tafranId}
            </span>
          )}
        </div>

        {/* First Option: الشخصي (Personal Profile inside Settings) */}
        {onOpenProfile && (
          <div className="rounded-3xl border border-[#6E142C]/25 bg-gradient-to-l from-[#FDF4F6] to-white overflow-hidden shadow-[0_6px_20px_rgba(110,20,44,0.08)]">
            <LinkRow
              icon={<User className="h-4 w-4 text-[#6E142C]" />}
              label={isAr ? 'الشخصي (الملف الشخصي)' : 'Personal Profile'}
              value={profile ? profile.displayName : isAr ? 'زائر' : 'Guest'}
              onClick={onOpenProfile}
            />
          </div>
        )}

        {/* Section 1: Account & Privacy */}
        <section className="space-y-2">
          <h2 className="px-2 text-xs font-black text-[#6E142C]">
            {isAr ? 'الحساب والخصوصية' : 'Account & Privacy'}
          </h2>
          <div className="rounded-3xl border border-[#EADFE2] bg-white divide-y divide-[#F0E8EB] overflow-hidden shadow-[0_2px_10px_rgba(110,20,44,0.04)]">
            <LinkRow
              icon={<User className="h-4 w-4 text-[#6E142C]" />}
              label={isAr ? 'معلومات الحساب' : 'Account Info'}
              value={profile ? profile.displayName : isAr ? 'زائر' : 'Guest'}
              onClick={() => setModal('account')}
            />
            <LinkRow
              icon={<Lock className="h-4 w-4 text-[#8A5B09]" />}
              label={isAr ? 'تغيير كلمة السر' : 'Change Password'}
              onClick={() => setModal('password')}
            />
            <LinkRow
              icon={<Ban className="h-4 w-4 text-rose-600" />}
              label={isAr ? 'قائمة الحظر' : 'Blocked Users'}
              onClick={() => setModal('blocklist')}
            />
            <LinkRow
              icon={<MessageSquarePlus className="h-4 w-4 text-[#0F766E]" />}
              label={isAr ? 'اقتراحات وملاحظات' : 'Feedback'}
              onClick={() => setModal('feedback')}
            />
          </div>
        </section>

        {/* Section 2: Effects & Gift Banner (Dedicated Section) */}
        <section className="space-y-2">
          <h2 className="px-2 text-xs font-black text-[#6E142C]">
            {isAr ? 'المؤثرات ولافتة الهدايا' : 'Effects & Gift Banner'}
          </h2>
          <div className="rounded-3xl border border-[#EADFE2] bg-white divide-y divide-[#F0E8EB] overflow-hidden shadow-[0_2px_10px_rgba(110,20,44,0.04)]">
            <ToggleRow
              icon={<Gift className="h-4 w-4 text-[#8A5B09]" />}
              label={isAr ? 'لافتة هدية' : 'Gift Banner'}
              desc={isAr ? 'إظهار شريط الهدايا الفاخرة أعلى الشاشة' : 'Show top gift banners'}
              checked={prefs.giftBannerEnabled}
              onToggle={() => onUpdatePrefs({ giftBannerEnabled: !prefs.giftBannerEnabled })}
            />
            <ToggleRow
              icon={<Sparkles className="h-4 w-4 text-[#6E142C]" />}
              label={isAr ? 'تأثير الدخول' : 'Entrance Effects'}
              desc={isAr ? 'تشغيل مؤثرات دخوليات الشخصيات داخل الغرف' : 'Show VIP entrance animations'}
              checked={prefs.entranceEffectEnabled}
              onToggle={() => onUpdatePrefs({ entranceEffectEnabled: !prefs.entranceEffectEnabled })}
            />
            <ToggleRow
              icon={<Sparkles className="h-4 w-4 text-[#9D2459]" />}
              label={isAr ? 'تأثير الهدية' : 'Gift Effects'}
              desc={isAr ? 'تشغيل حركات الهدايا الكاملة على شاشة الغرفة' : 'Play full-screen gift animations'}
              checked={prefs.giftEffectEnabled}
              onToggle={() => onUpdatePrefs({ giftEffectEnabled: !prefs.giftEffectEnabled })}
            />
            <ToggleRow
              icon={<Rocket className="h-4 w-4 text-rose-600" />}
              label={isAr ? 'تأثير الصاروخ' : 'Rocket Effects'}
              desc={isAr ? 'إظهار مؤثرات فعالية الصاروخ والانفجارات' : 'Show rocket celebration effects'}
              checked={prefs.rocketEffectEnabled}
              onToggle={() => onUpdatePrefs({ rocketEffectEnabled: !prefs.rocketEffectEnabled })}
            />
            <ToggleRow
              icon={<Bell className="h-4 w-4 text-[#0F766E]" />}
              label={isAr ? 'إشعار الرسائل' : 'Message Notifications'}
              desc={isAr ? 'تنبيهات الرسائل الفورية والدعوات' : 'Alerts for messages & invites'}
              checked={prefs.messageNotifEnabled}
              onToggle={() => onUpdatePrefs({ messageNotifEnabled: !prefs.messageNotifEnabled })}
            />
            <ToggleRow
              icon={<Volume2 className="h-4 w-4 text-emerald-700" />}
              label={isAr ? 'تخفيض الضوضاء' : 'Noise Suppression'}
              desc={isAr ? 'تنقية صوت المايك داخل الغرف الصوتية' : 'Filter mic background noise'}
              checked={prefs.noiseSuppressionEnabled}
              onToggle={() => onUpdatePrefs({ noiseSuppressionEnabled: !prefs.noiseSuppressionEnabled })}
            />
            <ToggleRow
              icon={<Volume2 className="h-4 w-4 text-[#8A5B09]" />}
              label={isAr ? 'أصوات الإيموجي والتفاعلات' : 'Emoji & Reaction Sounds'}
              desc={isAr ? 'تشغيل أصوات البوس والفسو والضرط والقلوب داخل الغرف' : 'Play kiss, fart, poof & hearts sounds'}
              checked={sfxOn}
              onToggle={() => {
                const next = !sfxOn;
                setSfxOn(next);
                setSfxEnabled(next);
                if (next) sfx.hearts();
                onToast(next ? (isAr ? 'تم تفعيل أصوات التفاعلات.' : 'Sounds enabled.') : (isAr ? 'تم كتم أصوات التفاعلات.' : 'Sounds muted.'));
              }}
            />
          </div>
        </section>

        {/* Section 3: App & Storage */}
        <section className="space-y-2">
          <h2 className="px-2 text-xs font-black text-[#6E142C]">
            {isAr ? 'التطبيق، اللغة والتخزين' : 'App, Language & Storage'}
          </h2>
          <div className="rounded-3xl border border-[#EADFE2] bg-white divide-y divide-[#F0E8EB] overflow-hidden shadow-[0_2px_10px_rgba(110,20,44,0.04)]">
            <button
              type="button"
              disabled={updatingApp}
              onClick={() => void handleCheckAndUpdateApp()}
              className="w-full min-h-[58px] px-4 py-2.5 flex items-center justify-between gap-3 text-start hover:bg-[#FDF4F6] disabled:opacity-65 transition"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="h-9 w-9 rounded-xl bg-[#6E142C] flex items-center justify-center shrink-0">
                  <RefreshCw className={`h-4 w-4 text-[#FFE28A] ${updatingApp ? 'animate-spin' : ''}`} />
                </span>
                <div className="min-w-0">
                  <span className="block text-sm font-bold text-[#1E1115] truncate">
                    {isAr ? 'تحديث التطبيق' : 'Update App'}
                  </span>
                  <span className="block text-[11px] text-[#6A4F58] truncate">
                    {updatingApp
                      ? isAr
                        ? 'جاري جلب آخر التعديلات ومسح الكاش القديم...'
                        : 'Fetching latest updates & refreshing...'
                      : isAr
                        ? 'تحميل أحدث إصدار وتعديلات مباشرة بدون فقدان حسابك'
                        : 'Fetch latest build without losing your account'}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-[11px] font-bold text-[#6E142C] bg-[#FDF4F6] border border-[#6E142C]/20 px-2 py-0.5 rounded-lg">
                  {updatingApp ? '...' : appVersionLabel}
                </span>
                <Chevron className="h-4 w-4 text-[#8E757E]" />
              </div>
            </button>
            {onToggleLang && (
              <LinkRow
                icon={<Globe className="h-4 w-4 text-[#0F766E]" />}
                label={isAr ? 'لغة التطبيق' : 'App Language'}
                value={isAr ? 'العربية' : 'English'}
                onClick={onToggleLang}
              />
            )}
            <LinkRow
              icon={<Copy className="h-4 w-4 text-[#6E142C]" />}
              label={isAr ? 'نسخ رابط التطبيق الثابت' : 'Copy Fixed App Link'}
              value="Tafran Chat"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(fixedAppUrl);
                  onToast(isAr ? 'تم نسخ رابط التطبيق الثابت بنجاح!' : 'Fixed app link copied!');
                } catch {
                  onToast(fixedAppUrl);
                }
              }}
            />
            <LinkRow
              icon={<Trash2 className="h-4 w-4 text-[#8A5B09]" />}
              label={isAr ? 'مسح ذاكرة التخزين المؤقت' : 'Clear Cache'}
              value={cacheSizeMb}
              onClick={async () => {
                if (typeof window !== 'undefined' && 'caches' in window) {
                  try {
                    const keys = await window.caches.keys();
                    await Promise.all(keys.map((k) => window.caches.delete(k)));
                  } catch {
                    // ignore
                  }
                }
                handleClearCache();
              }}
            />
            <LinkRow
              icon={<ShieldCheck className="h-4 w-4 text-[#6E142C]" />}
              label={isAr ? 'سياسة البرنامج' : 'App Policy'}
              onClick={() => setModal('policy')}
            />
            <LinkRow
              icon={<Star className="h-4 w-4 text-[#C89222]" />}
              label={isAr ? 'قم بتقييمنا 4.51.0' : 'Rate Us 4.51.0'}
              onClick={() => setModal('rate')}
            />
          </div>
        </section>

        {/* Section 4: Sign Out */}
        {profile && (
          <section className="pt-2">
            <button
              type="button"
              onClick={onSignOut}
              className="w-full min-h-[54px] rounded-2xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-sm font-black text-rose-700 inline-flex items-center justify-center gap-2 transition"
            >
              <LogOut className="h-4 w-4" />
              {isAr ? 'تسجيل الخروج' : 'Sign Out'}
            </button>
          </section>
        )}
      </div>

      {/* Lightweight Info Modals */}
      {modal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          onClick={() => setModal(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-[#6E142C]/20 bg-white p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#F0E8EB] pb-3">
              <h2 className="text-base font-black text-[#6E142C]">
                {modal === 'account' && (isAr ? 'معلومات الحساب' : 'Account Info')}
                {modal === 'password' && (isAr ? 'غير كلمة السر' : 'Change Password')}
                {modal === 'blocklist' && (isAr ? 'قائمة الحظر' : 'Blocked Users')}
                {modal === 'feedback' && (isAr ? 'اقتراحاتك تهمنا' : 'Send Feedback')}
                {modal === 'policy' && (isAr ? 'سياسة طفران شات' : 'Tafran Chat Policy')}
                {modal === 'rate' && (isAr ? 'تقييم التطبيق' : 'Rate App')}
              </h2>
              <button onClick={() => setModal(null)} className="text-[#6A4F58] hover:text-[#6E142C]">
                <X className="h-5 w-5" />
              </button>
            </div>

            {modal === 'account' && (
              <div className="space-y-2 text-xs text-[#1E1115]">
                <div className="flex justify-between rounded-xl bg-[#FBF8F9] border border-[#EADFE2] px-3 py-2.5">
                  <span className="text-[#6A4F58]">{isAr ? 'الاسم' : 'Name'}</span>
                  <span className="font-bold text-[#1E1115]">{profile?.displayName || '—'}</span>
                </div>
                <div className="flex justify-between rounded-xl bg-[#FBF8F9] border border-[#EADFE2] px-3 py-2.5">
                  <span className="text-[#6A4F58]">{isAr ? 'آيدي طفران' : 'Tafran ID'}</span>
                  <span className="font-mono font-bold text-[#6E142C]">{profile?.tafranId || '—'}</span>
                </div>
                <div className="flex justify-between rounded-xl bg-[#FBF8F9] border border-[#EADFE2] px-3 py-2.5">
                  <span className="text-[#6A4F58]">{isAr ? 'البريد الإلكتروني' : 'Email'}</span>
                  <span className="font-mono text-[#1E1115]">{profile?.email || '—'}</span>
                </div>
              </div>
            )}

            {modal === 'password' && (
              <p className="text-xs leading-relaxed text-[#5E464E]">
                {isAr
                  ? 'حسابك محمي بتسجيل الدخول الآمن عبر Google، لذلك لا يلزم تعيين كلمة سر داخل التطبيق. يمكنك تغيير كلمة مرورك مباشرة من إعدادات حساب Google.'
                  : 'Your account is secured via Google Sign-In. Manage your password in your Google account settings.'}
              </p>
            )}

            {modal === 'blocklist' && (
              <p className="py-6 text-center text-xs text-[#6A4F58]">
                {isAr
                  ? 'قائمة الحظر الشخصية فارغة حالياً. لإدارة حظر أعضاء غرفة معينة افتح إعدادات الغرفة ← القائمة السوداء.'
                  : 'Your personal blocklist is empty.'}
              </p>
            )}

            {modal === 'feedback' && (
              <div className="space-y-3">
                <textarea
                  value={feedbackText}
                  onChange={(e) => setFeedbackText(e.target.value)}
                  rows={4}
                  placeholder={isAr ? 'اكتب اقتراحك أو ملاحظتك لتحسين طفران شات...' : 'Write your feedback...'}
                  className="w-full rounded-xl border border-[#DECED3] bg-[#FBF8F9] p-3 text-xs text-[#1E1115] placeholder:text-[#8E757E] focus:border-[#6E142C] focus:outline-none"
                />
                <button
                  onClick={() => {
                    if (!feedbackText.trim()) return;
                    sfx.win();
                    setFeedbackText('');
                    setModal(null);
                    onToast(isAr ? 'شكراً لك! تم استلام اقتراحك.' : 'Feedback received!');
                  }}
                  className="w-full min-h-[42px] rounded-xl bg-[#6E142C] hover:bg-[#520D20] text-xs font-black text-white transition"
                >
                  {isAr ? 'إرسال الاقتراح' : 'Submit'}
                </button>
              </div>
            )}

            {modal === 'policy' && (
              <div className="space-y-2 text-xs leading-relaxed text-[#5E464E]">
                <p>• {isAr ? 'طفران شات منصة ترفيهية اجتماعية للدردشة الصوتية والألعاب فقط.' : 'Tafran Chat is a social entertainment voice & games app.'}</p>
                <p>• {isAr ? 'لا يوجد نظام تارجت نهائياً للوكالات أو المضيفين — التطبيق مفتوح للترفيه والمسابقات.' : 'Zero-target policy for all agencies and hosts.'}</p>
                <p>• {isAr ? 'الكونز والهدايا داخل التطبيق افتراضية لأغراض اللعب والتسلية.' : 'Coins and gifts are virtual for entertainment.'}</p>
                <p>• {isAr ? 'يُرجى احترام جميع الأعضاء داخل الغرف الصوتية واللحظات.' : 'Please respect all members across rooms and moments.'}</p>
              </div>
            )}

            {modal === 'rate' && (
              <div className="space-y-4 text-center">
                <div className="flex items-center justify-center gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} onClick={() => setRating(n)} className="text-3xl transition hover:scale-110">
                      <span className={n <= rating ? 'text-[#C89222]' : 'text-[#DECED3]'}>★</span>
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => {
                    sfx.win();
                    setModal(null);
                    onToast(isAr ? `شكراً لتقييمك (${rating}/5) ⭐` : `Thanks for rating (${rating}/5)!`);
                  }}
                  className="w-full min-h-[42px] rounded-xl bg-[#6E142C] hover:bg-[#520D20] text-xs font-black text-[#FFE28A] transition"
                >
                  {isAr ? 'إرسال التقييم' : 'Submit Rating'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
