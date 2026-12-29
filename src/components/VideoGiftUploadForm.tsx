import React, { useRef, useState } from 'react';
import { Film, Upload, X, CheckCircle2 } from 'lucide-react';

interface VideoGiftUploadFormProps {
  isAr: boolean;
  authedFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onCreated: () => void;
  onCancel?: () => void;
}

export const VideoGiftUploadForm: React.FC<VideoGiftUploadFormProps> = ({
  isAr,
  authedFetch,
  onCreated,
  onCancel,
}) => {
  const [nameAr, setNameAr] = useState('');
  const [price, setPrice] = useState('50000');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [durationSec, setDurationSec] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const clearFile = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
    setDurationSec(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    setError(null);

    if (!['video/mp4', 'video/webm'].includes(picked.type) && !/\.(mp4|webm)$/i.test(picked.name)) {
      setError(isAr ? 'الصيغة المدعومة: MP4 أو WebM فقط.' : 'Only MP4 or WebM allowed.');
      clearFile();
      return;
    }

    if (picked.size > 8 * 1024 * 1024) {
      setError(isAr ? 'حجم الفيديو يجب ألا يتجاوز 8 ميجابايت.' : 'Video must be ≤ 8 MB.');
      clearFile();
      return;
    }

    const tempUrl = URL.createObjectURL(picked);
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.muted = true;
    probe.src = tempUrl;
    probe.onloadedmetadata = () => {
      const dur = probe.duration;
      if (!Number.isFinite(dur) || dur <= 0) {
        URL.revokeObjectURL(tempUrl);
        setError(isAr ? 'تعذر قراءة مدة الفيديو.' : 'Could not read video duration.');
        clearFile();
        return;
      }
      if (dur > 10.05) {
        URL.revokeObjectURL(tempUrl);
        setError(
          isAr
            ? `مدة الفيديو ${dur.toFixed(1)} ثانية — الحد الأقصى المسموح هو 10 ثوانٍ فقط!`
            : `Video is ${dur.toFixed(1)}s — maximum allowed is 10 seconds!`,
        );
        clearFile();
        return;
      }
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setFile(picked);
      setPreviewUrl(tempUrl);
      setDurationSec(Number(dur.toFixed(1)));
    };
    probe.onerror = () => {
      URL.revokeObjectURL(tempUrl);
      setError(isAr ? 'ملف الفيديو غير صالح أو تالف.' : 'Invalid video file.');
      clearFile();
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!nameAr.trim()) {
      setError(isAr ? 'أدخل اسم هدية الفيديو.' : 'Enter video gift name.');
      return;
    }
    if (!file || durationSec === null) {
      setError(isAr ? 'اختر مقطع فيديو لا يتجاوز 10 ثوانٍ أولاً.' : 'Select a video ≤ 10 seconds first.');
      return;
    }
    if (durationSec > 10.05) {
      setError(isAr ? 'مدة الفيديو تتجاوز 10 ثوانٍ.' : 'Video exceeds 10s limit.');
      return;
    }

    setUploading(true);
    try {
      const uploadRes = await authedFetch('/api/video-gifts/upload', {
        method: 'POST',
        headers: {
          'Content-Type': file.type || 'video/mp4',
          'X-File-Name': encodeURIComponent(file.name),
          'X-Video-Duration': String(durationSec),
        },
        body: file,
      });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok || !uploadData.url) {
        setError(uploadData.error || (isAr ? 'تعذر رفع الفيديو.' : 'Upload failed.'));
        return;
      }

      const createRes = await authedFetch('/api/video-gifts', {
        method: 'POST',
        body: JSON.stringify({
          nameAr: nameAr.trim(),
          price: price.replace(/[^0-9]/g, '') || '50000',
          videoUrl: uploadData.url,
          durationSec,
        }),
      });
      const createData = await createRes.json();
      if (!createRes.ok) {
        setError(createData.error || (isAr ? 'تعذر حفظ هدية الفيديو.' : 'Failed to save video gift.'));
        return;
      }

      clearFile();
      setNameAr('');
      onCreated();
    } catch {
      setError(isAr ? 'حدث خطأ أثناء رفع الفيديو.' : 'Network error during upload.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-[#D4AF37]/35 bg-[#191420] p-3 space-y-2.5 text-right"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-black text-[#FDE68A]">
          <Film className="h-4 w-4 text-[#D4AF37]" />
          <span>{isAr ? 'إضافة هدية فيديو (حد أقصى 10 ثوانٍ)' : 'Add Video Gift (Max 10s)'}</span>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="h-6 w-6 rounded-full bg-white/10 text-slate-300 flex items-center justify-center hover:bg-white/20"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <input
          value={nameAr}
          onChange={(e) => setNameAr(e.target.value)}
          maxLength={40}
          placeholder={isAr ? 'اسم الهدية' : 'Gift name'}
          className="min-h-[38px] rounded-xl border border-white/15 bg-[#0D0A12] px-2.5 text-xs text-white placeholder:text-slate-400 focus:border-[#D4AF37] focus:outline-none"
        />
        <input
          value={price}
          onChange={(e) => setPrice(e.target.value.replace(/[^0-9]/g, ''))}
          inputMode="numeric"
          placeholder={isAr ? 'السعر (كونز)' : 'Price (coins)'}
          className="min-h-[38px] rounded-xl border border-white/15 bg-[#0D0A12] px-2.5 text-xs font-mono text-[#FDE68A] placeholder:text-slate-400 focus:border-[#D4AF37] focus:outline-none"
        />
      </div>

      <div className="flex items-center gap-2">
        <label className="flex-1 min-h-[40px] rounded-xl border border-dashed border-[#D4AF37]/50 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/15 px-3 flex items-center justify-center gap-1.5 text-[11px] font-bold text-[#FDE68A] cursor-pointer transition">
          <Upload className="h-3.5 w-3.5" />
          <span>
            {file
              ? `${file.name.slice(0, 18)}`
              : (isAr ? 'اختر فيديو MP4/WebM (≤10 ثوانٍ)' : 'Pick MP4/WebM (≤10s)')}
          </span>
          <input
            ref={inputRef}
            type="file"
            accept="video/mp4,video/webm,.mp4,.webm"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
        {file && (
          <button
            type="button"
            onClick={clearFile}
            className="h-10 w-10 rounded-xl border border-rose-500/40 bg-rose-500/15 text-rose-300 flex items-center justify-center shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {previewUrl && durationSec !== null && (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-2">
          <video
            src={previewUrl}
            muted
            loop
            autoPlay
            playsInline
            className="h-14 w-20 rounded-lg object-cover bg-black shrink-0"
          />
          <div className="min-w-0 flex-1 text-[11px]">
            <p className="font-bold text-emerald-300 flex items-center gap-1">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              {isAr ? `جاهز للرفع (${durationSec} ثانية)` : `Ready (${durationSec}s)`}
            </p>
            <p className="text-[10px] text-slate-300 mt-0.5">
              {isAr ? 'ضمن الحد المسموح (10 ثوانٍ كحد أقصى)' : 'Within 10s limit'}
            </p>
          </div>
        </div>
      )}

      {error && (
        <p className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-[11px] font-bold text-rose-200">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={uploading || !file}
        className="w-full min-h-[40px] rounded-xl bg-gradient-to-l from-[#9A6B16] via-[#C89222] to-[#E8C56E] text-xs font-black text-[#120D05] hover:brightness-110 transition disabled:opacity-45"
      >
        {uploading
          ? (isAr ? 'جاري رفع هدية الفيديو...' : 'Uploading...')
          : (isAr ? 'حفظ وإضافة هدية الفيديو' : 'Save Video Gift')}
      </button>
    </form>
  );
};
