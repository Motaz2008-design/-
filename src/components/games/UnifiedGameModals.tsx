import React from 'react';
import { Award, Crown, History, Trophy, X } from 'lucide-react';
import { formatCoins, formatCompactCoins } from '../../data/catalog';

export interface UnifiedRoundRankEntry {
  rank: number;
  uid: string;
  tafranId: string;
  displayName: string;
  picks: Array<{ id: string; label: string; amount: string }>;
  totalBet: string;
  totalPayout: string;
  netProfit: string;
  loss: string;
  won: boolean;
}

export interface UnifiedRoundHistoryItem {
  roundNumber: number;
  winningId: string;
  winningLabel: string;
  multiplier: number;
  picks: Array<{ id: string; label: string; amount: string }>;
  totalBet: string;
  totalPayout: string;
  netProfit: string;
  loss: string;
  rank: number;
  won: boolean;
  settledAt: string;
}

export interface UnifiedPlayerStats {
  uid: string;
  tafranId: string;
  displayName: string;
  roundsPlayed: number;
  totalStaked: string;
  totalWon: string;
  totalLost: string;
  netResult: string;
  winsCount: number;
  lossesCount: number;
  bestWin: string;
  highestBet: string;
  history: UnifiedRoundHistoryItem[];
}

export interface UnifiedTopOneEntry {
  rank: number;
  uid: string;
  tafranId: string;
  displayName: string;
  totalWon: string;
  totalStaked: string;
  netResult: string;
  bestWin: string;
  highestBet: string;
  winsCount: number;
  roundsPlayed: number;
}

export interface UnifiedTopOneData {
  topPlayers: UnifiedTopOneEntry[];
  highestBet: { displayName: string; tafranId: string; amount: string } | null;
  biggestWin: { displayName: string; tafranId: string; amount: string } | null;
  totalBetsAllTime: string;
}

export const UnifiedGameActionBar: React.FC<{
  isAr: boolean;
  hasLastResult: boolean;
  onOpenResults: () => void;
  onOpenTopOne: () => void;
  onOpenHistory: () => void;
}> = ({ isAr, hasLastResult, onOpenResults, onOpenTopOne, onOpenHistory }) => (
  <div className="grid grid-cols-3 gap-1.5">
    <button
      type="button"
      onClick={onOpenResults}
      disabled={!hasLastResult}
      className="min-h-[36px] rounded-xl border border-[#FFE28A]/50 bg-black/45 px-2 text-[10.5px] font-black text-[#FFE28A] hover:bg-white/10 disabled:opacity-40 flex items-center justify-center gap-1 transition"
    >
      <Award className="h-3.5 w-3.5" />
      <span>{isAr ? 'النتائج' : 'Results'}</span>
    </button>
    <button
      type="button"
      onClick={onOpenTopOne}
      className="min-h-[36px] rounded-xl border border-[#F5C542]/75 bg-gradient-to-l from-[#7F1D1D]/90 to-[#92400E]/90 px-2 text-[10.5px] font-black text-[#FFF7E2] hover:brightness-110 flex items-center justify-center gap-1 transition shadow-sm"
    >
      <Crown className="h-3.5 w-3.5 text-[#FFE28A]" />
      <span>Top One</span>
    </button>
    <button
      type="button"
      onClick={onOpenHistory}
      className="min-h-[36px] rounded-xl border border-[#C084FC]/50 bg-black/45 px-2 text-[10.5px] font-black text-[#F3E8FF] hover:bg-white/10 flex items-center justify-center gap-1 transition"
    >
      <History className="h-3.5 w-3.5 text-[#FFE28A]" />
      <span>{isAr ? 'سجلي' : 'History'}</span>
    </button>
  </div>
);

export const UnifiedRoundResultsModal: React.FC<{
  isAr: boolean;
  gameTitle: string;
  roundNumber: number;
  winningLabel: string;
  multiplier: number;
  rankings: UnifiedRoundRankEntry[];
  myUid?: string;
  onClose: () => void;
}> = ({ isAr, gameTitle, roundNumber, winningLabel, multiplier, rankings, myUid, onClose }) => {
  const top3 = rankings.slice(0, 3);
  const myEntry = myUid ? rankings.find((r) => r.uid === myUid) || null : null;

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/75 backdrop-blur-sm p-3"
      onClick={onClose}
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div
        className="w-full max-w-[400px] max-h-[88dvh] overflow-y-auto rounded-[28px] border-2 border-[#FFE28A] bg-gradient-to-b from-[#3A0816] via-[#2B0A47] to-[#120325] text-white shadow-[0_20px_60px_rgba(0,0,0,0.75)] p-4 space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-black text-[#FFE28A] flex items-center gap-1.5">
              <Trophy className="h-4 w-4" />
              {isAr ? `نتائج ${gameTitle} · جولة #${roundNumber}` : `${gameTitle} Round #${roundNumber}`}
            </h3>
            <p className="text-[11px] font-bold text-amber-100 mt-0.5">
              {isAr ? 'الفائز: ' : 'Winner: '}
              <span className="text-[#FFE28A]">{winningLabel}</span>{' '}
              <span className="rounded-full bg-[#FFE28A] text-[#3B0764] px-1.5 py-0.5 font-mono text-[10px] font-black">
                X{multiplier}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full border border-[#FFE28A]/50 bg-black/35 text-[#FFE28A] flex items-center justify-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 1st / 2nd / 3rd Podium */}
        <div className="space-y-1.5">
          <h4 className="text-[11px] font-black text-amber-200">
            {isAr ? 'ترتيب الفائزين (الأول · الثاني · الثالث)' : 'Top 3 Podium'}
          </h4>
          {top3.length === 0 ? (
            <div className="rounded-2xl border border-white/15 bg-black/30 p-3 text-center text-[11px] text-white/75">
              {isAr ? 'لم يشارك لاعبون في هذه الجولة.' : 'No players in this round.'}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1.5 text-center">
              {[1, 2, 3].map((pos) => {
                const entry = top3[pos - 1];
                const medal = pos === 1 ? '🥇' : pos === 2 ? '🥈' : '🥉';
                const border =
                  pos === 1
                    ? 'border-[#FFE28A] bg-gradient-to-b from-amber-600/45 to-black/50'
                    : pos === 2
                      ? 'border-slate-300/75 bg-gradient-to-b from-slate-500/35 to-black/50'
                      : 'border-amber-700/75 bg-gradient-to-b from-orange-900/45 to-black/50';
                return (
                  <div key={pos} className={`rounded-2xl border p-2 ${border}`}>
                    <div className="text-xl leading-none">{medal}</div>
                    <p className="mt-1 text-[10px] font-black text-white truncate">
                      {entry ? entry.displayName : '—'}
                    </p>
                    {entry && (
                      <>
                        <p className="text-[8.5px] font-mono text-amber-200/80">ID: {entry.tafranId}</p>
                        <p className="mt-0.5 font-mono text-[10px] font-black text-emerald-300 tabular-nums">
                          {BigInt(entry.totalPayout) > 0n ? `+${formatCompactCoins(entry.totalPayout)}` : '0'}
                        </p>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* My Personal Breakdown */}
        {myEntry && (
          <div
            className={`rounded-2xl border-2 p-3 space-y-2 ${
              myEntry.won
                ? 'border-emerald-400 bg-emerald-950/60'
                : 'border-rose-400 bg-rose-950/60'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-[11px] font-black">
              <span>
                {myEntry.won ? '🎉 ' : '📊 '}
                {myEntry.displayName} (ID: {myEntry.tafranId})
              </span>
              <span className="rounded-full bg-[#FFE28A] text-[#3B0764] px-2 py-0.5 text-[10px]">
                #{myEntry.rank}
              </span>
            </div>
            <div className="flex flex-wrap gap-1">
              {myEntry.picks.map((p) => (
                <span key={p.id} className="rounded-lg bg-black/40 border border-white/15 px-1.5 py-0.5 text-[9.5px] font-bold">
                  {p.label}: {formatCompactCoins(p.amount)}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-1.5 text-center">
              <div className="rounded-xl bg-black/40 p-1.5">
                <div className="text-[9px] text-amber-200">{isAr ? 'الرهان' : 'Bet'}</div>
                <div className="font-mono text-[10.5px] font-black text-white">{formatCoins(myEntry.totalBet)}</div>
              </div>
              <div className="rounded-xl bg-black/40 p-1.5">
                <div className="text-[9px] text-emerald-300">{isAr ? 'إجمالي العائد' : 'Payout'}</div>
                <div className="font-mono text-[10.5px] font-black text-emerald-200">
                  {formatCoins(myEntry.totalPayout)}
                </div>
              </div>
              <div className="rounded-xl bg-black/40 p-1.5">
                <div className="text-[9px] text-rose-300">
                  {BigInt(myEntry.netProfit) > 0n
                    ? (isAr ? 'صافي الربح' : 'Net Win')
                    : (isAr ? 'الخسارة' : 'Loss')}
                </div>
                <div
                  className={`font-mono text-[10.5px] font-black ${
                    BigInt(myEntry.netProfit) > 0n ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {BigInt(myEntry.netProfit) > 0n
                    ? `+${formatCoins(myEntry.netProfit)}`
                    : BigInt(myEntry.loss) > 0n
                      ? `-${formatCoins(myEntry.loss)}`
                      : '0'}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Formula Transparency Note */}
        <p className="rounded-xl border border-[#FFE28A]/30 bg-black/35 px-2.5 py-1.5 text-center text-[9.5px] text-amber-100/90 leading-relaxed">
          {isAr
            ? 'المعادلة: صافي نتيجة الجولة = إجمالي العائد − مبلغ الرهان (إجمالي العائد يشمل أصل الرهان للفائز، والاحتساب يتم تلقائياً من السيرفر لمنع التكرار).'
            : 'Formula: Net = Total Payout − Total Bet (Payout includes original stake; calculated server-side once per round).'}
        </p>

        {/* Full Round Ranking List */}
        {rankings.length > 3 && (
          <div className="space-y-1 max-h-40 overflow-y-auto">
            {rankings.slice(3, 15).map((r) => (
              <div
                key={r.uid}
                className="flex items-center justify-between gap-2 rounded-xl bg-black/35 border border-white/10 px-2.5 py-1.5 text-[10.5px]"
              >
                <span className="truncate">
                  <strong className="text-[#FFE28A] font-mono">#{r.rank}</strong> {r.displayName}{' '}
                  <span className="text-white/60 font-mono text-[9px]">({r.tafranId})</span>
                </span>
                <span className={`font-mono font-black shrink-0 ${r.won ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {r.won ? `+${formatCompactCoins(r.totalPayout)}` : `-${formatCompactCoins(r.loss)}`}
                </span>
              </div>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[42px] rounded-2xl bg-gradient-to-b from-[#FFE68C] to-[#D4971B] text-xs font-black text-[#4A0B1C] hover:brightness-105 transition"
        >
          {isAr ? 'حسناً — الجولة التالية' : 'OK — Next Round'}
        </button>
      </div>
    </div>
  );
};

export const UnifiedTopOneModal: React.FC<{
  isAr: boolean;
  gameTitle: string;
  topOne: UnifiedTopOneData | null;
  onClose: () => void;
}> = ({ isAr, gameTitle, topOne, onClose }) => {
  const list = topOne?.topPlayers || [];
  const king = list[0] || null;

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/75 backdrop-blur-sm p-3"
      onClick={onClose}
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div
        className="w-full max-w-[400px] max-h-[88dvh] overflow-y-auto rounded-[28px] border-2 border-[#FFE28A] bg-gradient-to-b from-[#4A0B1C] via-[#3B0764] to-[#120325] text-white shadow-[0_20px_60px_rgba(0,0,0,0.75)] p-4 space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-black text-[#FFE28A] flex items-center gap-1.5">
            <Crown className="h-5 w-5" />
            {isAr ? `Top One · ${gameTitle}` : `Top One · ${gameTitle}`}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full border border-[#FFE28A]/50 bg-black/35 text-[#FFE28A] flex items-center justify-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* #1 Champion Spotlight */}
        {king ? (
          <div className="rounded-2xl border-2 border-[#FFE28A] bg-gradient-to-l from-amber-700/60 via-purple-900/70 to-amber-800/60 p-3 text-center space-y-1 shadow-[0_0_24px_rgba(245,197,66,0.35)]">
            <div className="text-2xl leading-none">👑</div>
            <p className="text-sm font-black text-[#FFE28A]">{king.displayName}</p>
            <p className="text-[10px] font-mono text-amber-100/85">ID: {king.tafranId}</p>
            <p className="font-mono text-base font-black text-emerald-300 tabular-nums">
              {formatCoins(king.totalWon)} {isAr ? 'كونز أرباح' : 'COINS Won'}
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-white/15 bg-black/30 p-4 text-center text-xs text-white/75">
            {isAr ? 'لم يتم تسجيل نتائج بعد — كن أول متصدر Top One!' : 'No results yet — be the first Top One!'}
          </div>
        )}

        {/* Global Records */}
        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div className="rounded-xl border border-[#FFE28A]/35 bg-black/40 p-2">
            <div className="text-[9px] text-amber-200">{isAr ? 'أعلى رهان' : 'Highest Bet'}</div>
            <div className="font-mono text-[10.5px] font-black text-white">
              {topOne?.highestBet ? formatCompactCoins(topOne.highestBet.amount) : '0'}
            </div>
            {topOne?.highestBet && (
              <div className="text-[8px] text-amber-200/75 truncate">{topOne.highestBet.displayName}</div>
            )}
          </div>
          <div className="rounded-xl border border-emerald-400/40 bg-black/40 p-2">
            <div className="text-[9px] text-emerald-300">{isAr ? 'أكبر ربح' : 'Biggest Win'}</div>
            <div className="font-mono text-[10.5px] font-black text-emerald-200">
              {topOne?.biggestWin ? formatCompactCoins(topOne.biggestWin.amount) : '0'}
            </div>
            {topOne?.biggestWin && (
              <div className="text-[8px] text-emerald-200/75 truncate">{topOne.biggestWin.displayName}</div>
            )}
          </div>
          <div className="rounded-xl border border-purple-400/40 bg-black/40 p-2">
            <div className="text-[9px] text-purple-200">{isAr ? 'إجمالي الرهانات' : 'Total Bets'}</div>
            <div className="font-mono text-[10.5px] font-black text-white">
              {formatCompactCoins(topOne?.totalBetsAllTime || '0')}
            </div>
          </div>
        </div>

        {/* Leaderboard Table */}
        <div className="space-y-1.5 max-h-60 overflow-y-auto">
          {list.map((p) => (
            <div
              key={p.uid}
              className="flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono text-xs font-black text-[#FFE28A] w-6 shrink-0 text-center">
                  {p.rank === 1 ? '🥇' : p.rank === 2 ? '🥈' : p.rank === 3 ? '🥉' : `#${p.rank}`}
                </span>
                <div className="min-w-0">
                  <p className="font-black text-white truncate">{p.displayName}</p>
                  <p className="text-[9px] font-mono text-amber-100/70">
                    ID: {p.tafranId} · {isAr ? `${p.winsCount} فوز / ${p.roundsPlayed} جولة` : `${p.winsCount}W / ${p.roundsPlayed}R`}
                  </p>
                </div>
              </div>
              <div className="text-end shrink-0">
                <p className="font-mono text-[11px] font-black text-emerald-300">{formatCompactCoins(p.totalWon)}</p>
                <p className="text-[8.5px] font-mono text-white/60">
                  {isAr ? `رهان: ${formatCompactCoins(p.totalStaked)}` : `Bet: ${formatCompactCoins(p.totalStaked)}`}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const UnifiedPlayerHistoryModal: React.FC<{
  isAr: boolean;
  gameTitle: string;
  stats: UnifiedPlayerStats | null;
  onClose: () => void;
}> = ({ isAr, gameTitle, stats, onClose }) => {
  const netBig = BigInt(stats?.netResult || '0');
  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/75 backdrop-blur-sm p-3"
      onClick={onClose}
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div
        className="w-full max-w-[400px] max-h-[88dvh] overflow-y-auto rounded-[28px] border-2 border-[#FFE28A] bg-gradient-to-b from-[#2E0A52] via-[#1E0639] to-[#120325] text-white shadow-[0_20px_60px_rgba(0,0,0,0.75)] p-4 space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-black text-[#FFE28A] flex items-center gap-1.5">
            <History className="h-4 w-4" />
            {isAr ? `سجل وإحصائيات ${gameTitle}` : `${gameTitle} Stats & History`}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full border border-[#FFE28A]/50 bg-black/35 text-[#FFE28A] flex items-center justify-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded-xl border border-white/15 bg-black/40 p-2">
            <div className="text-[9.5px] text-amber-200">{isAr ? 'عدد الجولات' : 'Rounds'}</div>
            <div className="font-mono text-sm font-black text-white">{stats?.roundsPlayed || 0}</div>
            <div className="text-[9px] text-white/70">
              {isAr ? `فوز ${stats?.winsCount || 0} · خسارة ${stats?.lossesCount || 0}` : `${stats?.winsCount || 0}W · ${stats?.lossesCount || 0}L`}
            </div>
          </div>
          <div className="rounded-xl border border-amber-300/35 bg-black/40 p-2">
            <div className="text-[9.5px] text-amber-200">{isAr ? 'إجمالي الرهانات' : 'Total Staked'}</div>
            <div className="font-mono text-sm font-black text-white">{formatCoins(stats?.totalStaked || '0')}</div>
          </div>
          <div className="rounded-xl border border-emerald-400/40 bg-emerald-950/50 p-2">
            <div className="text-[9.5px] text-emerald-300">{isAr ? 'إجمالي الأرباح' : 'Total Won'}</div>
            <div className="font-mono text-sm font-black text-emerald-200">{formatCoins(stats?.totalWon || '0')}</div>
          </div>
          <div className="rounded-xl border border-rose-400/40 bg-rose-950/50 p-2">
            <div className="text-[9.5px] text-rose-300">{isAr ? 'إجمالي الخسائر' : 'Total Lost'}</div>
            <div className="font-mono text-sm font-black text-rose-200">{formatCoins(stats?.totalLost || '0')}</div>
          </div>
          <div className="rounded-xl border border-[#FFE28A]/45 bg-black/45 p-2">
            <div className="text-[9.5px] text-[#FFE28A]">{isAr ? 'صافي النتيجة' : 'Net Result'}</div>
            <div className={`font-mono text-sm font-black ${netBig >= 0n ? 'text-emerald-300' : 'text-rose-300'}`}>
              {netBig > 0n ? `+${formatCoins(netBig)}` : formatCoins(netBig)}
            </div>
          </div>
          <div className="rounded-xl border border-purple-400/45 bg-black/45 p-2">
            <div className="text-[9.5px] text-purple-200">{isAr ? 'أفضل نتيجة' : 'Best Win'}</div>
            <div className="font-mono text-sm font-black text-[#FFE28A]">{formatCoins(stats?.bestWin || '0')}</div>
          </div>
        </div>

        {/* Round-by-Round Log */}
        <div className="space-y-1.5 max-h-60 overflow-y-auto">
          <h4 className="text-[11px] font-black text-amber-200">{isAr ? 'آخر الجولات' : 'Recent Rounds'}</h4>
          {(stats?.history || []).length === 0 ? (
            <p className="py-6 text-center text-xs text-white/65">
              {isAr ? 'لا يوجد سجل جولات بعد.' : 'No round history yet.'}
            </p>
          ) : (
            (stats?.history || []).map((h) => (
              <div
                key={`${h.roundNumber}-${h.settledAt}`}
                className="rounded-xl border border-white/15 bg-black/40 p-2 text-[10.5px] space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-[#FFE28A]">
                    #{h.roundNumber} · {h.winningLabel} (X{h.multiplier})
                  </span>
                  <span className={`font-mono font-black ${h.won ? 'text-emerald-300' : 'text-rose-300'}`}>
                    {h.won ? `+${formatCompactCoins(h.totalPayout)}` : `-${formatCompactCoins(h.loss)}`}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-1 text-[9.5px] text-white/75">
                  <span>
                    {h.picks.map((p) => `${p.label}: ${formatCompactCoins(p.amount)}`).join(' · ')}
                  </span>
                  <span className="font-mono">
                    {isAr ? `رهان: ${formatCompactCoins(h.totalBet)} · ترتيب #${h.rank}` : `Bet ${formatCompactCoins(h.totalBet)} · #${h.rank}`}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
