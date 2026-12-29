import React, { useEffect, useState } from 'react';
import { CheckCircle2, Download, Share, Smartphone, X } from 'lucide-react';
import { BRAND_ASSETS } from '../data/catalog';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { Language } from '../types';

interface PWAInstallButtonProps {
  lang: Language;
  variant?: 'header' | 'card' | 'compact';
}

interface ApkStatus {
  available: boolean;
  downloadUrl?: string;
  sizeBytes?: number;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ lang, variant = 'header' }) => {
  const isAr = lang === 'ar';
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [apkStatus, setApkStatus] = useState<ApkStatus>({ available: false });

  useEffect(() => {
    let active = true;
    fetch('/api/app/apk-status', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d && typeof d.available === 'boolean') {
          setApkStatus({
            available: d.available,
            downloadUrl: typeof d.downloadUrl === 'string' ? d.downloadUrl : undefined,
            sizeBytes: typeof d.sizeBytes === 'number' ? d.sizeBytes : undefined,
          });
        }
      })
      .catch(() => {
        // ignore network errors
      });
    return () => {
      active = false;
    };
  }, []);

  if (isInstalled && !apkStatus.available) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const formatSize = (bytes?: number) => {
    if (!bytes || bytes <= 0) return '';
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const buttonNode =
    variant === 'card' ? (
      <button
        type="button"
        onClick={handleClick}
        className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-[#7A1832] via-[#6E142C] to-[#4A0B1C] border border-[#C89222]/45 px-4 text-sm font-black text-[#FFF7E2] shadow-[0_6px_18px_rgba(110,20,44,0.22)] hover:brightness-110 transition active:scale-[0.98]"
      >
        <Download className="h-4 w-4 text-[#FFE28A] shrink-0" />
        <span>{isAr ? 'تحميل وتثبيت طفران شات' : 'Download & Install Tafran Chat'}</span>
      </button>
    ) : variant === 'compact' ? (
      <button
        type="button"
        onClick={handleClick}
        className="min-h-[34px] inline-flex items-center gap-1 rounded-full bg-white/15 backdrop-blur-md border border-[#E8C56E]/55 px-2.5 text-[11px] font-bold text-[#FFF7E2] hover:bg-white/25 transition whitespace-nowrap shrink-0"
        title={isAr ? 'تحميل وتثبيت طفران شات' : 'Download & Install Tafran Chat'}
        aria-label={isAr ? 'تحميل وتثبيت طفران شات' : 'Install App'}
      >
        <Download className="h-3 w-3 text-[#FFE28A]" />
        <span>{isAr ? 'تثبيت' : 'Install'}</span>
      </button>
    ) : (
      <button
        type="button"
        onClick={handleClick}
        className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-[#E8C56E]/55 bg-white/12 px-2.5 text-[11px] font-bold text-[#FFF7E2] hover:bg-white/22 transition whitespace-nowrap shrink-0"
        title={isAr ? 'تحميل وتثبيت طفران شات' : 'Download & Install Tafran Chat'}
        aria-label={isAr ? 'تحميل وتثبيت طفران شات' : 'Install App'}
      >
        <Download className="h-3.5 w-3.5 text-[#FFE28A]" />
        <span className="hidden sm:inline">{isAr ? 'تحميل وتثبيت' : 'Install'}</span>
      </button>
    );

  return (
    <>
      {buttonNode}

      {showGuide && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          dir={isAr ? 'rtl' : 'ltr'}
        >
          <div className="w-full max-w-sm rounded-3xl border border-[#6E142C]/20 bg-white p-6 space-y-4 text-start shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <img
                  src={BRAND_ASSETS.logo}
                  alt="Tafran Chat"
                  className="h-11 w-11 rounded-xl object-cover ring-2 ring-[#6E142C]/25"
                />
                <div>
                  <h3 className="text-sm font-black text-[#1E1115]">
                    {isAr ? 'تحميل وتثبيت طفران شات' : 'Download & Install Tafran Chat'}
                  </h3>
                  <p className="text-[11px] font-bold text-[#6E142C]">
                    {isIOS
                      ? (isAr ? 'آيفون / آيباد (Safari)' : 'iPhone / iPad')
                      : (isAr ? 'أندرويد / متصفح الجوال' : 'Android / Mobile')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl bg-[#FDF4F6] text-[#6E142C] hover:bg-[#F7E5EA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {apkStatus.available && apkStatus.downloadUrl && (
              <a
                href={apkStatus.downloadUrl}
                download="TafranChat.apk"
                className="w-full min-h-[46px] rounded-2xl bg-[#6E142C] hover:bg-[#520D20] px-4 flex items-center justify-center gap-2 text-xs font-black text-[#FFE28A] shadow-sm transition"
              >
                <Download className="h-4 w-4" />
                <span>
                  {isAr
                    ? `تحميل ملف APK المباشر ${formatSize(apkStatus.sizeBytes) ? `(${formatSize(apkStatus.sizeBytes)})` : ''}`
                    : `Download APK ${formatSize(apkStatus.sizeBytes)}`}
                </span>
              </a>
            )}

            {isInstallable && (
              <button
                type="button"
                onClick={async () => {
                  await install();
                  setShowGuide(false);
                }}
                className="w-full min-h-[44px] rounded-2xl border border-[#6E142C]/25 bg-[#FDF4F6] hover:bg-[#F7E5EA] px-4 flex items-center justify-center gap-2 text-xs font-black text-[#6E142C] transition"
              >
                <Smartphone className="h-4 w-4" />
                <span>{isAr ? 'تثبيت فوري بضغطة واحدة' : 'One-Tap Instant Install'}</span>
              </button>
            )}

            {isIOS ? (
              <div className="space-y-2.5 text-xs text-[#1E1115] leading-relaxed">
                <div className="rounded-xl border border-[#EADFE2] bg-[#FBF8F9] p-3 flex items-start gap-2.5">
                  <Share className="h-4 w-4 text-[#6E142C] shrink-0 mt-0.5" />
                  <p>
                    {isAr
                      ? '1. اضغط على زر المشاركة (Share) أسفل متصفح Safari.'
                      : '1. Tap the Share button in the Safari toolbar.'}
                  </p>
                </div>
                <div className="rounded-xl border border-[#EADFE2] bg-[#FBF8F9] p-3 flex items-start gap-2.5">
                  <Smartphone className="h-4 w-4 text-[#8A5B09] shrink-0 mt-0.5" />
                  <p>
                    {isAr
                      ? '2. مرّر للأسفل واختر «إضافة إلى الشاشة الرئيسية».'
                      : '2. Scroll down and tap "Add to Home Screen".'}
                  </p>
                </div>
                <div className="rounded-xl border border-[#EADFE2] bg-[#FBF8F9] p-3">
                  <p>
                    {isAr
                      ? '3. اضغط «إضافة» وسيعمل طفران شات كتطبيق كامل مع تحديثات تلقائية.'
                      : '3. Tap "Add" and launch from your home screen!'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 text-xs text-[#1E1115] leading-relaxed">
                <div className="rounded-xl border border-[#EADFE2] bg-[#FBF8F9] p-3">
                  <p>
                    {isAr
                      ? '1. اضغط على قائمة المتصفح (⋮) أعلى الشاشة في Chrome.'
                      : '1. Open your browser menu (⋮) in Chrome.'}
                  </p>
                </div>
                <div className="rounded-xl border border-[#EADFE2] bg-[#FBF8F9] p-3">
                  <p>
                    {isAr
                      ? '2. اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».'
                      : '2. Tap "Install app" or "Add to Home screen".'}
                  </p>
                </div>
                <div className="rounded-xl border border-[#EADFE2] bg-[#FBF8F9] p-3">
                  <p>
                    {isAr
                      ? '3. سيتم تثبيت أيقونة طفران شات مباشرة على جوالك بملء الشاشة.'
                      : '3. Tafran Chat installs straight to your home screen.'}
                  </p>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 flex items-start gap-2 text-[11px] text-emerald-800">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
              <p>
                {isAr
                  ? 'تحديثات تلقائية بدون إعادة تنزيل، مع حفظ جميع الحسابات والأرصدة والبيانات.'
                  : 'Auto-updates seamlessly with all accounts and balances preserved.'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[42px] rounded-xl bg-[#FDF4F6] hover:bg-[#F7E5EA] text-xs font-extrabold text-[#6E142C]"
            >
              {isAr ? 'حسناً' : 'Close'}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
