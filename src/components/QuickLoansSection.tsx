import React, { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { formatCoins } from '../data/catalog';
import { sfx } from '../lib/sound';
import type { Language, LoanRequestRecord, UserProfile } from '../types';

const LOAN_PRESETS = [
  { amount: '100000', labelAr: '100 ألف', labelEn: '100K' },
  { amount: '1000000', labelAr: 'مليون', labelEn: '1M' },
  { amount: '10000000', labelAr: '10 مليون', labelEn: '10M' },
  { amount: '100000000', labelAr: '100 مليون', labelEn: '100M' },
];

interface QuickLoansSectionProps {
  lang: Language;
  profile: UserProfile | null;
  authedFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onSignIn: () => void;
  onToast?: (msg: string) => void;
}

export const QuickLoansSection: React.FC<QuickLoansSectionProps> = ({
  lang,
  profile,
  authedFetch,
  onSignIn,
  onToast,
}) => {
  const isAr = lang === 'ar';
  const [selectedLoanAmt, setSelectedLoanAmt] = useState<string>('100000');
  const [loanSubmitting, setLoanSubmitting] = useState(false);
  const [loanFeedback, setLoanFeedback] = useState<{ text: string; isErr?: boolean } | null>(null);
  const [myLoans, setMyLoans] = useState<LoanRequestRecord[]>([]);

  useEffect(() => {
    if (!profile) {
      setMyLoans([]);
      return;
    }
    let cancelled = false;
    authedFetch('/api/loans/mine')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && Array.isArray(d?.loans)) {
          setMyLoans(d.loans as LoanRequestRecord[]);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [profile, authedFetch]);

  const handleRequestLoan = async () => {
    if (!profile) {
      onSignIn();
      return;
    }
    sfx.tap();
    setLoanSubmitting(true);
    setLoanFeedback(null);
    try {
      const resp = await authedFetch('/api/loans/request', {
        method: 'POST',
        body: JSON.stringify({
          amount: selectedLoanAmt,
          displayName: profile.displayName,
          avatarUrl: profile.avatarUrl,
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; loan?: LoanRequestRecord; error?: string };
      if (!resp.ok || !data.ok) {
        setLoanFeedback({ text: data.error || (isAr ? 'تعذر إرسال طلب السلفة.' : 'Loan request failed.'), isErr: true });
      } else if (data.loan) {
        sfx.coin();
        setMyLoans((prev) => [data.loan!, ...prev.filter((l) => l.id !== data.loan!.id)]);
        const okText = isAr
          ? `تم إرسال طلب سلفة (${formatCoins(data.loan.amount)} كونز) وإشعار الإدارة بآيديك (${data.loan.tafranId})!`
          : `Loan request (${formatCoins(data.loan.amount)}) sent to Admin with ID ${data.loan.tafranId}!`;
        setLoanFeedback({ text: okText });
        onToast?.(okText);
      }
    } catch {
      setLoanFeedback({ text: isAr ? 'حدث خطأ في الاتصال بالخادم.' : 'Network error.', isErr: true });
    } finally {
      setLoanSubmitting(false);
    }
  };

  return (
    <section
      aria-label={isAr ? 'قسم السلف' : 'Loans'}
      className="rounded-3xl border border-[#6E142C]/25 bg-gradient-to-l from-[#FDF4F6] via-white to-[#FFF7E2]/60 p-4 space-y-3 shadow-[0_6px_22px_rgba(110,20,44,0.08)]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="h-10 w-10 rounded-xl bg-gradient-to-br from-[#6E142C] to-[#9D2459] text-[#FFE28A] flex items-center justify-center text-lg shadow-sm shrink-0">
            💸
          </span>
          <div>
            <h3 className="text-sm font-black text-[#6E142C]">
              {isAr ? 'قسم السلف' : 'Quick Loans'}
            </h3>
            <p className="text-[10.5px] text-[#5E464E]">
              {isAr
                ? 'اختر مبلغ السلفة ليصل إشعار للإدارة وترسلها مباشرة عبر الآيدي الخاص بك'
                : 'Choose a loan amount to notify Admin for direct ID payout'}
            </p>
          </div>
        </div>
        {profile?.tafranId && (
          <span className="shrink-0 rounded-lg border border-[#6E142C]/20 bg-white px-2 py-1 font-mono text-[10px] font-black text-[#6E142C]">
            ID: {profile.tafranId}
          </span>
        )}
      </div>

      <div className="grid grid-cols-4 gap-2">
        {LOAN_PRESETS.map((opt) => {
          const active = selectedLoanAmt === opt.amount;
          return (
            <button
              key={opt.amount}
              type="button"
              onClick={() => {
                sfx.tap();
                setSelectedLoanAmt(opt.amount);
              }}
              className={`min-h-[42px] rounded-xl border px-2 py-1.5 text-center transition ${
                active
                  ? 'border-[#C89222] bg-[#6E142C] text-[#FFE28A] font-black shadow-sm'
                  : 'border-[#DECED3] bg-white text-[#1E1115] font-bold hover:border-[#6E142C]/45'
              }`}
            >
              <div className="text-xs leading-tight">{isAr ? opt.labelAr : opt.labelEn}</div>
              <div className={`text-[9px] font-mono ${active ? 'text-[#FFF7E2]/85' : 'text-[#8A5B09]'}`}>
                {opt.labelEn}
              </div>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        disabled={loanSubmitting}
        onClick={() => void handleRequestLoan()}
        className="w-full min-h-[42px] rounded-xl bg-gradient-to-l from-[#7A1832] via-[#6E142C] to-[#4E0B1E] border border-[#C89222]/50 text-xs font-black text-[#FFF7E2] hover:brightness-110 transition disabled:opacity-55 flex items-center justify-center gap-2 shadow-sm"
      >
        <Send className="h-3.5 w-3.5 text-[#FFE28A]" />
        {loanSubmitting
          ? isAr
            ? 'جاري إرسال الطلب للإدارة...'
            : 'Sending...'
          : profile
            ? isAr
              ? `طلب سلفة ${LOAN_PRESETS.find((p) => p.amount === selectedLoanAmt)?.labelAr || ''} وإشعار الإدارة`
              : `Request ${LOAN_PRESETS.find((p) => p.amount === selectedLoanAmt)?.labelEn || ''} Loan`
            : isAr
              ? 'سجّل الدخول لطلب السلفة'
              : 'Sign In to Request Loan'}
      </button>

      {loanFeedback && (
        <p className={`text-[11px] font-bold ${loanFeedback.isErr ? 'text-rose-700' : 'text-emerald-700'}`}>
          {loanFeedback.text}
        </p>
      )}

      {myLoans.length > 0 && (
        <div className="pt-2 border-t border-[#DECED3] space-y-1.5">
          {myLoans.slice(0, 4).map((l) => (
            <div
              key={l.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-[#EADFE2] bg-white px-3 py-1.5 text-[11px]"
            >
              <span className="font-mono font-black text-[#6E142C]">
                {formatCoins(l.amount)} {isAr ? 'كونز' : 'COINS'}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                  l.status === 'approved'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : l.status === 'rejected'
                      ? 'bg-rose-50 text-rose-700 border border-rose-200'
                      : 'bg-amber-50 text-amber-800 border border-amber-200'
                }`}
              >
                {l.status === 'approved'
                  ? isAr
                    ? 'تم الإرسال ✓'
                    : 'Sent ✓'
                  : l.status === 'rejected'
                    ? isAr
                      ? 'مرفوض'
                      : 'Rejected'
                    : isAr
                      ? 'قيد المراجعة'
                      : 'Pending'}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
