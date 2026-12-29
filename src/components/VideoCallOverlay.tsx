import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  RefreshCw,
  Video,
  X,
} from 'lucide-react';
import { sfx } from '../lib/sound';

export interface ActiveVideoCall {
  callId: string;
  direction: 'outgoing' | 'incoming';
  status: 'ringing' | 'connecting' | 'connected' | 'ended';
  peerUid: string;
  peerTafranId: string;
  peerName: string;
  peerAvatar?: string;
}

interface VideoCallOverlayProps {
  call: ActiveVideoCall | null;
  incomingSignal: Record<string, unknown> | null;
  sendSignal: (payload: Record<string, unknown>) => void;
  onClose: () => void;
  onStatusChange: (status: ActiveVideoCall['status']) => void;
}

const ICE_SERVERS: RTCIceServer[] = [
  {
    urls: [
      'stun:stun.l.google.com:19302',
      'stun:stun1.l.google.com:19302',
      'stun:stun2.l.google.com:19302',
      'stun:stun.cloudflare.com:3478',
    ],
  },
];

export const VideoCallOverlay: React.FC<VideoCallOverlayProps> = ({
  call,
  incomingSignal,
  sendSignal,
  onClose,
  onStatusChange,
}) => {
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);

  const [camEnabled, setCamEnabled] = useState(true);
  const [micEnabled, setMicEnabled] = useState(true);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const cleanupMedia = useCallback(() => {
    if (pcRef.current) {
      try {
        pcRef.current.onicecandidate = null;
        pcRef.current.ontrack = null;
        pcRef.current.onconnectionstatechange = null;
        pcRef.current.close();
      } catch {
        // ignore
      }
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    pendingIceRef.current = [];
  }, []);

  const ensureLocalStream = useCallback(async (facing: 'user' | 'environment' = 'user') => {
    if (localStreamRef.current && localStreamRef.current.getTracks().some((t) => t.readyState === 'live')) {
      return localStreamRef.current;
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: facing, width: { ideal: 640 }, height: { ideal: 480 } },
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    localStreamRef.current = stream;
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
      void localVideoRef.current.play().catch(() => {});
    }
    return stream;
  }, []);

  const createPeerConnection = useCallback(
    (activeCall: ActiveVideoCall, stream: MediaStream) => {
      if (pcRef.current) return pcRef.current;
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      pcRef.current = pc;

      for (const track of stream.getTracks()) {
        pc.addTrack(track, stream);
      }

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          sendSignal({
            type: 'video:ice',
            callId: activeCall.callId,
            targetUid: activeCall.peerUid,
            candidate: ev.candidate.toJSON(),
          });
        }
      };

      pc.ontrack = (ev) => {
        const remoteStream = ev.streams?.[0] || new MediaStream([ev.track]);
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = remoteStream;
          void remoteVideoRef.current.play().catch(() => {});
        }
        onStatusChange('connected');
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          onStatusChange('connected');
        } else if (pc.connectionState === 'failed') {
          setErrorMsg('تعذر تثبيت الاتصال المرئي عبر الشبكة الحالية.');
        }
      };

      return pc;
    },
    [onStatusChange, sendSignal],
  );

  // Flush queued ICE candidates once remote description is set
  const flushIce = useCallback(async (pc: RTCPeerConnection) => {
    while (pendingIceRef.current.length > 0 && pc.remoteDescription) {
      const c = pendingIceRef.current.shift()!;
      try {
        await pc.addIceCandidate(new RTCIceCandidate(c));
      } catch {
        // ignore stale ICE
      }
    }
  }, []);

  // Call timer when connected
  useEffect(() => {
    if (!call || call.status !== 'connected') {
      setElapsedSec(0);
      return;
    }
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [call]);

  // Clean up on unmount or when call closes
  useEffect(() => {
    if (!call) {
      cleanupMedia();
      setErrorMsg(null);
      setCamEnabled(true);
      setMicEnabled(true);
    }
    return () => {
      if (!call) cleanupMedia();
    };
  }, [call, cleanupMedia]);

  // Preview own camera while ringing outgoing
  useEffect(() => {
    if (call && call.direction === 'outgoing' && call.status === 'ringing') {
      void ensureLocalStream(facingMode).catch(() => {
        setErrorMsg('يرجى السماح بالوصول إلى الكاميرا والميكروفون لإجراء مكالمة الفيديو.');
      });
    }
  }, [call, ensureLocalStream, facingMode]);

  // Handle incoming WebRTC video signaling messages
  useEffect(() => {
    if (!call || !incomingSignal) return;
    const sigType = String(incomingSignal.type || '');
    const sigCallId = String(incomingSignal.callId || '');
    if (sigCallId && call.callId && sigCallId !== call.callId) return;

    const run = async () => {
      if (sigType === 'video:accept' && call.direction === 'outgoing') {
        try {
          onStatusChange('connecting');
          const stream = await ensureLocalStream(facingMode);
          const pc = createPeerConnection(call, stream);
          const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
          await pc.setLocalDescription(offer);
          sendSignal({
            type: 'video:offer',
            callId: call.callId,
            targetUid: call.peerUid,
            sdp: pc.localDescription,
          });
        } catch {
          setErrorMsg('تعذر تشغيل الكاميرا لبدء مكالمة الفيديو.');
        }
        return;
      }

      if (sigType === 'video:offer' && incomingSignal.sdp) {
        try {
          onStatusChange('connecting');
          const stream = await ensureLocalStream(facingMode);
          const pc = createPeerConnection(call, stream);
          await pc.setRemoteDescription(new RTCSessionDescription(incomingSignal.sdp as RTCSessionDescriptionInit));
          await flushIce(pc);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          sendSignal({
            type: 'video:answer',
            callId: call.callId,
            targetUid: call.peerUid,
            sdp: pc.localDescription,
          });
        } catch {
          setErrorMsg('تعذر الرد على الاتصال المرئي.');
        }
        return;
      }

      if (sigType === 'video:answer' && incomingSignal.sdp && pcRef.current) {
        try {
          await pcRef.current.setRemoteDescription(new RTCSessionDescription(incomingSignal.sdp as RTCSessionDescriptionInit));
          await flushIce(pcRef.current);
        } catch {
          // ignore
        }
        return;
      }

      if (sigType === 'video:ice' && incomingSignal.candidate) {
        const cand = incomingSignal.candidate as RTCIceCandidateInit;
        if (pcRef.current && pcRef.current.remoteDescription) {
          try {
            await pcRef.current.addIceCandidate(new RTCIceCandidate(cand));
          } catch {
            // ignore
          }
        } else {
          pendingIceRef.current.push(cand);
        }
        return;
      }

      if (sigType === 'video:reject' || sigType === 'video:hangup') {
        cleanupMedia();
        onClose();
      }
    };

    void run();
  }, [call, cleanupMedia, createPeerConnection, ensureLocalStream, facingMode, flushIce, incomingSignal, onClose, onStatusChange, sendSignal]);

  const handleAccept = async () => {
    if (!call) return;
    sfx.coin();
    setErrorMsg(null);
    try {
      const stream = await ensureLocalStream(facingMode);
      createPeerConnection(call, stream);
      onStatusChange('connecting');
      sendSignal({
        type: 'video:accept',
        callId: call.callId,
        targetUid: call.peerUid,
      });
    } catch {
      setErrorMsg('يرجى السماح بصلاحية الكاميرا والميكروفون للرد على المكالمة.');
    }
  };

  const handleRejectOrHangup = () => {
    if (!call) return;
    sfx.micOff();
    sendSignal({
      type: call.direction === 'incoming' && call.status === 'ringing' ? 'video:reject' : 'video:hangup',
      callId: call.callId,
      targetUid: call.peerUid,
    });
    cleanupMedia();
    onClose();
  };

  const handleToggleCam = () => {
    const next = !camEnabled;
    setCamEnabled(next);
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
  };

  const handleToggleMic = () => {
    const next = !micEnabled;
    setMicEnabled(next);
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
  };

  const handleFlipCamera = async () => {
    const nextFacing: 'user' | 'environment' = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextFacing);
    try {
      const newVideoStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: nextFacing, width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      const newTrack = newVideoStream.getVideoTracks()[0];
      if (!newTrack) return;
      newTrack.enabled = camEnabled;

      if (localStreamRef.current) {
        const oldVideoTrack = localStreamRef.current.getVideoTracks()[0];
        if (oldVideoTrack) {
          localStreamRef.current.removeTrack(oldVideoTrack);
          oldVideoTrack.stop();
        }
        localStreamRef.current.addTrack(newTrack);
      } else {
        localStreamRef.current = newVideoStream;
      }

      if (localVideoRef.current && localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }

      const sender = pcRef.current?.getSenders().find((s) => s.track?.kind === 'video');
      if (sender) {
        await sender.replaceTrack(newTrack);
      }
    } catch {
      // ignore if single-camera device
    }
  };

  if (!call) return null;

  const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const ss = String(elapsedSec % 60).padStart(2, '0');

  // Compact incoming ringing banner at top
  if (call.direction === 'incoming' && call.status === 'ringing') {
    return (
      <div className="fixed inset-x-3 top-4 z-[140] mx-auto max-w-md rounded-2xl border border-amber-400/50 bg-[#0A1324]/95 p-4 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-amber-400 bg-slate-800">
              {call.peerAvatar ? (
                <img src={call.peerAvatar} alt={call.peerName} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-amber-300">
                  <Video className="h-6 w-6" />
                </div>
              )}
              <span className="absolute inset-0 animate-ping rounded-full border border-amber-400/60" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
                <Video className="h-3.5 w-3.5" />
                <span>مكالمة فيديو واردة</span>
              </div>
              <div className="truncate text-sm font-black text-white">{call.peerName}</div>
              <div className="font-mono text-[11px] text-amber-200/80">ID: {call.peerTafranId}</div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleRejectOrHangup}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-600 text-white shadow-lg transition hover:bg-rose-500 active:scale-95"
              title="رفض المكالمة"
            >
              <PhoneOff className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => void handleAccept()}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg transition hover:bg-emerald-400 active:scale-95"
              title="قبول المكالمة"
            >
              <Phone className="h-5 w-5" />
            </button>
          </div>
        </div>
        {errorMsg && <p className="mt-2 rounded-lg bg-rose-950/70 px-2.5 py-1.5 text-xs text-rose-200">{errorMsg}</p>}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[150] flex flex-col bg-[#060B14] text-white">
      {/* Remote full-screen video */}
      <div className="relative flex-1 overflow-hidden bg-gradient-to-b from-[#0C1628] to-[#050911]">
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          className={`h-full w-full object-cover ${call.status === 'connected' ? 'opacity-100' : 'opacity-0'}`}
        />

        {call.status !== 'connected' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
            <div className="relative h-24 w-24 overflow-hidden rounded-full border-2 border-amber-400/80 shadow-xl">
              {call.peerAvatar ? (
                <img src={call.peerAvatar} alt={call.peerName} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-[#12203A] text-amber-300">
                  <Video className="h-10 w-10" />
                </div>
              )}
              <span className="absolute inset-0 animate-pulse rounded-full border-2 border-amber-400/40" />
            </div>
            <h3 className="text-lg font-black text-white">{call.peerName}</h3>
            <p className="font-mono text-xs text-amber-300">ID: {call.peerTafranId}</p>
            <p className="text-xs text-slate-300">
              {call.status === 'ringing' ? 'جارٍ الاتصال بالطرف الآخر...' : 'جارٍ ربط الفيديو والصوت...'}
            </p>
          </div>
        )}

        {/* Top header bar */}
        <div className="absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/75 to-transparent p-4">
          <div className="flex items-center gap-2 rounded-full border border-amber-400/30 bg-[#0A1324]/80 px-3 py-1.5 backdrop-blur-md">
            <span className={`h-2 w-2 rounded-full ${call.status === 'connected' ? 'bg-emerald-400' : 'animate-pulse bg-amber-400'}`} />
            <span className="text-xs font-bold">{call.peerName}</span>
            {call.status === 'connected' && (
              <span className="font-mono text-xs text-amber-300">{mm}:{ss}</span>
            )}
          </div>
          <button
            type="button"
            onClick={handleRejectOrHangup}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white/90 hover:bg-black/75"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Local Picture-in-Picture video */}
        <div className="absolute bottom-4 left-4 h-40 w-28 overflow-hidden rounded-2xl border-2 border-amber-400/60 bg-slate-900 shadow-2xl">
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className={`h-full w-full object-cover ${facingMode === 'user' ? 'scale-x-[-1]' : ''} ${camEnabled ? 'opacity-100' : 'opacity-20'}`}
          />
          {!camEnabled && (
            <div className="absolute inset-0 flex items-center justify-center text-xs font-bold text-amber-200">
              الكاميرا مغلقة
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="absolute inset-x-4 bottom-44 rounded-xl border border-rose-500/40 bg-rose-950/90 p-3 text-center text-xs text-rose-100 backdrop-blur-md">
            {errorMsg}
          </div>
        )}
      </div>

      {/* Bottom controls */}
      <div className="flex items-center justify-center gap-4 border-t border-amber-500/20 bg-[#070D19] px-4 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={handleToggleMic}
          className={`flex h-13 w-13 items-center justify-center rounded-full border transition active:scale-95 ${
            micEnabled
              ? 'border-white/15 bg-[#12203A] text-white'
              : 'border-rose-400/60 bg-rose-600 text-white'
          }`}
          title={micEnabled ? 'كتم المايك' : 'تشغيل المايك'}
        >
          {micEnabled ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
        </button>

        <button
          type="button"
          onClick={handleToggleCam}
          className={`flex h-13 w-13 items-center justify-center rounded-full border transition active:scale-95 ${
            camEnabled
              ? 'border-white/15 bg-[#12203A] text-white'
              : 'border-rose-400/60 bg-rose-600 text-white'
          }`}
          title={camEnabled ? 'إيقاف الكاميرا' : 'تشغيل الكاميرا'}
        >
          {camEnabled ? <Camera className="h-5 w-5" /> : <CameraOff className="h-5 w-5" />}
        </button>

        <button
          type="button"
          onClick={() => void handleFlipCamera()}
          className="flex h-13 w-13 items-center justify-center rounded-full border border-amber-400/40 bg-[#12203A] text-amber-300 transition active:scale-95"
          title="تبديل الكاميرا"
        >
          <RefreshCw className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={handleRejectOrHangup}
          className="flex h-14 w-16 items-center justify-center rounded-full bg-rose-600 text-white shadow-lg shadow-rose-900/50 transition hover:bg-rose-500 active:scale-95"
          title="إنهاء المكالمة"
        >
          <PhoneOff className="h-6 w-6" />
        </button>
      </div>
    </div>
  );
};
