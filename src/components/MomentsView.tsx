import React, { useMemo, useState } from 'react';
import {
  Heart,
  ImagePlus,
  MessageCircle,
  Send,
  Share2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { BRAND_ASSETS } from '../data/catalog';
import { compressRoomImage } from '../lib/imageUtils';
import { sfx } from '../lib/sound';
import { MediaAvatar } from './MediaAvatar';
import type { Language, MomentPost, NavTab, SubView, UserProfile, WalletSummary } from '../types';

interface MomentsViewProps {
  lang: Language;
  profile: UserProfile | null;
  wallet?: WalletSummary | null;
  moments: MomentPost[];
  roomsCount?: number;
  homeBannerUrl?: string;
  onOpenSubView?: (view: SubView) => void;
  onNavigateTab?: (tab: NavTab) => void;
  onSendWhisper?: (text: string) => Promise<{ ok?: boolean; roomsReached?: number; error?: string }>;
  onCreateMoment: (payload: { text: string; imageUrl?: string; mood?: string }) => Promise<{ ok?: boolean; error?: string }>;
  onToggleLike: (momentId: string) => Promise<{ error?: string }>;
  onAddComment: (momentId: string, text: string) => Promise<{ error?: string }>;
  onDeleteMoment: (momentId: string) => Promise<{ error?: string }>;
  onSignIn: () => void;
}

const MOODS = ['سعيد', 'فوز أسطوري', 'موسيقى وعود', 'تحية طفران', 'ذكرى جميلة'];

function formatRelativeTime(iso: string, isAr: boolean): string {
  const diffSec = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return isAr ? 'الآن' : 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return isAr ? `قبل ${diffMin} د` : `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return isAr ? `قبل ${diffHr} س` : `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return isAr ? `قبل ${diffDay} ي` : `${diffDay}d ago`;
}

export const MomentsView: React.FC<MomentsViewProps> = ({
  lang,
  profile,
  moments,
  onCreateMoment,
  onToggleLike,
  onAddComment,
  onDeleteMoment,
  onSignIn,
}) => {
  const isAr = lang === 'ar';
  const [filter, setFilter] = useState<'all' | 'mine'>('all');
  const [text, setText] = useState('');
  const [mood, setMood] = useState<string>('');
  const [imageUrl, setImageUrl] = useState('');
  const [posting, setPosting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  // Public posts strictly (Whispers live exclusively in Messages)
  const visibleMoments = useMemo(() => {
    let list = moments.filter((m) => !m.isWhisper && m.mood !== 'همسة 300K');
    if (filter === 'mine' && profile) {
      list = list.filter((m) => m.authorUid === profile.uid);
    }
    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return list;
  }, [filter, moments, profile]);

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const dataUrl = await compressRoomImage(file);
      setImageUrl(dataUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : isAr ? 'تعذر قراءة الصورة.' : 'Image error.');
    } finally {
      e.target.value = '';
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return onSignIn();
    setSuccessMsg(null);
    setErrorMsg(null);

    if (!text.trim() && !imageUrl) {
      setErrorMsg(isAr ? 'اكتب نصاً أو أرفق صورة لنشر اللحظة.' : 'Write text or attach a photo.');
      return;
    }
    setPosting(true);
    const res = await onCreateMoment({
      text: text.trim(),
      imageUrl: imageUrl || undefined,
      mood: mood || undefined,
    });
    setPosting(false);
    if (res.error) {
      setErrorMsg(res.error);
    } else {
      sfx.tap();
      setText('');
      setMood('');
      setImageUrl('');
      setSuccessMsg(isAr ? 'تم نشر اللحظة بنجاح!' : 'Moment posted!');
    }
  };

  const handleLike = async (id: string) => {
    if (!profile) return onSignIn();
    sfx.tap();
    await onToggleLike(id);
  };

  const handleCommentSubmit = async (e: React.FormEvent, id: string) => {
    e.preventDefault();
    if (!profile) return onSignIn();
    const draft = (commentDrafts[id] || '').trim();
    if (!draft) return;
    const res = await onAddComment(id, draft);
    if (!res.error) {
      setCommentDrafts((prev) => ({ ...prev, [id]: '' }));
      setOpenComments((prev) => ({ ...prev, [id]: true }));
    }
  };

  return (
    <div className="space-y-4 pb-8 max-w-2xl mx-auto" dir={isAr ? 'rtl' : 'ltr'}>
      {/* Moments Header — Public Posts Only */}
      <div className="relative overflow-hidden rounded-[26px] border-2 border-[#E8C56E]/80 bg-gradient-to-l from-[#4A0B1C] via-[#6E142C] to-[#8E1833] p-4 sm:p-5 shadow-[0_12px_28px_rgba(110,20,44,0.22)]">
        <div className="pointer-events-none absolute -top-10 -start-10 h-28 w-28 rounded-full bg-[#FFE28A]/25 blur-2xl" />
        <div className="relative flex items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <span className="inline-flex items-center gap-1 rounded-full border border-[#FFE28A]/70 bg-black/25 px-2.5 py-0.5 text-[10px] font-black text-[#FFE28A]">
              <Sparkles className="h-3 w-3" />
              {isAr ? 'منشورات الأعضاء' : 'Community Feed'}
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-gold-gradient leading-none">
              {isAr ? 'لحظة' : 'Moments'}
            </h1>
            <p className="text-[11px] font-bold text-[#FFF3DB]/95">
              {isAr
                ? 'شارك صورك ومنشوراتك وتفاعل مع مجتمع طفران شات.'
                : 'Share photos & thoughts with the Tafran Chat community.'}
            </p>
          </div>
          <div className="h-14 w-14 rounded-2xl border-2 border-[#FFE28A]/80 bg-gradient-to-br from-[#FFE89A] via-[#E5B83C] to-[#9E6B12] flex items-center justify-center shadow-lg shrink-0 text-2xl">
            📸
          </div>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex items-center gap-2 justify-center">
        {[
          { id: 'all' as const, ar: 'كل المنشورات', en: 'All Posts' },
          { id: 'mine' as const, ar: 'منشوراتي', en: 'My Posts' },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => {
              sfx.tap();
              setFilter(f.id);
            }}
            className={`min-h-[36px] rounded-full px-5 text-xs font-black transition ${
              filter === f.id
                ? 'royal-crimson-btn'
                : 'bg-white text-[#6E142C] border border-[#D4AF37]/50 hover:bg-[#FFF6E5]'
            }`}
          >
            {isAr ? f.ar : f.en}
          </button>
        ))}
      </div>

      {/* Public Post Composer */}
      <form
        onSubmit={handlePublish}
        className="rounded-3xl border border-[#EAC6D6] bg-white p-4 sm:p-5 space-y-3.5 shadow-[0_6px_22px_rgba(110,20,44,0.08)]"
      >
        <div className="flex items-start gap-3">
          <MediaAvatar
            src={profile?.avatarUrl || BRAND_ASSETS.logo}
            alt={profile?.displayName || 'User'}
            frameId={profile?.frameId}
            vipLevel={profile?.vipLevel}
            vipExpiresAt={profile?.vipExpiresAt}
            className="h-10 w-10 rounded-full object-cover ring-2 ring-[#E2B7CB] shrink-0"
          />
          <textarea
            rows={2}
            maxLength={600}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              !profile
                ? isAr
                  ? 'سجّل دخولك لنشر لحظة جديدة...'
                  : 'Sign in to post a moment...'
                : isAr
                  ? 'شارك لحظتك الآن... اكتب نصاً أو أرفق صورة'
                  : 'Share a moment... write text or attach a photo'
            }
            className="flex-1 rounded-2xl border border-[#E5D1DA] bg-[#FCF7F9] p-3 text-sm text-[#1E1115] placeholder:text-[#987886] focus:border-[#6E142C] focus:bg-white focus:outline-none resize-none"
          />
        </div>

        {imageUrl && (
          <div className="relative rounded-2xl overflow-hidden border border-[#EAC6D6] max-h-72">
            <img src={imageUrl} alt="preview" className="w-full max-h-72 object-cover" />
            <button
              type="button"
              onClick={() => setImageUrl('')}
              className="absolute top-2 end-2 h-8 w-8 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-black"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          {MOODS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMood((curr) => (curr === m ? '' : m))}
              className={`min-h-[30px] rounded-lg border px-2.5 text-[11px] font-bold transition ${
                mood === m
                  ? 'border-[#6E142C] bg-[#6E142C] text-white'
                  : 'border-[#EAC6D6] bg-[#FCF7F9] text-[#6E142C]'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        {errorMsg && <p className="text-xs font-bold text-rose-600">{errorMsg}</p>}
        {successMsg && <p className="text-xs font-bold text-emerald-700">{successMsg}</p>}

        <div className="flex items-center justify-between pt-2 border-t border-[#F2E3EA] gap-3">
          <label className="min-h-[40px] inline-flex items-center gap-2 rounded-xl border border-[#EAC6D6] bg-[#FCF1F6] px-3.5 text-xs font-bold text-[#6E142C] hover:bg-[#F7E2EC] cursor-pointer">
            <ImagePlus className="h-4 w-4" />
            {isAr ? 'إضافة صورة' : 'Add Photo'}
            <input type="file" accept="image/*" onChange={handleImagePick} className="hidden" />
          </label>

          <button
            type="submit"
            disabled={posting}
            className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#4A0B1C] to-[#8E1833] px-5 text-xs font-black text-[#FFE28A] hover:brightness-110 transition disabled:opacity-60 shadow-md"
          >
            <Send className="h-3.5 w-3.5" />
            {posting ? (isAr ? 'جاري النشر...' : 'Posting...') : isAr ? 'نشر المنشور' : 'Publish'}
          </button>
        </div>
      </form>

      {/* Chronological Posts Feed */}
      {visibleMoments.length === 0 ? (
        <div className="rounded-3xl border border-[#EADFE2] bg-white p-10 text-center space-y-2 shadow-sm">
          <p className="text-3xl">✨</p>
          <p className="text-sm font-black text-[#6E142C]">
            {isAr ? 'لا توجد منشورات بعد' : 'No posts yet'}
          </p>
          <p className="text-xs text-[#6E565E]">
            {isAr ? 'كن أول من يشارك لحظة جميلة في مجتمع طفران شات.' : 'Be the first to share a moment.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleMoments.map((m) => {
            const liked = Boolean(profile && m.likes?.includes(profile.uid));
            const isOwn = Boolean(profile && m.authorUid === profile.uid);
            const showComments = Boolean(openComments[m.id]);
            return (
              <article
                key={m.id}
                className="rounded-3xl border border-[#EADFE2] bg-white p-4 space-y-3 shadow-[0_2px_14px_rgba(82,13,32,0.05)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <MediaAvatar
                      src={m.authorAvatar || BRAND_ASSETS.logo}
                      alt={m.authorName}
                      className="h-10 w-10 rounded-full object-cover ring-2 ring-[#E5D1DA] shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-black text-[#1E1115] truncate">{m.authorName}</p>
                      <p className="text-[10px] text-[#7D616B]">
                        {formatRelativeTime(m.createdAt, isAr)}
                        {m.mood ? ` · ${m.mood}` : ''}
                      </p>
                    </div>
                  </div>
                  {(isOwn || profile?.isAdmin || profile?.isOwner) && (
                    <button
                      type="button"
                      onClick={() => void onDeleteMoment(m.id)}
                      className="h-8 w-8 rounded-full bg-[#FCF1F6] text-[#9D2459] hover:bg-rose-100 flex items-center justify-center"
                      aria-label="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                {m.text && <p className="text-sm text-[#1E1115] leading-relaxed whitespace-pre-wrap">{m.text}</p>}
                {m.imageUrl && (
                  <img
                    src={m.imageUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-full max-h-80 rounded-2xl object-cover border border-[#EADFE2]"
                  />
                )}
                <div className="flex items-center gap-4 pt-2 border-t border-[#F4EAEE]">
                  <button
                    type="button"
                    onClick={() => void handleLike(m.id)}
                    className={`inline-flex items-center gap-1.5 text-xs font-bold transition ${
                      liked ? 'text-[#9D2459]' : 'text-[#6E565E] hover:text-[#9D2459]'
                    }`}
                  >
                    <Heart className={`h-4 w-4 ${liked ? 'fill-[#9D2459]' : ''}`} />
                    <span className="tabular-nums">{m.likes?.length || 0}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpenComments((prev) => ({ ...prev, [m.id]: !prev[m.id] }))}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6E565E] hover:text-[#6E142C]"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span className="tabular-nums">{m.comments?.length || 0}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sfx.tap();
                      const shareText = `${m.authorName}: ${m.text || ''}`.trim();
                      if (navigator.share) {
                        void navigator.share({ title: 'طفران شات', text: shareText }).catch(() => {});
                      } else if (navigator.clipboard) {
                        void navigator.clipboard.writeText(shareText).catch(() => {});
                      }
                      setSuccessMsg(isAr ? 'تم نسخ المنشور للمشاركة!' : 'Copied for sharing!');
                    }}
                    className="ms-auto inline-flex items-center gap-1 text-xs font-bold text-[#6E565E] hover:text-[#6E142C]"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    <span>{isAr ? 'مشاركة' : 'Share'}</span>
                  </button>
                </div>
                {showComments && (
                  <div className="space-y-2 pt-2 border-t border-[#F4EAEE]">
                    {(m.comments || []).map((c) => (
                      <div key={c.id} className="rounded-xl bg-[#FBF6F8] px-3 py-2 text-xs">
                        <span className="font-black text-[#6E142C]">{c.authorName}: </span>
                        <span className="text-[#1E1115]">{c.text}</span>
                      </div>
                    ))}
                    <form onSubmit={(e) => void handleCommentSubmit(e, m.id)} className="flex gap-2">
                      <input
                        value={commentDrafts[m.id] || ''}
                        onChange={(e) => setCommentDrafts((prev) => ({ ...prev, [m.id]: e.target.value }))}
                        placeholder={isAr ? 'أضف تعليقاً...' : 'Add comment...'}
                        className="flex-1 min-h-[36px] rounded-xl border border-[#DECED3] bg-[#FBF8F9] px-3 text-xs text-[#1E1115]"
                      />
                      <button
                        type="submit"
                        className="min-h-[36px] rounded-xl bg-[#6E142C] px-3.5 text-xs font-bold text-white"
                      >
                        {isAr ? 'إرسال' : 'Post'}
                      </button>
                    </form>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
