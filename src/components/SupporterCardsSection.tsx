import React, { useState } from 'react';
import { Check, Coins, Crown, Shield } from 'lucide-react';
import { BRAND_ASSETS } from '../data/catalog';
import { sfx } from '../lib/sound';
import type { Language, UserProfile } from '../types';

export interface SupporterCardDef {
  id: string;
  levelLabel: string;
  vipRange: string;
  titleAr: string;
  descAr: string;
  priceCoins: number;
  priceLabel: string;
  gradient: string;
  border: string;
  ring: string;
  icon: string;
}

export const SUPPORTER_CARDS: SupporterCardDef[] = [
  {
    id: 'sup-lv1',
    levelLabel: 'Lv.1',
    vipRange: 'VIP 1 – 2',
    titleAr: 'بطاقة الداعمين · الذئب الجليدي',
    descAr: 'إطار الذئب الجليدي + وسام درع الداعم + شريط دخول مائي',
    priceCoins: 50_000,
    priceLabel: '50,000',
    gradient: 'from-[#0E3A4D] via-[#0F263B] to-[#081221]',
    border: 'border-cyan-400/60',
    ring: 'ring-cyan-300 shadow-[0_0_20px_rgba(34,211,238,0.45)]',
    icon: '🐺',
  },
  {
    id: 'sup-lv10',
    levelLabel: 'Lv.10',
    vipRange: 'VIP 3 – 4',
    titleAr: 'بطاقة الداعمين · الذئب الزمردي',
    descAr: 'إطار الزمرد الملكي + وسام درع Lv.10 + شريط دخول أخضر',
    priceCoins: 120_000,
    priceLabel: '120,000',
    gradient: 'from-[#0C3F30] via-[#0D2B28] to-[#081221]',
    border: 'border-emerald-400/60',
    ring: 'ring-emerald-300 shadow-[0_0_20px_rgba(52,211,153,0.45)]',
    icon: '🦁',
  },
  {
    id: 'sup-lv20',
    levelLabel: 'Lv.20',
    vipRange: 'VIP 5 – 6',
    titleAr: 'بطاقة الداعمين · الذئب الياقوتي',
    descAr: 'إطار الياقوت الفاخر + وسام درع Lv.20 + شريط دخول أزرق ملكي',
    priceCoins: 250_000,
    priceLabel: '250,000',
    gradient: 'from-[#18305E] via-[#132145] to-[#081221]',
    border: 'border-sky-400/65',
    ring: 'ring-sky-300 shadow-[0_0_22px_rgba(56,189,248,0.5)]',
    icon: '🦅',
  },
  {
    id: 'sup-lv30',
    levelLabel: 'Lv.30',
    vipRange: 'VIP 7 – 8',
    titleAr: 'بطاقة الداعمين · الذئب القرمزي',
    descAr: 'إطار اللهب القرمزي + وسام درع Lv.30 + شريط دخول ملكي أحمر',
    priceCoins: 500_000,
    priceLabel: '500,000',
    gradient: 'from-[#4E1620] via-[#2C1226] to-[#081221]',
    border: 'border-rose-400/65',
    ring: 'ring-rose-300 shadow-[0_0_22px_rgba(251,113,133,0.5)]',
    icon: '🐉',
  },
  {
    id: 'sup-lv40',
    levelLabel: 'Lv.40',
    vipRange: 'VIP 9',
    titleAr: 'بطاقة الداعمين · الذئب الإمبراطوري',
    descAr: 'إطار الإمبراطور الذهبي + وسام درع Lv.40 + شريط دخول ذهبي أسطوري',
    priceCoins: 1_000_000,
    priceLabel: '1,000,000',
    gradient: 'from-[#4D340B] via-[#2B1F0F] to-[#081221]',
    border: 'border-[#FDE68A]/80',
    ring: 'ring-[#FDE68A] shadow-[0_0_26px_rgba(253,230,138,0.65)]',
    icon: '👑',
  },
];

const SUP_OWNED_KEY = 'tafran_supporter_cards_owned';
const SUP_EQUIPPED_KEY = 'tafran_supporter_card_equipped';

export const SupporterCardsSection: React.FC<{
  lang: Language;
  profile: UserProfile | null;
  onPurchase?: (card: SupporterCardDef) => Promise<{ ok?: boolean; error?: string }>;
  onSignIn?: () => void;
}> = ({ lang, profile, onPurchase, onSignIn }) => {
  const isAr = lang === 'ar';
  const [ownedIds, setOwnedIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(SUP_OWNED_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const [equippedId, setEquippedId] = useState<string>(() => {
    try {
      return localStorage.getItem(SUP_EQUIPPED_KEY) || '';
    } catch {
      return '';
    }
  });
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const flash = (t: string) => {
    setMsg(t);
    window.setTimeout(() => setMsg(null), 2800);
  };

  const handleAction = async (card: SupporterCardDef) => {
    if (!profile) {
      onSignIn?.();
      return;
    }
    if (ownedIds.includes(card.id)) {
      setEquippedId(card.id);
      try {
        localStorage.setItem(SUP_EQUIPPED_KEY, card.id);
      } catch {
        // ignore
      }
      sfx.tap();
      flash(isAr ? `تم تفعيل ${card.titleAr} على حسابك!` : `Equipped ${card.levelLabel}!`);
      return;
    }
    if (!onPurchase) {
      flash(isAr ? 'يمكنك تفعيل بطاقات الداعمين من المتجر الملكي.' : 'Activate from the Royal Store.');
      return;
    }
    setBusyId(card.id);
    try {
      const res = await onPurchase(card);
      if (res.error) {
        flash(res.error);
        return;
      }
      const next = Array.from(new Set([...ownedIds, card.id]));
      setOwnedIds(next);
      setEquippedId(card.id);
      try {
        localStorage.setItem(SUP_OWNED_KEY, JSON.stringify(next));
        localStorage.setItem(SUP_EQUIPPED_KEY, card.id);
      } catch {
        // ignore
      }
      sfx.win();
      flash(isAr ? `تم شراء وتفعيل ${card.titleAr} بنجاح!` : `Purchased ${card.levelLabel}!`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="space-y-3" dir={isAr ? 'rtl' : 'ltr'}>
      <div className="rounded-2xl border border-[#D4AF37]/30 bg-gradient-to-l from-[#14213D] to-[#0B1324] px-4 py-3 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-black text-[#FDE68A] inline-flex items-center gap-1.5">
            <Crown className="h-4 w-4" />
            {isAr ? 'بطاقات الداعمين الملكية (مستقلة عن VIP)' : 'Independent Supporter Cards'}
          </h3>
          <p className="text-[11px] text-slate-300 mt-0.5">
            {isAr
              ? 'كل بطاقة تحتوي الإطار ووسام الدرع وشريط الدخول وتُفعّل فوراً.'
              : 'Each card unlocks a frame, shield badge, and entry banner.'}
          </p>
        </div>
      </div>

      {msg && (
        <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-center text-xs font-bold text-emerald-100">
          {msg}
        </div>
      )}

      <div className="space-y-3">
        {SUPPORTER_CARDS.map((card) => {
          const owned = ownedIds.includes(card.id);
          const equipped = equippedId === card.id;
          return (
            <div
              key={card.id}
              className={`rounded-3xl border ${card.border} bg-gradient-to-l ${card.gradient} p-4 space-y-3 shadow-lg`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 text-[11px] font-black">
                    <span className="text-[#FDE68A]">{card.levelLabel}</span>
                    <span className="text-white/40">·</span>
                    <span className="text-slate-200">{card.vipRange}</span>
                  </div>
                  <h4 className="text-sm font-black text-white truncate">{card.titleAr}</h4>
                  <p className="text-[11px] text-slate-300 leading-relaxed">{card.descAr}</p>
                </div>
                <span className="inline-flex items-center gap-1 font-mono text-xs font-black text-[#FDE68A] shrink-0 tabular-nums">
                  <Coins className="h-3.5 w-3.5" />
                  {card.priceLabel}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                <div className="rounded-2xl bg-black/30 p-2 flex flex-col items-center gap-1">
                  <div className={`h-10 w-10 rounded-full ring-2 ${card.ring} overflow-hidden`}>
                    <img
                      src={profile?.avatarUrl || BRAND_ASSETS.logo}
                      alt={card.titleAr}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <span className="text-[10px] font-bold text-slate-200">{isAr ? 'الإطار' : 'Frame'}</span>
                </div>
                <div className="rounded-2xl bg-black/30 p-2 flex flex-col items-center justify-center gap-1">
                  <span className="text-2xl leading-none">{card.icon}</span>
                  <span className="text-[10px] font-bold text-slate-200">{isAr ? 'الشارة' : 'Badge'}</span>
                </div>
                <div className="rounded-2xl bg-black/30 p-2 flex flex-col items-center justify-center gap-1">
                  <Shield className="h-6 w-6 text-[#FDE68A]" />
                  <span className="text-[10px] font-bold text-slate-200">{isAr ? 'الشريط' : 'Banner'}</span>
                </div>
              </div>

              <button
                type="button"
                disabled={busyId === card.id}
                onClick={() => void handleAction(card)}
                className={`w-full min-h-[44px] rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 transition active:scale-[0.98] disabled:opacity-60 ${
                  equipped
                    ? 'bg-emerald-500/25 border border-emerald-400/55 text-emerald-100'
                    : owned
                      ? 'bg-white/15 border border-white/25 text-white hover:bg-white/25'
                      : 'bg-gradient-to-l from-[#FDE68A] via-[#D4AF37] to-[#B45309] text-[#070D19] hover:brightness-110'
                }`}
              >
                {equipped ? (
                  <>
                    <Check className="h-4 w-4" />
                    {isAr ? 'مفعّلة على حسابك' : 'Active'}
                  </>
                ) : owned ? (
                  isAr ? 'تركيب البطاقة الآن' : 'Equip Now'
                ) : busyId === card.id ? (
                  isAr ? 'جاري التفعيل...' : 'Activating...'
                ) : (
                  <>
                    <span>{isAr ? `شراء وتفعيل ${card.levelLabel} (${card.priceLabel})` : `Buy ${card.levelLabel} (${card.priceLabel})`}</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
};
