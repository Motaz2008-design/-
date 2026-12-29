import React, { useState } from 'react';
import { ArrowRight, Gem, Shield } from 'lucide-react';
import type { Language, UserProfile, WalletSummary } from '../types';

interface LevelTierRow {
  range: string;
  sampleLevel: number;
  gradient: string;
  border: string;
  text: string;
}

const WEALTH_TIERS: LevelTierRow[] = [
  { range: '1 – 9', sampleLevel: 9, gradient: 'from-[#9A5B2C] to-[#5B3114]', border: 'border-[#D99B66]/60', text: 'text-[#FDE6CE]' },
  { range: '10 – 19', sampleLevel: 19, gradient: 'from-[#BE185D] to-[#701A75]', border: 'border-pink-400/60', text: 'text-pink-100' },
  { range: '20 – 29', sampleLevel: 29, gradient: 'from-[#1D4ED8] to-[#1E3A8A]', border: 'border-sky-400/60', text: 'text-sky-100' },
  { range: '30 – 39', sampleLevel: 39, gradient: 'from-[#0D9488] to-[#115E59]', border: 'border-teal-300/60', text: 'text-teal-100' },
  { range: '40 – 49', sampleLevel: 49, gradient: 'from-[#D97706] to-[#92400E]', border: 'border-amber-300/65', text: 'text-amber-100' },
  { range: '50 – 59', sampleLevel: 59, gradient: 'from-[#7C3AED] to-[#4C1D95]', border: 'border-violet-300/65', text: 'text-violet-100' },
  { range: '60 – 69', sampleLevel: 69, gradient: 'from-[#059669] to-[#065F46]', border: 'border-emerald-300/65', text: 'text-emerald-100' },
  { range: '70 – 79', sampleLevel: 79, gradient: 'from-[#DC2626] to-[#7F1D1D]', border: 'border-rose-300/65', text: 'text-rose-100' },
  { range: '80 – 89', sampleLevel: 89, gradient: 'from-[#9333EA] to-[#581C87]', border: 'border-fuchsia-300/65', text: 'text-fuchsia-100' },
  { range: '90 – 99', sampleLevel: 99, gradient: 'from-[#EA580C] to-[#9A3412]', border: 'border-orange-300/70', text: 'text-orange-100' },
  { range: '100', sampleLevel: 100, gradient: 'from-[#E11D48] via-[#F59E0B] to-[#9A3412]', border: 'border-[#FDE68A]/80', text: 'text-white' },
  { range: '101 – 119', sampleLevel: 119, gradient: 'from-[#B45309] to-[#451A03]', border: 'border-amber-300/70', text: 'text-amber-50' },
  { range: '120 – 139', sampleLevel: 139, gradient: 'from-[#0284C7] to-[#0C4A6E]', border: 'border-cyan-300/75', text: 'text-cyan-50' },
  { range: '140 – 159', sampleLevel: 159, gradient: 'from-[#6D28D9] to-[#2E1065]', border: 'border-purple-300/75', text: 'text-purple-50' },
  { range: '160 – 179', sampleLevel: 179, gradient: 'from-[#DB2777] to-[#831843]', border: 'border-pink-300/75', text: 'text-pink-50' },
  { range: '180 – 199', sampleLevel: 199, gradient: 'from-[#D4AF37] via-[#B45309] to-[#451A03]', border: 'border-[#FDE68A]/85', text: 'text-[#FFFBEB]' },
  { range: '200', sampleLevel: 200, gradient: 'from-[#FDE68A] via-[#EF4444] to-[#7C3AED]', border: 'border-white/80', text: 'text-white' },
];

export const LevelsProgressView: React.FC<{
  lang: Language;
  profile: UserProfile;
  wallet: WalletSummary | null;
  onClose: () => void;
}> = ({ lang, profile, wallet, onClose }) => {
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<'wealth' | 'charm'>('wealth');

  const xp = wallet?.xp ?? profile.xp ?? 0;
  const wealthLvl = Math.min(200, wallet?.level || profile.level || 1);
  const charmLvl = Math.min(200, Math.max(1, Math.floor((Number(wallet?.totalReceived || '0') / 250_000) + 1)));
  const activeLvl = tab === 'wealth' ? wealthLvl : charmLvl;
  const curFloor = Math.pow(activeLvl - 1, 2) * 100;
  const nextCeil = Math.pow(activeLvl, 2) * 100;
  const curXp = tab === 'wealth' ? xp : Math.floor(Number(wallet?.totalReceived || '0') / 25);
  const pct = nextCeil > curFloor ? Math.min(100, Math.max(8, ((curXp - curFloor) / (nextCeil - curFloor)) * 100)) : 100;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5"
      onClick={onClose}
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div
        className="w-full max-w-xl max-h-[88vh] flex flex-col rounded-3xl border border-[#D4AF37]/40 bg-gradient-to-b from-[#0E172B] via-[#0B1324] to-[#070D19] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header & Switcher */}
        <div className="px-4 pt-4 pb-3 border-b border-white/10 bg-[#101C36]/80 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] min-w-[40px] rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
              aria-label={isAr ? 'رجوع' : 'Back'}
            >
              <ArrowRight className={`h-5 w-5 ${isAr ? '' : 'rotate-180'}`} />
            </button>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#070D19]/80 border border-[#D4AF37]/25">
              <button
                type="button"
                onClick={() => setTab('wealth')}
                className={`min-h-[36px] px-4 rounded-lg text-xs font-black transition whitespace-nowrap ${
                  tab === 'wealth'
                    ? 'bg-gradient-to-l from-[#D4AF37] to-[#B45309] text-[#070D19]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {isAr ? 'مستوى الثروة' : 'Wealth Level'}
              </button>
              <button
                type="button"
                onClick={() => setTab('charm')}
                className={`min-h-[36px] px-4 rounded-lg text-xs font-black transition whitespace-nowrap ${
                  tab === 'charm'
                    ? 'bg-gradient-to-l from-pink-500 to-purple-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {isAr ? 'مستوى الجاذبية' : 'Charm Level'}
              </button>
            </div>
            <div className="w-10" />
          </div>

          <div className="rounded-2xl border border-[#D4AF37]/25 bg-[#070D19]/65 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-black text-[#FDE68A] inline-flex items-center gap-1.5">
                {tab === 'wealth' ? <Shield className="h-4 w-4" /> : <Gem className="h-4 w-4 text-pink-400" />}
                {isAr
                  ? `${tab === 'wealth' ? 'مستوى الثروة' : 'مستوى الجاذبية'} الحالي: Lv.${activeLvl}`
                  : `Current Level: Lv.${activeLvl}`}
              </span>
              <span className="font-mono text-[11px] text-slate-300 tabular-nums">
                {curXp.toLocaleString('en-US')} / {nextCeil.toLocaleString('en-US')}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  tab === 'wealth'
                    ? 'bg-gradient-to-l from-[#FDE68A] via-[#D4AF37] to-[#B45309]'
                    : 'bg-gradient-to-l from-pink-300 via-pink-500 to-purple-600'
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="text-[10px] text-slate-400">
              {tab === 'wealth'
                ? isAr
                  ? 'تحصل على نقاط الخبرة عند إرسال الهدايا وإنفاق الكونز. يتغير لون الدرع تلقائياً مع كل ترقية.'
                  : 'Earn wealth XP by sending gifts and playing games.'
                : isAr
                  ? 'يرتفع مستوى الجاذبية تلقائياً مع كل هدية تستلمها داخل الغرف.'
                  : 'Charm rises automatically as you receive gifts in rooms.'}
            </p>
          </div>
        </div>

        {/* Tier Table */}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="grid grid-cols-2 px-3 pb-2 text-[11px] font-black text-slate-400 border-b border-white/10">
            <span>{isAr ? 'المستوى' : 'Level'}</span>
            <span className="text-end">{isAr ? 'الأيقونة الملكية' : 'Shield Badge'}</span>
          </div>
          <div className="divide-y divide-white/8">
            {WEALTH_TIERS.map((row) => {
              const isCurrent = activeLvl <= row.sampleLevel && (row.sampleLevel === 9 || activeLvl > row.sampleLevel - 20);
              return (
                <div
                  key={row.range}
                  className={`flex items-center justify-between px-3 py-2.5 transition ${
                    isCurrent ? 'bg-[#D4AF37]/12' : ''
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-black text-white tabular-nums">{row.range}</span>
                    {isCurrent && (
                      <span className="text-[10px] font-black text-[#FDE68A]">
                        {isAr ? '· مستواك' : '· You'}
                      </span>
                    )}
                  </div>
                  <div
                    className={`min-w-[68px] px-2.5 py-1 rounded-xl border bg-gradient-to-l ${row.gradient} ${row.border} flex items-center justify-center gap-1 font-mono text-xs font-black ${row.text} tabular-nums shadow`}
                  >
                    <span>{tab === 'wealth' ? '🛡️' : '💎'}</span>
                    <span>{row.sampleLevel}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
