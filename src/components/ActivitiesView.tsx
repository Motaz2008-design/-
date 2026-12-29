import React, { useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Coins,
  Gamepad2,
  Megaphone,
  Mic,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { formatCoins, INITIAL_EVENTS } from '../data/catalog';
import { sfx } from '../lib/sound';
import type {
  AnnouncementRecord,
  CompetitionRecord,
  EconomyOverview,
  Language,
  NavTab,
  UserProfile,
} from '../types';

interface ActivitiesViewProps {
  lang: Language;
  profile: UserProfile | null;
  economy: EconomyOverview | null;
  competitions: CompetitionRecord[];
  announcements: AnnouncementRecord[];
  onClaimDaily: () => Promise<{ claimed?: number; error?: string }>;
  onNavigateTab: (tab: NavTab) => void;
  onSignIn: () => void;
}

const MISSIONS_KEY = 'tafran_daily_missions';

interface MissionItem {
  id: string;
  titleAr: string;
  descAr: string;
  rewardLabel: string;
  actionLabel: string;
  targetTab: NavTab;
}

const DAILY_MISSIONS: MissionItem[] = [
  {
    id: 'visit_room',
    titleAr: 'انضم إلى غرفة صوتية',
    descAr: 'ادخل أي غرفة صوتية مباشرة واستمتع بالموسيقى والصدى',
    rewardLabel: 'نقطة نشاط',
    actionLabel: 'اذهب للغرف',
    targetTab: 'home',
  },
  {
    id: 'play_game',
    titleAr: 'العب جولة في صالة الألعاب',
    descAr: 'جرب القط الجشع أو الكيرم أو الدومينو أو الجاكرو',
    rewardLabel: 'نقطتا نشاط',
    actionLabel: 'افتح الألعاب',
    targetTab: 'games',
  },
  {
    id: 'share_moment',
    titleAr: 'شارك لحظة مع الأصدقاء',
    descAr: 'انشر صورة أو خاطرة قصيرة في صفحة اللحظات',
    rewardLabel: 'نقطة نشاط',
    actionLabel: 'انشر لحظة',
    targetTab: 'moments',
  },
];

export const ActivitiesView: React.FC<ActivitiesViewProps> = ({
  lang,
  profile,
  economy,
  competitions,
  announcements,
  onClaimDaily,
  onNavigateTab,
  onSignIn,
}) => {
  const isAr = lang === 'ar';
  const [filter, setFilter] = useState<'all' | 'missions' | 'competitions' | 'events'>('all');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const today = new Date().toISOString().slice(0, 10);

  const [completedMissions, setCompletedMissions] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(MISSIONS_KEY) || '{}') as { date?: string; ids?: string[] };
      return saved.date === today && Array.isArray(saved.ids) ? saved.ids : [];
    } catch {
      return [];
    }
  });

  const markMissionDone = (id: string, tab: NavTab) => {
    sfx.tap();
    if (!completedMissions.includes(id)) {
      const next = [...completedMissions, id];
      setCompletedMissions(next);
      try {
        localStorage.setItem(MISSIONS_KEY, JSON.stringify({ date: today, ids: next }));
      } catch {
        // ignore
      }
    }
    onNavigateTab(tab);
  };

  const handleDailyClick = async () => {
    if (!profile) return onSignIn();
    const res = await onClaimDaily();
    if (res.error) setStatusMsg(res.error);
    else {
      sfx.coin();
      setStatusMsg(
        isAr
          ? `تمت إضافة +${formatCoins(res.claimed || 0)} كونز مكافأة تسجيل الدخول اليومي!`
          : `Claimed +${formatCoins(res.claimed || 0)} COINS!`,
      );
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1E1115]">
            {isAr ? 'الأنشطة والفعاليات' : 'Activities & Events'}
          </h1>
          <p className="mt-1 text-sm text-[#6A4F58]">
            {isAr
              ? 'مكافآت يومية، مهام تفاعلية، بطولات، وجدول السهرات الرسمية.'
              : 'Daily rewards, missions, competitions, and scheduled events.'}
          </p>
        </div>

        <div className="flex items-center gap-1 overflow-x-auto pb-1">
          {[
            { id: 'all' as const, ar: 'الكل', en: 'All' },
            { id: 'missions' as const, ar: 'المهام', en: 'Missions' },
            { id: 'competitions' as const, ar: 'المسابقات', en: 'Contests' },
            { id: 'events' as const, ar: 'الفعاليات', en: 'Events' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setFilter(t.id)}
              className={`min-h-[38px] rounded-xl px-3.5 text-xs font-bold transition whitespace-nowrap shrink-0 ${
                filter === t.id ? 'bg-[#6E142C] text-white shadow-xs' : 'bg-[#F6EEF1] text-[#5E464E] hover:text-[#6E142C]'
              }`}
            >
              {isAr ? t.ar : t.en}
            </button>
          ))}
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-2xl border border-[#C89222]/35 bg-[#FFF7E2] px-4 py-3 text-xs font-bold text-[#8A5B09]">
          {statusMsg}
        </div>
      )}

      {/* Daily Check-in Reward Banner */}
      <section className="rounded-3xl border border-[#C89222]/45 bg-gradient-to-l from-[#7A1832] via-[#6E142C] to-[#4A0B1C] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-[0_10px_28px_rgba(110,20,44,0.2)]">
        <div className="flex items-start gap-3.5">
          <div className="h-12 w-12 rounded-2xl bg-white/15 text-[#FFE28A] flex items-center justify-center shrink-0">
            <Coins className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-white">
              {isAr ? 'مكافأة تسجيل الدخول اليومي' : 'Daily Check-In Reward'}
            </h2>
            <p className="mt-1 text-xs text-white/85">
              {isAr
                ? `استلم ${economy ? formatCoins(economy.dailyRewardAmount) : '1,000,000,000'} كونز افتراضية كل يوم عند دخولك إلى طفران شات.`
                : `Claim ${economy ? formatCoins(economy.dailyRewardAmount) : '1,000,000,000'} virtual COINS every day.`}
            </p>
          </div>
        </div>
        <button
          onClick={handleDailyClick}
          className="min-h-[44px] rounded-xl bg-gradient-to-l from-[#E8C56E] to-[#FFE28A] px-6 text-xs font-black text-[#3A0816] hover:brightness-105 transition whitespace-nowrap shrink-0"
        >
          {isAr ? 'استلم مكافأة اليوم' : 'Claim Reward'}
        </button>
      </section>

      {/* Announcements */}
      {announcements.length > 0 && filter === 'all' && (
        <section className="space-y-3">
          <h2 className="text-base font-extrabold text-[#1E1115] flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-[#6E142C]" />
            {isAr ? 'أخبار وإعلانات المنصة' : 'Announcements'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {announcements.slice(0, 4).map((a) => (
              <div key={a.id} className="rounded-2xl border border-[#EADFE2] bg-[#FBF8F9] p-4 shadow-xs">
                <h3 className="text-sm font-bold text-[#1E1115]">{a.title}</h3>
                <p className="mt-1 text-xs text-[#5E464E] leading-relaxed">{a.body}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Daily Missions */}
      {(filter === 'all' || filter === 'missions') && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-[#1E1115] flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#9D2459]" />
              {isAr ? 'المهام اليومية' : 'Daily Missions'}
            </h2>
            <span className="text-xs text-[#6A4F58] font-mono font-bold tabular-nums">
              {completedMissions.length}/{DAILY_MISSIONS.length} {isAr ? 'مكتملة' : 'done'}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {DAILY_MISSIONS.map((m) => {
              const done = completedMissions.includes(m.id);
              const Icon = m.targetTab === 'home' ? Mic : m.targetTab === 'games' ? Gamepad2 : Sparkles;
              return (
                <div key={m.id} className="rounded-2xl border border-[#EADFE2] bg-white p-5 flex flex-col justify-between gap-4 shadow-[0_2px_10px_rgba(110,20,44,0.05)]">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="h-9 w-9 rounded-xl bg-[#FDF4F6] text-[#6E142C] flex items-center justify-center">
                        <Icon className="h-5 w-5" />
                      </span>
                      {done ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                          <CheckCircle2 className="h-4 w-4" />
                          {isAr ? 'تمت' : 'Done'}
                        </span>
                      ) : (
                        <span className="text-xs font-bold text-[#8A5B09]">{m.rewardLabel}</span>
                      )}
                    </div>
                    <h3 className="text-sm font-extrabold text-[#1E1115]">{m.titleAr}</h3>
                    <p className="text-xs text-[#6A4F58] leading-relaxed">{m.descAr}</p>
                  </div>
                  <button
                    onClick={() => markMissionDone(m.id, m.targetTab)}
                    className={`min-h-[40px] w-full rounded-xl text-xs font-extrabold transition ${
                      done
                        ? 'border border-[#DECED3] bg-[#FBF8F9] text-[#5E464E] hover:bg-[#F6EEF1]'
                        : 'bg-[#6E142C] text-white hover:bg-[#520D20]'
                    }`}
                  >
                    {m.actionLabel}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Competitions */}
      {(filter === 'all' || filter === 'competitions') && (
        <section className="space-y-3">
          <h2 className="text-base font-extrabold text-[#1E1115] flex items-center gap-2">
            <Trophy className="h-4 w-4 text-[#C89222]" />
            {isAr ? 'المسابقات النشطة' : 'Active Competitions'}
          </h2>
          {competitions.length === 0 ? (
            <div className="rounded-2xl border border-[#EADFE2] bg-[#FBF8F9] p-6 text-center text-xs text-[#6A4F58]">
              {isAr ? 'يتم نشر المسابقات الجديدة هنا فور اعتمادها من الإدارة.' : 'New competitions appear here once posted.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {competitions.map((c) => (
                <div key={c.id} className="rounded-2xl border border-[#C89222]/35 bg-[#FDF4F6] p-5 space-y-2 shadow-xs">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#6A4F58]">
                    <span className="font-semibold">{c.cadence}</span>
                    <span className="font-mono font-black text-[#8A5B09] tabular-nums">
                      {formatCoins(c.prizeCoins)} {isAr ? 'كونز' : 'COINS'}
                    </span>
                  </div>
                  <h3 className="text-base font-extrabold text-[#1E1115]">{c.title}</h3>
                  <p className="text-xs text-[#5E464E] leading-relaxed">{c.description}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Events Schedule */}
      {(filter === 'all' || filter === 'events') && (
        <section className="space-y-3">
          <h2 className="text-base font-extrabold text-[#1E1115] flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-[#0F766E]" />
            {isAr ? 'جدول الفعاليات والسهرات' : 'Events Schedule'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {INITIAL_EVENTS.map((ev) => (
              <div key={ev.id} className="rounded-2xl border border-[#EADFE2] bg-white p-5 space-y-2.5 shadow-[0_2px_10px_rgba(110,20,44,0.05)]">
                <div className="text-xs text-[#6A4F58]">
                  <span className="font-bold text-[#0F766E]">{ev.category}</span>
                  <span className="mx-1.5">·</span>
                  <span className="font-semibold text-[#8A5B09]">{ev.dateLabel}</span>
                </div>
                <h3 className="text-base font-extrabold text-[#1E1115]">{isAr ? ev.titleAr : ev.titleEn}</h3>
                <p className="text-xs text-[#5E464E] leading-relaxed">{ev.description}</p>
                <div className="pt-2.5 border-t border-[#F0E8EB] flex items-center justify-between text-xs text-[#6A4F58]">
                  <span>{ev.hostName}</span>
                  <span className="font-bold text-[#6E142C]">{ev.prizeLabel}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
