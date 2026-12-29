import React, { useMemo, useState } from 'react';
import { ArrowRight, Backpack, Check, Coins, Gift, Send, ShoppingBag, Sparkles, X } from 'lucide-react';
import { BRAND_ASSETS, COIN_PACKAGES, formatCoins, MIN_RECHARGE_AMOUNT } from '../data/catalog';
import { sfx } from '../lib/sound';
import { SupporterCardsSection } from './SupporterCardsSection';
import type { Language, UserProfile, WalletSummary } from '../types';

type StoreTab = 'frames' | 'supporters' | 'mounts' | 'carrom' | 'cp' | 'coins';

interface CosmeticCatalogItem {
  id: string;
  tab: Exclude<StoreTab, 'coins' | 'supporters'>;
  nameAr: string;
  nameEn: string;
  emoji: string;
  priceCoins: number;
  priceLabel: string;
  daysLabel: string;
  ringStyle?: string;
  badgeText?: string;
}

const COSMETIC_ITEMS: CosmeticCatalogItem[] = [
  // أغطية الرأس (Avatar Frames)
  { id: 'frame-phoenix', tab: 'frames', nameAr: 'تاج العنقاء الذهبي', nameEn: 'Phoenix Crown', emoji: '👑', priceCoins: 1_800_000, priceLabel: '1.8M', daysLabel: '7 أيام', ringStyle: 'ring-4 ring-[#FDE68A] shadow-[0_0_28px_rgba(253,230,138,0.75)]' },
  { id: 'frame-emerald', tab: 'frames', nameAr: 'هالة الزمرد الملكي', nameEn: 'Emerald Halo', emoji: '💚', priceCoins: 2_000_000, priceLabel: '2M', daysLabel: '7 أيام', ringStyle: 'ring-4 ring-emerald-400 shadow-[0_0_28px_rgba(52,211,153,0.7)]' },
  { id: 'frame-amethyst', tab: 'frames', nameAr: 'إطار الجمشت الفاخر', nameEn: 'Amethyst Aura', emoji: '💜', priceCoins: 3_000_000, priceLabel: '3M', daysLabel: '7 أيام', ringStyle: 'ring-4 ring-purple-400 shadow-[0_0_28px_rgba(192,132,252,0.75)]' },
  { id: 'frame-flame', tab: 'frames', nameAr: 'لهيب السلطان', nameEn: 'Sultan Flame', emoji: '🔥', priceCoins: 5_000_000, priceLabel: '5M', daysLabel: '7 أيام', ringStyle: 'ring-4 ring-orange-400 shadow-[0_0_28px_rgba(251,146,60,0.8)]' },
  { id: 'frame-cosmos', tab: 'frames', nameAr: 'مجرة كوزموس', nameEn: 'Cosmos Ring', emoji: '🌌', priceCoins: 10_000_000, priceLabel: '10M', daysLabel: '7 أيام', ringStyle: 'ring-4 ring-sky-300 shadow-[0_0_32px_rgba(125,211,252,0.85)]' },
  // يتصاعد (Mounts / Entrance Effects)
  { id: 'mount-falcon', tab: 'mounts', nameAr: 'الصقر الذهبي الطائر', nameEn: 'Golden Falcon', emoji: '🦅', priceCoins: 3_500_000, priceLabel: '3.5M', daysLabel: '7 أيام' },
  { id: 'mount-bugatti', tab: 'mounts', nameAr: 'بوغاتي الأسطورة', nameEn: 'Mythic Hypercar', emoji: '🏎️', priceCoins: 6_000_000, priceLabel: '6M', daysLabel: '7 أيام' },
  { id: 'mount-lion', tab: 'mounts', nameAr: 'الأسد الملكي', nameEn: 'Royal Lion', emoji: '🦁', priceCoins: 8_000_000, priceLabel: '8M', daysLabel: '7 أيام' },
  { id: 'mount-dragon', tab: 'mounts', nameAr: 'تنين البرق', nameEn: 'Storm Dragon', emoji: '🐉', priceCoins: 12_000_000, priceLabel: '12M', daysLabel: '7 أيام' },
  // كاروم (Carrom Board Themes)
  { id: 'carrom-wood', tab: 'carrom', nameAr: 'لوح الأرز الملكي', nameEn: 'Royal Cedar Board', emoji: '🟫', priceCoins: 1_000_000, priceLabel: '1M', daysLabel: '7 أيام' },
  { id: 'carrom-neon', tab: 'carrom', nameAr: 'لوح النيون الأرجواني', nameEn: 'Neon Violet Board', emoji: '🟣', priceCoins: 2_500_000, priceLabel: '2.5M', daysLabel: '7 أيام' },
  { id: 'carrom-gold', tab: 'carrom', nameAr: 'لوح الذهب المرصّع', nameEn: 'Gilded Gold Board', emoji: '🟨', priceCoins: 4_000_000, priceLabel: '4M', daysLabel: '7 أيام' },
  // علاقة (CP / Relationship Cards)
  { id: 'cp-ring', tab: 'cp', nameAr: 'بطاقة وعد CP', nameEn: 'CP Promise Card', emoji: '💍', priceCoins: 50_000, priceLabel: '50K', daysLabel: '7 أيام', badgeText: 'دعوة لتكون CP (6/10)' },
  { id: 'cp-heart', tab: 'cp', nameAr: 'نبض القلوب', nameEn: 'Heart Beat Card', emoji: '💖', priceCoins: 50_000, priceLabel: '50K', daysLabel: '7 أيام', badgeText: 'دعوة لتكون CP (6/10)' },
  { id: 'cp-lucky', tab: 'cp', nameAr: 'نجمة الحظ المزدوج', nameEn: 'Lucky Pair 777', emoji: '✨', priceCoins: 77_777, priceLabel: '77,777', daysLabel: '7 أيام', badgeText: 'دعوة لتكون CP (6/10)' },
  { id: 'cp-rose', tab: 'cp', nameAr: 'عهد الوردة الملكية', nameEn: 'Royal Rose Bond', emoji: '🌹', priceCoins: 50_000, priceLabel: '50K', daysLabel: '7 أيام', badgeText: 'دعوة لتكون CP (6/10)' },
];

const OWNED_KEY = 'tafran_owned_cosmetics';
const EQUIPPED_KEY = 'tafran_equipped_cosmetics';

export const CosmeticsStoreView: React.FC<{
  lang: Language;
  profile: UserProfile | null;
  wallet: WalletSummary | null;
  onBack: () => void;
  onTransfer: (targetId: string, amount: string, note: string) => Promise<{ ok?: boolean; error?: string }>;
  onSignIn: () => void;
}> = ({ lang, profile, wallet, onBack, onTransfer, onSignIn }) => {
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<StoreTab>('frames');
  const [showBag, setShowBag] = useState(false);
  const [ownedIds, setOwnedIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(OWNED_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const [equippedId, setEquippedId] = useState<string>(() => {
    try {
      return localStorage.getItem(EQUIPPED_KEY) || '';
    } catch {
      return '';
    }
  });
  const [selectedId, setSelectedId] = useState<string>(COSMETIC_ITEMS[0].id);
  const [sendTargetId, setSendTargetId] = useState('');
  const [showSendModal, setShowSendModal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  const tabItems = useMemo(() => COSMETIC_ITEMS.filter((it) => it.tab === tab), [tab]);
  const selectedItem = COSMETIC_ITEMS.find((it) => it.id === selectedId) || tabItems[0] || COSMETIC_ITEMS[0];
  const ownedItems = COSMETIC_ITEMS.filter((it) => ownedIds.includes(it.id));

  const persistOwned = (next: string[]) => {
    setOwnedIds(next);
    try {
      localStorage.setItem(OWNED_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const equipItem = (id: string) => {
    setEquippedId(id);
    try {
      localStorage.setItem(EQUIPPED_KEY, id);
    } catch {
      // ignore
    }
    sfx.tap();
    flash(isAr ? 'تم ارتداء العنصر وتحديث المعاينة!' : 'Equipped!');
  };

  const handleBuy = async () => {
    if (!profile) {
      onSignIn();
      return;
    }
    if (ownedIds.includes(selectedItem.id)) {
      equipItem(selectedItem.id);
      return;
    }
    setBusy(true);
    const res = await onTransfer('طفران', String(selectedItem.priceCoins), `شراء من المتجر: ${selectedItem.nameAr}`);
    setBusy(false);
    if (res.error) {
      flash(res.error);
      return;
    }
    persistOwned([...new Set([...ownedIds, selectedItem.id])]);
    equipItem(selectedItem.id);
    sfx.win();
    flash(isAr ? `تم شراء «${selectedItem.nameAr}» وتجهيزه بنجاح!` : `Purchased ${selectedItem.nameEn}!`);
  };

  const handleSendGift = async () => {
    if (!profile) {
      onSignIn();
      return;
    }
    const cleanId = sendTargetId.trim();
    if (!cleanId) {
      flash(isAr ? 'أدخل آيدي الصديق أولاً.' : 'Enter friend ID.');
      return;
    }
    setBusy(true);
    const res = await onTransfer(cleanId, String(selectedItem.priceCoins), `إهداء من المتجر: ${selectedItem.nameAr}`);
    setBusy(false);
    if (res.error) {
      flash(res.error);
      return;
    }
    sfx.win();
    setShowSendModal(false);
    setSendTargetId('');
    flash(isAr ? `تم إرسال «${selectedItem.nameAr}» إلى ID: ${cleanId}!` : `Sent to ${cleanId}!`);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4 pb-28" dir={isAr ? 'rtl' : 'ltr'}>
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <button
          onClick={onBack}
          className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#6E142C]/20 bg-[#FDF4F6] px-3.5 text-xs font-extrabold text-[#6E142C] hover:bg-[#F7E5EA] transition"
        >
          <ArrowRight className={`h-4 w-4 ${isAr ? '' : 'rotate-180'}`} />
          {isAr ? 'رجوع' : 'Back'}
        </button>
        <h1 className="text-lg sm:text-xl font-black text-[#1E1115] inline-flex items-center gap-2">
          <ShoppingBag className="h-5 w-5 text-[#6E142C]" />
          {isAr ? 'متجر' : 'Store'}
        </h1>
        <button
          onClick={() => {
            sfx.tap();
            setShowBag(true);
          }}
          className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#C89222]/45 bg-[#FFF7E2] px-3 text-xs font-extrabold text-[#8A5B09] hover:brightness-97 transition"
        >
          <Backpack className="h-4 w-4" />
          {isAr ? 'حقيبتي' : 'My Bag'}
          {ownedIds.length > 0 && <span className="font-mono text-[10px]">({ownedIds.length})</span>}
        </button>
      </div>

      {toast && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-800 text-center">
          {toast}
        </div>
      )}

      {/* Live Preview Circle */}
      {tab !== 'coins' && tab !== 'supporters' && (
        <div className="rounded-3xl border border-[#C89222]/45 bg-gradient-to-b from-[#7A1832] via-[#5B1024] to-[#3B0816] p-6 text-center space-y-3 shadow-[0_12px_30px_rgba(110,20,44,0.2)]">
          <div className="relative mx-auto h-24 w-24 flex items-center justify-center">
            <img
              src={profile?.avatarUrl || BRAND_ASSETS.logo}
              alt={profile?.displayName || 'Preview'}
              referrerPolicy="no-referrer"
              className={`h-20 w-20 rounded-full object-cover transition-all ${
                selectedItem.ringStyle || 'ring-2 ring-[#FFE28A]'
              }`}
            />
            <span className="absolute -top-2 -end-1 text-2xl drop-shadow-lg">{selectedItem.emoji}</span>
          </div>
          <div>
            <p className="text-sm font-black text-white">{isAr ? selectedItem.nameAr : selectedItem.nameEn}</p>
            <p className="text-[11px] font-mono text-[#FFE28A]">
              {selectedItem.priceLabel} / {selectedItem.daysLabel}
              {selectedItem.badgeText ? ` · ${selectedItem.badgeText}` : ''}
            </p>
          </div>
          {wallet && (
            <p className="text-[11px] text-white/85 font-mono inline-flex items-center gap-1">
              <Coins className="h-3.5 w-3.5 text-[#FFE28A]" />
              {formatCoins(wallet.balance)}
            </p>
          )}
        </div>
      )}

      {/* Cosmetic Tabs + Supporter Cards + Coins Packages */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        {([
          { id: 'frames' as const, label: isAr ? 'إطارات' : 'Frames' },
          { id: 'supporters' as const, label: isAr ? 'بطاقات الداعمين' : 'Supporters' },
          { id: 'mounts' as const, label: isAr ? 'دخوليات' : 'Mounts' },
          { id: 'carrom' as const, label: isAr ? 'كاروم' : 'Carrom' },
          { id: 'cp' as const, label: isAr ? 'علاقة' : 'Relationship' },
          { id: 'coins' as const, label: isAr ? 'باقات الكونز' : 'Coins' },
        ]).map((t) => (
          <button
            key={t.id}
            onClick={() => {
              sfx.tap();
              setTab(t.id);
              const first = COSMETIC_ITEMS.find((it) => it.tab === t.id);
              if (first) setSelectedId(first.id);
            }}
            className={`min-h-[40px] shrink-0 rounded-xl px-4 text-xs font-extrabold transition border whitespace-nowrap ${
              tab === t.id
                ? 'border-[#C89222] bg-[#6E142C] text-[#FFF7E2] shadow-xs'
                : 'border-[#EADFE2] bg-white text-[#5E464E] hover:border-[#6E142C]/35 hover:text-[#6E142C]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Items Grid */}
      {tab === 'supporters' ? (
        <SupporterCardsSection
          lang={lang}
          profile={profile}
          onSignIn={onSignIn}
          onPurchase={(card) =>
            onTransfer('طفران', String(card.priceCoins), `شراء ${card.titleAr}`)
          }
        />
      ) : tab === 'coins' ? (
        <div className="space-y-3">
          <p className="rounded-xl border border-[#C89222]/35 bg-[#FFF7E2] px-3 py-2 text-[11px] font-bold text-[#8A5B09]">
            {isAr
              ? `الحد الأدنى للشحن عبر الإدارة هو ${formatCoins(MIN_RECHARGE_AMOUNT)} كونز. الكونز افتراضية للترفيه.`
              : `Admin recharge min: ${formatCoins(MIN_RECHARGE_AMOUNT)} COINS. Virtual entertainment coins.`}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {COIN_PACKAGES.map((pack) => (
              <div key={pack.id} className="rounded-2xl border border-[#EADFE2] bg-white p-4 flex flex-col justify-between gap-3 shadow-xs">
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-[#1E1115]">{isAr ? pack.nameAr : pack.nameEn}</h3>
                    <Coins className="h-4 w-4 text-[#C89222]" />
                  </div>
                  <p className="mt-2 font-mono text-xl font-black text-[#6E142C]">{formatCoins(pack.coins)}</p>
                  <p className="text-[11px] font-bold text-emerald-700">+{formatCoins(pack.bonus)} {isAr ? 'هدية' : 'bonus'}</p>
                </div>
                <span className="rounded-xl border border-[#EADFE2] bg-[#FBF8F9] py-2 text-center text-[11px] font-bold text-[#5E464E]">
                  {pack.priceLabel}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {tabItems.map((item) => {
            const active = selectedId === item.id;
            const isOwned = ownedIds.includes(item.id);
            const isEquipped = equippedId === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  sfx.tap();
                  setSelectedId(item.id);
                }}
                className={`relative rounded-2xl border p-4 text-center space-y-2 transition shadow-xs ${
                  active
                    ? 'border-[#6E142C] bg-[#FDF4F6] shadow-[0_6px_20px_rgba(110,20,44,0.14)]'
                    : 'border-[#EADFE2] bg-white hover:border-[#6E142C]/35'
                }`}
              >
                {isEquipped && (
                  <span className="absolute top-2 end-2 rounded-md bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">
                    {isAr ? 'مُستخدم' : 'On'}
                  </span>
                )}
                {isOwned && !isEquipped && (
                  <span className="absolute top-2 end-2 rounded-md bg-[#FFF7E2] border border-[#C89222]/40 px-1.5 py-0.5 text-[9px] font-bold text-[#8A5B09]">
                    <Check className="h-3 w-3 inline" />
                  </span>
                )}
                <div className="mx-auto h-14 w-14 rounded-2xl bg-[#FBF8F9] border border-[#EADFE2] flex items-center justify-center text-3xl">
                  {item.emoji}
                </div>
                <p className="text-xs font-extrabold text-[#1E1115] truncate">{isAr ? item.nameAr : item.nameEn}</p>
                <p className="font-mono text-[11px] font-black text-[#8A5B09]">
                  {item.priceLabel} <span className="text-[#6A4F58] font-normal">/ {item.daysLabel}</span>
                </p>
              </button>
            );
          })}
        </div>
      )}

      {/* Sticky Buy / Send Action Bar */}
      {tab !== 'coins' && tab !== 'supporters' && (
        <div className="fixed bottom-[72px] lg:bottom-4 inset-x-0 z-30 mx-auto max-w-3xl px-4">
          <div className="rounded-2xl border border-[#C89222]/45 bg-[#5B1024]/95 backdrop-blur-md p-3 flex items-center justify-between gap-2 shadow-2xl">
            <div className="min-w-0">
              <p className="text-xs font-black text-white truncate">{isAr ? selectedItem.nameAr : selectedItem.nameEn}</p>
              <p className="font-mono text-[11px] text-[#FFE28A]">
                {selectedItem.priceLabel} / {selectedItem.daysLabel}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => setShowSendModal(true)}
                className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-[#E8C56E]/55 bg-white/12 px-4 text-xs font-black text-[#FFF7E2] hover:bg-white/22 transition"
              >
                <Send className="h-3.5 w-3.5" />
                {isAr ? 'إرسال' : 'Send'}
              </button>
              <button
                disabled={busy}
                onClick={() => void handleBuy()}
                className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#E8C56E] to-[#FFE28A] px-5 text-xs font-black text-[#3A0816] disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {ownedIds.includes(selectedItem.id)
                  ? isAr ? 'ارتداء' : 'Equip'
                  : busy ? '...' : isAr ? 'يشتري' : 'Buy'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* My Bag Modal (حقيبتي) */}
      {showBag && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4" onClick={() => setShowBag(false)}>
          <div className="w-full max-w-md rounded-3xl border border-[#6E142C]/20 bg-white p-5 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[#F0E8EB] pb-3">
              <h2 className="text-base font-black text-[#6E142C] inline-flex items-center gap-2">
                <Backpack className="h-5 w-5 text-[#8A5B09]" />
                {isAr ? 'حقيبتي' : 'My Bag'}
              </h2>
              <button onClick={() => setShowBag(false)} className="text-[#6A4F58] hover:text-[#6E142C]"><X className="h-5 w-5" /></button>
            </div>
            {ownedItems.length === 0 ? (
              <p className="py-10 text-center text-xs text-[#6A4F58]">{isAr ? 'حقيبتك فارغة حالياً. اشترِ عنصراً من المتجر ليظهر هنا.' : 'Your bag is empty.'}</p>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 max-h-72 overflow-y-auto">
                {ownedItems.map((it) => (
                  <div key={it.id} className="rounded-2xl border border-[#EADFE2] bg-[#FBF8F9] p-3 text-center space-y-2">
                    <span className="text-3xl">{it.emoji}</span>
                    <p className="text-xs font-bold text-[#1E1115] truncate">{isAr ? it.nameAr : it.nameEn}</p>
                    <button
                      onClick={() => equipItem(it.id)}
                      className={`w-full min-h-[32px] rounded-lg text-[11px] font-bold ${
                        equippedId === it.id ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-[#6E142C] text-white'
                      }`}
                    >
                      {equippedId === it.id ? (isAr ? 'مُستخدم ✓' : 'Equipped') : isAr ? 'استخدام' : 'Equip'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Send Gift to Friend ID Modal */}
      {showSendModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4" onClick={() => setShowSendModal(false)}>
          <div className="w-full max-w-sm rounded-3xl border border-[#6E142C]/20 bg-white p-5 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black text-[#6E142C] inline-flex items-center gap-2">
                <Gift className="h-4 w-4 text-[#8A5B09]" />
                {isAr ? `إرسال «${selectedItem.nameAr}»` : `Send ${selectedItem.nameEn}`}
              </h2>
              <button onClick={() => setShowSendModal(false)} className="text-[#6A4F58] hover:text-[#6E142C]"><X className="h-4 w-4" /></button>
            </div>
            <input
              value={sendTargetId}
              onChange={(e) => setSendTargetId(e.target.value)}
              placeholder={isAr ? 'أدخل آيدي الصديق (ID)...' : 'Friend Tafran ID...'}
              className="w-full min-h-[42px] rounded-xl border border-[#DECED3] bg-[#FBF8F9] px-3 text-xs text-[#1E1115] placeholder:text-[#8E757E] focus:border-[#6E142C] focus:outline-none"
            />
            <button
              disabled={busy}
              onClick={() => void handleSendGift()}
              className="w-full min-h-[42px] rounded-xl bg-[#6E142C] hover:bg-[#520D20] text-xs font-black text-[#FFE28A] transition"
            >
              {busy ? '...' : isAr ? `إرسال الآن (${selectedItem.priceLabel})` : `Send (${selectedItem.priceLabel})`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
