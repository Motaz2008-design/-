import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Ban,
  Coins,
  Crown,
  Eye,
  KeyRound,
  RefreshCw,
  Shield,
  ShieldCheck,
  ShieldOff,
  Smartphone,
  UserPlus,
  Users,
} from 'lucide-react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import type { SuperAdminAuditEntry, SuperAdminPermissions, SuperAdminRecord } from '../types';
import { auth, db } from '../lib/firebase';
import { sfx } from '../lib/sound';

interface SuperAdminPanelProps {
  idToken: string;
  isOwner: boolean;
  onBack: () => void;
  onSyncSuperAdminsSnapshot?: (snapshot: { superAdmins: SuperAdminRecord[]; phoneBannedUsers?: string[] }) => void;
}

const PERM_LABELS: Array<{ key: keyof SuperAdminPermissions; label: string }> = [
  { key: 'addCoins', label: 'إضافة كونز (من 100T)' },
  { key: 'manageBanners', label: 'إدارة البنرات' },
  { key: 'banUsers', label: 'حظر المستخدمين' },
  { key: 'phoneBan', label: 'حظر الهاتف' },
  { key: 'unbanUsers', label: 'فك الحظر' },
  { key: 'changeIds', label: 'تغيير الآيدي' },
  { key: 'sendGifts', label: 'إرسال هدايا' },
  { key: 'manageEvents', label: 'إدارة الفعاليات' },
];

const DEFAULT_PERMS: SuperAdminPermissions = {
  addCoins: true,
  manageBanners: true,
  banUsers: true,
  phoneBan: false,
  unbanUsers: true,
  changeIds: true,
  sendGifts: true,
  manageEvents: true,
};

function fmtCoins(val: string | undefined): string {
  if (!val || !/^[0-9]+$/.test(val)) return '0';
  try {
    return BigInt(val).toLocaleString('en-US');
  } catch {
    return val;
  }
}

export const SuperAdminPanel: React.FC<SuperAdminPanelProps> = ({
  idToken,
  isOwner,
  onBack,
  onSyncSuperAdminsSnapshot,
}) => {
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [tab, setTab] = useState<'manage' | 'audit' | 'actions'>(isOwner ? 'manage' : 'actions');

  // Owner state
  const [superAdmins, setSuperAdmins] = useState<SuperAdminRecord[]>([]);
  const [auditEntries, setAuditEntries] = useState<SuperAdminAuditEntry[]>([]);
  const [promoteId, setPromoteId] = useState('');
  const [promotePerms, setPromotePerms] = useState<SuperAdminPermissions>(DEFAULT_PERMS);

  // Own Super Admin wallet & perms
  const [myBalance, setMyBalance] = useState('0');
  const [myPerms, setMyPerms] = useState<SuperAdminPermissions>(DEFAULT_PERMS);

  // Delegated actions form
  const [actionTargetId, setActionTargetId] = useState('');
  const [actionAmount, setActionAmount] = useState('100000');
  const [actionNewId, setActionNewId] = useState('');

  const getAuthHeaders = useCallback(async () => {
    let tok = idToken;
    if (!tok && auth.currentUser) {
      try {
        tok = await auth.currentUser.getIdToken();
      } catch {
        tok = '';
      }
    }
    return {
      'Content-Type': 'application/json',
      ...(tok ? { Authorization: `Bearer ${tok}` } : {}),
    };
  }, [idToken]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const headers = await getAuthHeaders();
      if (!isOwner) {
        await fetch('/api/config/cloud-hydrate', { method: 'POST', headers }).catch(() => {});
      }
      const meRes = await fetch('/api/super-admin/me', { headers });
      if (meRes.ok) {
        const me = await meRes.json();
        setMyBalance(String(me.adminBalance || '0'));
        setMyPerms({ ...DEFAULT_PERMS, ...(me.permissions || {}) });
      }
      if (isOwner) {
        const [saRes, audRes] = await Promise.all([
          fetch('/api/owner/super-admins', { headers }),
          fetch('/api/owner/super-admin-audit', { headers }),
        ]);
        if (saRes.ok) {
          const saData = await saRes.json();
          setSuperAdmins(Array.isArray(saData.superAdmins) ? saData.superAdmins : []);
        }
        if (audRes.ok) {
          const audData = await audRes.json();
          setAuditEntries(Array.isArray(audData.entries) ? audData.entries : []);
        }
      }
    } catch {
      setNotice({ type: 'err', text: 'تعذر تحميل بيانات السوبر أدمن.' });
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders, isOwner]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const lookupTargetInFirestore = async (rawId: string): Promise<{ uid: string; displayName?: string } | null> => {
    const trimmed = rawId.trim();
    if (!trimmed) return null;
    const candidates = Array.from(new Set([trimmed.toUpperCase(), trimmed]));
    for (const colName of ['profiles', 'userWallets'] as const) {
      for (const candidate of candidates) {
        try {
          const snap = await getDocs(query(collection(db, colName), where('tafranId', '==', candidate), limit(1)));
          if (!snap.empty) {
            const docData = snap.docs[0].data() as { uid?: string; displayName?: string };
            const uid = String(docData.uid || snap.docs[0].id || '').trim();
            if (uid) {
              return { uid, displayName: docData.displayName ? String(docData.displayName) : undefined };
            }
          }
        } catch {
          // continue checking fallback candidates
        }
      }
    }
    return null;
  };

  const handlePromote = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = promoteId.trim();
    if (!target) return;
    sfx.tap();
    try {
      const headers = await getAuthHeaders();
      let res = await fetch('/api/owner/super-admins/promote', {
        method: 'POST',
        headers,
        body: JSON.stringify({ targetId: target, permissions: promotePerms }),
      });
      if (res.status === 404) {
        const found = await lookupTargetInFirestore(target);
        if (found) {
          res = await fetch('/api/owner/super-admins/promote', {
            method: 'POST',
            headers,
            body: JSON.stringify({
              targetId: target,
              targetUid: found.uid,
              targetDisplayName: found.displayName,
              permissions: promotePerms,
            }),
          });
        }
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشلت الترقية.');
      sfx.coin();
      if (data.superAdminsSnapshot) {
        onSyncSuperAdminsSnapshot?.(data.superAdminsSnapshot);
      }
      setNotice({ type: 'ok', text: `تمت ترقية ${data.superAdmin.displayName} (${data.superAdmin.tafranId}) برصيد 100 تريليون كونز!` });
      setPromoteId('');
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'فشلت الترقية.' });
    }
  };

  const handleUpdateSa = async (targetUid: string, payload: Record<string, unknown>) => {
    sfx.tap();
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/owner/super-admins/update', {
        method: 'POST',
        headers,
        body: JSON.stringify({ targetUid, ...payload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل التحديث.');
      if (data.superAdminsSnapshot) {
        onSyncSuperAdminsSnapshot?.(data.superAdminsSnapshot);
      }
      setNotice({ type: 'ok', text: 'تم تحديث حالة السوبر أدمن بنجاح.' });
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'فشل التحديث.' });
    }
  };

  const handleAction = async (actionType: string) => {
    if (!actionTargetId.trim()) {
      setNotice({ type: 'err', text: 'أدخل آيدي المستخدم أولاً.' });
      return;
    }
    sfx.tap();
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/super-admin/action', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          actionType,
          targetId: actionTargetId.trim(),
          amount: actionAmount.trim(),
          newId: actionNewId.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل تنفيذ الإجراء.');
      sfx.coin();
      if (data.adminBalance) setMyBalance(String(data.adminBalance));
      setNotice({ type: 'ok', text: String(data.message || 'تم التنفيذ بنجاح.') });
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'فشل تنفيذ الإجراء.' });
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#070D19] via-[#0B1528] to-[#05080F] px-3 pb-24 pt-3 text-white" dir="rtl">
      {/* Header */}
      <div className="mb-4 flex items-center justify-between rounded-2xl border border-amber-400/30 bg-[#0D1930]/90 p-3 shadow-lg">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-amber-300"
          >
            <ArrowRight className="h-5 w-5" />
          </button>
          <div>
            <h1 className="flex items-center gap-1.5 text-sm font-black text-amber-200">
              {isOwner ? <Crown className="h-4 w-4 text-amber-400" /> : <ShieldCheck className="h-4 w-4 text-sky-400" />}
              <span>{isOwner ? 'إدارة السوبر أدمن والرقابة' : 'لوحة السوبر أدمن'}</span>
            </h1>
            <p className="text-[11px] text-slate-300">
              {isOwner ? 'تحكم كامل وسجل رقابة محمي للمالك فقط' : 'صلاحيات مفوضة ومحفظة إدارية معزولة'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-500/10 text-amber-300"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Isolated 100T Admin Wallet Banner */}
      <div className="mb-3 rounded-2xl border border-amber-400/40 bg-gradient-to-l from-amber-500/15 via-[#101F3B] to-[#0B1528] p-4 shadow-xl">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold text-amber-300/90">رصيد المحفظة الإدارية المعزولة (100T)</div>
            <div className="mt-1 font-mono text-lg font-black text-amber-200">{fmtCoins(myBalance)} <span className="text-xs text-amber-400">COINS</span></div>
          </div>
          <Coins className="h-8 w-8 text-amber-400/90" />
        </div>
      </div>

      {/* Notice */}
      {notice && (
        <div
          className={`mb-3 rounded-xl border px-3 py-2 text-xs font-bold ${
            notice.type === 'ok'
              ? 'border-emerald-400/40 bg-emerald-950/60 text-emerald-200'
              : 'border-rose-400/40 bg-rose-950/60 text-rose-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Tabs */}
      <div className="mb-4 grid grid-cols-3 gap-1.5 rounded-xl border border-white/10 bg-[#0A1324] p-1">
        {isOwner && (
          <>
            <button
              type="button"
              onClick={() => setTab('manage')}
              className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-bold ${tab === 'manage' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'}`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>السوبر أدمن</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('audit')}
              className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-bold ${tab === 'audit' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'}`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>سجل الرقابة</span>
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => setTab('actions')}
          className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-bold ${!isOwner ? 'col-span-3' : ''} ${tab === 'actions' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'}`}
        >
          <Shield className="h-3.5 w-3.5" />
          <span>إجراءات فورية</span>
        </button>
      </div>

      {/* Owner: Promote & Manage Super Admins */}
      {isOwner && tab === 'manage' && (
        <div className="space-y-4">
          <form onSubmit={handlePromote} className="rounded-2xl border border-amber-400/30 bg-[#0E1930] p-4 space-y-3">
            <h2 className="flex items-center gap-1.5 text-xs font-black text-amber-300">
              <UserPlus className="h-4 w-4" />
              <span>ترقية عضو إلى سوبر أدمن عبر الآيدي</span>
            </h2>
            <input
              type="text"
              value={promoteId}
              onChange={(e) => setPromoteId(e.target.value)}
              placeholder="مثال: TF82951 أو TFR58219"
              className="w-full rounded-xl border border-white/15 bg-[#070D19] px-3 py-2.5 text-xs text-white placeholder-slate-400 focus:border-amber-400 focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              {PERM_LABELS.map((p) => (
                <label key={p.key} className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#070D19]/70 px-2.5 py-2 text-[11px]">
                  <input
                    type="checkbox"
                    checked={promotePerms[p.key]}
                    onChange={(e) => setPromotePerms((prev) => ({ ...prev, [p.key]: e.target.checked }))}
                    className="accent-amber-400"
                  />
                  <span>{p.label}</span>
                </label>
              ))}
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-gradient-to-l from-amber-500 to-yellow-400 py-2.5 text-xs font-black text-slate-950 shadow-lg"
            >
              ترقية وشحن 100 تريليون معزول
            </button>
          </form>

          <div className="space-y-2.5">
            {superAdmins.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-[#0E1930]/60 p-6 text-center text-xs text-slate-400">
                لا يوجد حسابات سوبر أدمن مضافة حالياً.
              </div>
            ) : (
              superAdmins.map((sa) => (
                <div key={sa.uid} className="rounded-2xl border border-amber-400/25 bg-[#0E1930] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-black text-white">{sa.displayName}</div>
                      <div className="font-mono text-[11px] text-amber-300">ID: {sa.tafranId}</div>
                    </div>
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${sa.suspended ? 'bg-rose-500/20 text-rose-300' : 'bg-emerald-500/20 text-emerald-300'}`}>
                      {sa.suspended ? 'مجمّد' : 'نشط'}
                    </span>
                  </div>
                  <div className="rounded-lg bg-[#070D19] px-3 py-1.5 font-mono text-[11px] text-amber-200">
                    المحفظة المعزولة: {fmtCoins(sa.adminBalance)} COINS
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {PERM_LABELS.map((p) => (
                      <button
                        key={p.key}
                        type="button"
                        onClick={() =>
                          void handleUpdateSa(sa.uid, {
                            permissions: { ...sa.permissions, [p.key]: !sa.permissions[p.key] },
                          })
                        }
                        className={`rounded-lg border px-2 py-1 text-[10px] font-bold ${
                          sa.permissions[p.key]
                            ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                            : 'border-white/10 bg-white/5 text-slate-400'
                        }`}
                      >
                        {sa.permissions[p.key] ? '✓ ' : '✗ '}
                        {p.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleUpdateSa(sa.uid, { action: sa.suspended ? 'resume' : 'suspend' })}
                      className="flex-1 rounded-lg border border-amber-400/40 bg-amber-500/15 py-1.5 text-[11px] font-bold text-amber-200"
                    >
                      {sa.suspended ? 'إعادة التفعيل' : 'تجميد مؤقت'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleUpdateSa(sa.uid, { resetBalance: true })}
                      className="flex-1 rounded-lg border border-sky-400/40 bg-sky-500/15 py-1.5 text-[11px] font-bold text-sky-200"
                    >
                      إعادة ضبط 100T
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleUpdateSa(sa.uid, { action: 'revoke' })}
                      className="flex items-center justify-center gap-1 rounded-lg border border-rose-500/40 bg-rose-600/20 px-3 py-1.5 text-[11px] font-bold text-rose-200"
                    >
                      <ShieldOff className="h-3.5 w-3.5" />
                      <span>سحب</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Owner-only Immutable Audit Log */}
      {isOwner && tab === 'audit' && (
        <div className="space-y-2">
          <p className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
            هذا السجل غير قابل للتعديل أو الحذف ومحجوب تماماً عن جميع حسابات السوبر أدمن.
          </p>
          {auditEntries.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#0E1930]/60 p-6 text-center text-xs text-slate-400">
              لا توجد عمليات مسجلة حتى الآن.
            </div>
          ) : (
            auditEntries.map((entry) => (
              <div key={entry.id} className="rounded-xl border border-white/10 bg-[#0E1930] p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-amber-300">{entry.action}</span>
                  <span className="font-mono text-[10px] text-slate-400">
                    {new Date(entry.createdAt).toLocaleString('ar-SA')}
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-white">
                  المنفذ: <span className="text-sky-300">{entry.actorName} ({entry.actorTafranId})</span>
                </div>
                <div className="text-[11px] text-slate-300">الهدف: {entry.target}</div>
                <div className="mt-0.5 text-[11px] text-emerald-300">{entry.details}</div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Actions Tab (Owner or Permitted Super Admin) */}
      {tab === 'actions' && (
        <div className="space-y-3 rounded-2xl border border-amber-400/30 bg-[#0E1930] p-4">
          <label className="block text-[11px] font-bold text-amber-200">آيدي العضو المستهدف (حروف وأرقام)</label>
          <input
            type="text"
            value={actionTargetId}
            onChange={(e) => setActionTargetId(e.target.value)}
            placeholder="مثال: TF82951"
            className="w-full rounded-xl border border-white/15 bg-[#070D19] px-3 py-2.5 text-xs text-white focus:border-amber-400 focus:outline-none"
          />

          {(isOwner || myPerms.addCoins) && (
            <div className="space-y-2 rounded-xl border border-white/10 bg-[#070D19]/70 p-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                <Coins className="h-4 w-4" />
                <span>شحن كونز من المحفظة المعزولة</span>
              </div>
              <input
                type="text"
                value={actionAmount}
                onChange={(e) => setActionAmount(e.target.value)}
                placeholder="المبلغ"
                className="w-full rounded-lg border border-white/15 bg-[#0D1930] px-3 py-2 font-mono text-xs text-white"
              />
              <button
                type="button"
                onClick={() => void handleAction('addCoins')}
                className="w-full rounded-lg bg-amber-500 py-2 text-xs font-black text-slate-950"
              >
                إرسال الكونز الآن
              </button>
            </div>
          )}

          {(isOwner || myPerms.changeIds) && (
            <div className="space-y-2 rounded-xl border border-white/10 bg-[#070D19]/70 p-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-sky-300">
                <KeyRound className="h-4 w-4" />
                <span>تغيير آيدي المستخدم</span>
              </div>
              <input
                type="text"
                value={actionNewId}
                onChange={(e) => setActionNewId(e.target.value.toUpperCase())}
                placeholder="الآيدي الجديد (مثال: TFR90012)"
                className="w-full rounded-lg border border-white/15 bg-[#0D1930] px-3 py-2 font-mono text-xs text-white"
              />
              <button
                type="button"
                onClick={() => void handleAction('changeId')}
                className="w-full rounded-lg bg-sky-500 py-2 text-xs font-black text-slate-950"
              >
                حفظ الآيدي الجديد
              </button>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2 pt-1">
            {(isOwner || myPerms.banUsers) && (
              <button
                type="button"
                onClick={() => void handleAction('banUser')}
                className="flex items-center justify-center gap-1 rounded-xl border border-rose-500/40 bg-rose-600/20 py-2.5 text-[11px] font-bold text-rose-200"
              >
                <Ban className="h-3.5 w-3.5" />
                <span>حظر</span>
              </button>
            )}
            {(isOwner || myPerms.phoneBan) && (
              <button
                type="button"
                onClick={() => void handleAction('phoneBan')}
                className="flex items-center justify-center gap-1 rounded-xl border border-orange-500/40 bg-orange-600/20 py-2.5 text-[11px] font-bold text-orange-200"
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>حظر هاتف</span>
              </button>
            )}
            {(isOwner || myPerms.unbanUsers) && (
              <button
                type="button"
                onClick={() => void handleAction('unbanUser')}
                className="flex items-center justify-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-600/20 py-2.5 text-[11px] font-bold text-emerald-200"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>فك الحظر</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
