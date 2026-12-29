import React, { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Clock, Crown, Gift, RefreshCw } from 'lucide-react';
import { BRAND_ASSETS, formatCoins } from '../data/catalog';
import { sfx } from '../lib/sound';
import type { Language, ReceivedVideoGift } from '../types';

interface GiftHistoryRow {
  id: string;
  direction: 'sent' | 'received';
  fromName: string;
  toName: string;
  amount: string;
  note: string;
  createdAt: string;
}

export const GiftHistoryView: React.FC<{
  lang: Language;
  authedFetch: (url: string, init?: RequestInit) => Promise<Response>;
  isSignedIn: boolean;
  onSignIn: () => void;
  onBack: () => void;
}> = ({ lang, authedFetch, isSignedIn, onSignIn, onBack }) => {
  const isAr = lang === 'ar';
  const [items, setItems] = useState<GiftHistoryRow[]>([]);
  const [videos, setVideos] = useState<ReceivedVideoGift[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<'all' | 'sent' | 'received' | 'videos'>('all');

  const loadHistory = async () => {
    if (!isSignedIn) return;
    setLoading(true);
    try {
      const [histResp, vidResp] = await Promise.all([
        authedFetch('/api/gifts/history'),
        authedFetch('/api/gifts/videos'),
      ]);
      if (histResp.ok) {
        const data = await histResp.json();
        setItems(Array.isArray(data.items) ? data.items : []);
      }
      if (vidResp.ok) {
        const vdata = await vidResp.json();
        setVideos(Array.isArray(vdata.items) ? vdata.items : Array.isArray(vdata.videos) ? vdata.videos : []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadHistory();
  }, [isSignedIn]);

  const filtered = items.filter((it) => filter === 'all' || it.direction === filter);

  return (
    <div className="max-w-2xl mx-auto space-y-4 pb-12" dir={isAr ? 'rtl' : 'ltr'}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#6E142C]/20 bg-[#FDF4F6] px-3.5 text-xs font-extrabold text-[#6E142C] hover:bg-[#F7E5EA] transition"
          >
            <ArrowRight className={`h-4 w-4 ${isAr ? '' : 'rotate-180'}`} />
            {isAr ? 'رجوع' : 'Back'}
          </button>
          <div className="flex items-center gap-2">
            <Gift className="h-5 w-5 text-[#6E142C]" />
            <h1 className="text-xl font-black text-[#1E1115]">{isAr ? 'سجل الهدية' : 'Gift History'}</h1>
          </div>
        </div>
        {isSignedIn && (
          <button
            onClick={() => {
              sfx.tap();
              void loadHistory();
            }}
            className="min-h-[38px] min-w-[38px] rounded-xl border border-[#EADFE2] bg-[#FBF8F9] flex items-center justify-center text-[#6E142C] hover:bg-[#F6EEF1] transition"
            aria-label="Refresh"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        )}
      </div>

      {!isSignedIn ? (
        <div className="rounded-3xl border border-[#EADFE2] bg-[#FBF8F9] p-8 text-center space-y-3">
          <Gift className="h-10 w-10 text-[#6E142C] mx-auto opacity-85" />
          <p className="text-sm text-[#5E464E]">{isAr ? 'سجّل الدخول لعرض سجل الهدايا المرسلة والمستلمة.' : 'Sign in to view your gift history.'}</p>
          <button
            onClick={onSignIn}
            className="min-h-[42px] rounded-xl bg-[#6E142C] hover:bg-[#520D20] px-6 text-xs font-black text-[#FFE28A] transition"
          >
            {isAr ? 'تسجيل الدخول' : 'Sign In'}
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-4 gap-1.5">
            {([
              { id: 'all' as const, label: isAr ? 'الكل' : 'All' },
              { id: 'sent' as const, label: isAr ? 'المرسلة' : 'Sent' },
              { id: 'received' as const, label: isAr ? 'المستلمة' : 'Received' },
              { id: 'videos' as const, label: `${isAr ? 'هدايا VIP' : 'VIP Gifts'} (${videos.length})` },
            ]).map((t) => (
              <button
                key={t.id}
                onClick={() => setFilter(t.id)}
                className={`min-h-[38px] rounded-xl text-[11px] font-bold transition ${
                  filter === t.id
                    ? 'bg-[#6E142C] text-white shadow-xs'
                    : 'bg-[#F6EEF1] border border-[#EADFE2] text-[#5E464E] hover:text-[#6E142C]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {filter === 'videos' ? (
            <div className="space-y-3">
              {videos.length === 0 ? (
                <div className="rounded-3xl border border-[#EADFE2] bg-[#FBF8F9] p-10 text-center space-y-2">
                  <Crown className="h-9 w-9 text-[#C89222] mx-auto opacity-80" />
                  <p className="text-xs text-[#6A4F58]">
                    {loading
                      ? (isAr ? 'جارٍ التحميل...' : 'Loading...')
                      : (isAr ? 'لا توجد هدايا VIP فعالة حالياً.' : 'No active VIP gifts right now.')}
                  </p>
                </div>
              ) : (
                videos.map((v) => (
                  <div
                    key={v.id}
                    className="rounded-3xl border border-[#C89222]/35 bg-white overflow-hidden p-3 space-y-2.5 shadow-xs"
                  >
                    <div className="relative h-44 rounded-2xl bg-gradient-to-br from-[#6E142C] via-[#4A0B1C] to-[#2B0610] border border-[#C89222]/35 flex items-center justify-center overflow-hidden">
                      <img
                        src={v.imageUrl || BRAND_ASSETS.logo}
                        alt={v.giftName}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                      <div>
                        <p className="text-xs font-black text-[#1E1115]">{v.giftName}</p>
                        <p className="text-[10px] text-[#6A4F58]">
                          {isAr ? `من: ${v.fromName}` : `From: ${v.fromName}`}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#C89222]/45 bg-[#FFF7E2] px-2.5 py-1 text-[10px] font-black text-[#8A5B09]">
                        <Clock className="h-3 w-3" />
                        {isAr ? `متبقي ${v.remainingDays} يوم` : `${v.remainingDays}d left`}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="rounded-3xl border border-[#EADFE2] bg-white divide-y divide-[#F0E8EB] overflow-hidden shadow-xs">
              {filtered.length === 0 ? (
                <p className="py-12 text-center text-xs text-[#6A4F58]">
                  {loading ? (isAr ? 'جارٍ التحميل...' : 'Loading...') : isAr ? 'لا توجد هدايا مسجلة بعد.' : 'No gift records yet.'}
                </p>
              ) : (
                filtered.map((row) => (
                  <div key={row.id} className="px-4 py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                          row.direction === 'sent' ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {row.direction === 'sent' ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownLeft className="h-4 w-4" />}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#1E1115] truncate">
                          {row.direction === 'sent'
                            ? `${isAr ? 'إلى' : 'To'}: ${row.toName}`
                            : `${isAr ? 'من' : 'From'}: ${row.fromName}`}
                        </p>
                        <p className="text-[10px] text-[#6A4F58] truncate">{row.note || new Date(row.createdAt).toLocaleString(isAr ? 'ar' : 'en')}</p>
                      </div>
                    </div>
                    <span
                      className={`font-mono text-xs font-black shrink-0 ${
                        row.direction === 'sent' ? 'text-rose-700' : 'text-emerald-700'
                      }`}
                    >
                      {row.direction === 'sent' ? '-' : '+'}
                      {formatCoins(row.amount)}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
