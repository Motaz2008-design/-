import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AdminNotificationItem,
  CarromRoomMatch,
  EntranceEventPayload,
  GatherUsersEvent,
  GiftEventPayload,
  GlobalBroadcastEvent,
  GreedyCatLiveState,
  GreedyCatRoundResult,
  LiveRoom,
  LoanRequestRecord,
  LuckyBagItem,
  MomentPost,
  UserProfile,
  VipTierConfig,
  VoiceEffectMode,
  WalletSummary,
} from '../types';
import { playEmojiReactionSound, sfx } from '../lib/sound';

export interface RoomSummary {
  id: string;
  ownerId: string;
  ownerName: string;
  title: string;
  description: string;
  category: 'popular' | 'new' | 'featured' | 'golden' | 'agency' | 'games';
  theme: 'royal' | 'palace' | 'desert' | 'obsidian' | 'emerald' | 'crimson' | 'sapphire' | 'gold' | 'midnight';
  customImageUrl?: string;
  seatCount: number;
  isPrivate: boolean;
  isLocked: boolean;
  isGolden: boolean;
  kingName?: string;
  nowPlaying?: string;
  memberCount: number;
  occupiedSeats: number;
  createdAt: string;
}

export type VoiceConnectionStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'error';

interface PeerEntry {
  pc: RTCPeerConnection;
  audioSender: RTCRtpSender | null;
  makingOffer: boolean;
  ignoreOffer: boolean;
  pendingIce: RTCIceCandidateInit[];
  connected: boolean;
}

const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  {
    urls: [
      'stun:stun.l.google.com:19302',
      'stun:stun1.l.google.com:19302',
      'stun:stun2.l.google.com:19302',
      'stun:stun3.l.google.com:19302',
      'stun:stun.cloudflare.com:3478',
    ],
  },
];

function dedupeMessages(msgs: LiveRoom['messages']): LiveRoom['messages'] {
  const seen = new Set<string>();
  const out: LiveRoom['messages'] = [];
  for (const m of msgs || []) {
    if (!m || !m.id || seen.has(m.id)) continue;
    seen.add(m.id);
    out.push(m);
  }
  return out.slice(-100);
}

function sanitizeRoom(room: LiveRoom): LiveRoom {
  if (!room) return room;
  return { ...room, messages: dedupeMessages(room.messages) };
}

export function useVoiceRoom(
  profile: UserProfile | null,
  callbacks?: {
    onWalletUpdated?: (wallet: WalletSummary, message?: string) => void;
    onVipAssigned?: (vipLevel: number, frameId: string, entranceId: string, message?: string, avatarUrl?: string) => void;
    onVipConfigUpdated?: (tiers: VipTierConfig[]) => void;
    onIdUpdated?: (tafranId: string, wallet?: WalletSummary, message?: string) => void;
    onReconnected?: () => void;
    onMomentCreated?: (moment: MomentPost) => void;
    onMomentUpdated?: (moment: MomentPost) => void;
    onMomentDeleted?: (id: string) => void;
    onGiftsConfigUpdated?: (gifts: unknown[]) => void;
    onGamesConfigUpdated?: (games: unknown[]) => void;
    onMiniGameUpdated?: (gameId: string, jackpotPool: string) => void;
    onSettingsUpdated?: (settings: Record<string, unknown>) => void;
    onGlobalBroadcast?: (event: GlobalBroadcastEvent) => void;
    onGlobalGather?: (event: GatherUsersEvent) => void;
    onLuckyBagUpdated?: (bag: LuckyBagItem, isNew: boolean) => void;
    onRoomSticker?: (roomId: string, userId: string, sticker: string) => void;
    onDiscoverUpdated?: (items: unknown[]) => void;
    onDmNew?: (message: unknown) => void;
    onNotificationNew?: (notif: AdminNotificationItem) => void;
    onWhisperNew?: (whisper: { id: string; senderName: string; senderAvatar?: string; tafranId?: string; text: string; createdAt: string; roomsReached?: number }) => void;
    onLoanRequested?: (loan: LoanRequestRecord) => void;
    onLoanResolved?: (loan: LoanRequestRecord) => void;
    onUserAvatarUpdated?: (ev: { userId: string; tafranId?: string; displayName?: string; avatarUrl: string }) => void;
    onVideoEvent?: (payload: Record<string, unknown>) => void;
    onVideoGiftEvent?: (payload: Record<string, unknown>) => void;
  },
) {
  const wsRef = useRef<WebSocket | null>(null);
  const myPeerIdRef = useRef<string>('');
  const activeRoomRef = useRef<LiveRoom | null>(null);
  const lastRoomCredsRef = useRef<{ roomId: string; password?: string } | null>(null);
  const iceServersRef = useRef<RTCIceServer[]>(DEFAULT_ICE_SERVERS);

  const peersRef = useRef<Map<string, PeerEntry>>(new Map());
  const audioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const rawMicStreamRef = useRef<MediaStream | null>(null);
  const outgoingTrackRef = useRef<MediaStreamTrack | null>(null);
  const fxCtxRef = useRef<AudioContext | null>(null);
  const meterCtxRef = useRef<AudioContext | null>(null);
  const echoGainRef = useRef<GainNode | null>(null);
  const echoFeedbackRef = useRef<GainNode | null>(null);
  const filterNodeRef = useRef<BiquadFilterNode | null>(null);
  const dryGainRef = useRef<GainNode | null>(null);
  const monitorGainRef = useRef<GainNode | null>(null);
  const speakingTimerRef = useRef<number | null>(null);
  const pcmCapCtxRef = useRef<AudioContext | null>(null);
  const pcmCapProcRef = useRef<ScriptProcessorNode | null>(null);
  const pcmPlayCtxRef = useRef<AudioContext | null>(null);
  const pcmNextTimeRef = useRef<Map<string, number>>(new Map());

  const roomVolumeRef = useRef<number>(1);
  const roomAudioMutedRef = useRef<boolean>(false);
  const voiceEffectRef = useRef<VoiceEffectMode>('normal');
  const echoLevelRef = useRef<number>(0.42);
  const monitorSelfRef = useRef<boolean>(false);
  const micEnabledRef = useRef<boolean>(false);
  const callbacksRef = useRef(callbacks);
  callbacksRef.current = callbacks;
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const [wsConnected, setWsConnected] = useState(false);
  const [peerId, setPeerId] = useState<string>('');
  const [onlineCount, setOnlineCount] = useState(0);
  const [roomSummaries, setRoomSummaries] = useState<RoomSummary[]>([]);
  const [activeRoom, setActiveRoom] = useState<LiveRoom | null>(null);
  const [micEnabled, setMicEnabled] = useState(false);
  const [localMicLevel, setLocalMicLevel] = useState(0);
  const [voiceStatus, setVoiceStatus] = useState<VoiceConnectionStatus>('idle');
  const [connectedPeersCount, setConnectedPeersCount] = useState(0);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [roomAudioMuted, setRoomAudioMutedState] = useState(false);
  const [roomVolume, setRoomVolumeState] = useState(1);
  const [voiceEffect, setVoiceEffectState] = useState<VoiceEffectMode>('normal');
  const [echoLevel, setEchoLevelState] = useState<number>(0.42);
  const [monitorSelf, setMonitorSelfState] = useState<boolean>(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [passwordPromptRoom, setPasswordPromptRoom] = useState<{ roomId: string; title: string } | null>(null);
  const [activeGiftEvent, setActiveGiftEvent] = useState<GiftEventPayload | null>(null);
  const [activeEntranceEvent, setActiveEntranceEvent] = useState<EntranceEventPayload | null>(null);
  const [rocketLaunchEvent, setRocketLaunchEvent] = useState<{ senderName: string; at: number } | null>(null);
  const [greedyState, setGreedyState] = useState<GreedyCatLiveState | null>(null);
  const [greedyClockOffset, setGreedyClockOffset] = useState<number>(0);
  const [greedyLatestResult, setGreedyLatestResult] = useState<GreedyCatRoundResult | null>(null);
  const [carromMatch, setCarromMatch] = useState<CarromRoomMatch | null>(null);

  activeRoomRef.current = activeRoom;
  voiceEffectRef.current = voiceEffect;
  echoLevelRef.current = echoLevel;
  monitorSelfRef.current = monitorSelf;
  micEnabledRef.current = micEnabled;

  // Fetch STUN / optional TURN servers from server once
  useEffect(() => {
    let cancelled = false;
    fetch('/api/voice/ice-config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.iceServers) && data.iceServers.length > 0) {
          iceServersRef.current = data.iceServers as RTCIceServer[];
        }
      })
      .catch(() => {
        // Keep built-in multi-STUN fallback
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const sendWs = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }, []);

  const updateVoiceMetrics = useCallback(() => {
    const totalPeers = peersRef.current.size;
    let connected = 0;
    let anyFailed = false;
    let anyConnecting = false;
    for (const entry of peersRef.current.values()) {
      const s = entry.pc.iceConnectionState;
      const cs = entry.pc.connectionState;
      if (s === 'connected' || s === 'completed' || cs === 'connected') {
        entry.connected = true;
        connected += 1;
      } else if (s === 'failed' || cs === 'failed') {
        entry.connected = false;
        anyFailed = true;
      } else if (s === 'checking' || s === 'new' || cs === 'connecting' || cs === 'new') {
        entry.connected = false;
        anyConnecting = true;
      } else if (s === 'disconnected' || cs === 'disconnected') {
        entry.connected = false;
        anyConnecting = true;
      }
    }
    setConnectedPeersCount(connected);
    if (!activeRoomRef.current) {
      setVoiceStatus('idle');
    } else if (totalPeers === 0) {
      // Alone in room — ready for voice
      setVoiceStatus('connected');
    } else if (connected > 0 && !anyConnecting && !anyFailed) {
      setVoiceStatus('connected');
    } else if (anyConnecting) {
      setVoiceStatus(connected > 0 ? 'connected' : 'connecting');
    } else if (anyFailed) {
      setVoiceStatus('reconnecting');
    } else {
      setVoiceStatus('connecting');
    }
  }, []);

  const syncAllRemoteAudioElements = useCallback(() => {
    const vol = Math.max(0, Math.min(1, roomVolumeRef.current));
    const muted = roomAudioMutedRef.current;
    for (const el of audioElsRef.current.values()) {
      el.volume = vol;
      el.muted = muted;
    }
  }, []);

  const tryPlayAudioElement = useCallback(async (el: HTMLAudioElement) => {
    try {
      el.volume = Math.max(0, Math.min(1, roomVolumeRef.current));
      el.muted = roomAudioMutedRef.current;
      await el.play();
      setAudioBlocked(false);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        setAudioBlocked(true);
      }
    }
  }, []);

  const unlockRoomAudio = useCallback(async () => {
    if (fxCtxRef.current && fxCtxRef.current.state === 'suspended') {
      await fxCtxRef.current.resume().catch(() => {});
    }
    if (meterCtxRef.current && meterCtxRef.current.state === 'suspended') {
      await meterCtxRef.current.resume().catch(() => {});
    }
    if (pcmPlayCtxRef.current && pcmPlayCtxRef.current.state === 'suspended') {
      await pcmPlayCtxRef.current.resume().catch(() => {});
    }
    let stillBlocked = false;
    for (const el of audioElsRef.current.values()) {
      el.volume = Math.max(0, Math.min(1, roomVolumeRef.current));
      el.muted = roomAudioMutedRef.current;
      try {
        await el.play();
      } catch (err) {
        if (err instanceof DOMException && err.name === 'NotAllowedError') {
          stillBlocked = true;
        }
      }
    }
    setAudioBlocked(stillBlocked);
  }, []);

  const setRoomVolume = useCallback(
    (vol: number) => {
      const clamped = Math.max(0, Math.min(1, vol));
      roomVolumeRef.current = clamped;
      setRoomVolumeState(clamped);
      if (clamped > 0 && roomAudioMutedRef.current) {
        roomAudioMutedRef.current = false;
        setRoomAudioMutedState(false);
      }
      syncAllRemoteAudioElements();
    },
    [syncAllRemoteAudioElements],
  );

  const toggleRoomMute = useCallback(() => {
    const next = !roomAudioMutedRef.current;
    roomAudioMutedRef.current = next;
    setRoomAudioMutedState(next);
    syncAllRemoteAudioElements();
    if (!next) void unlockRoomAudio();
  }, [syncAllRemoteAudioElements, unlockRoomAudio]);

  const applyVoiceEffectNodes = useCallback((mode: VoiceEffectMode, echoAmt: number) => {
    const filter = filterNodeRef.current;
    const echoGain = echoGainRef.current;
    const echoFb = echoFeedbackRef.current;
    const dryGain = dryGainRef.current;
    if (!filter || !echoGain || !echoFb || !dryGain) return;

    filter.type = 'allpass';
    filter.frequency.value = 1000;
    filter.Q.value = 1;
    filter.gain.value = 0;
    echoGain.gain.value = 0;
    echoFb.gain.value = 0;
    dryGain.gain.value = 1;

    switch (mode) {
      case 'echo':
        filter.type = 'peaking';
        filter.frequency.value = 2600;
        filter.gain.value = 3;
        echoGain.gain.value = Math.max(0.15, Math.min(0.85, echoAmt));
        echoFb.gain.value = Math.max(0.2, Math.min(0.65, echoAmt * 0.72));
        break;
      case 'deep':
        filter.type = 'lowshelf';
        filter.frequency.value = 220;
        filter.gain.value = 11;
        echoGain.gain.value = Math.min(0.32, echoAmt * 0.42);
        echoFb.gain.value = 0.22;
        break;
      case 'man':
        filter.type = 'lowshelf';
        filter.frequency.value = 170;
        filter.gain.value = 14;
        echoGain.gain.value = Math.min(0.18, echoAmt * 0.25);
        echoFb.gain.value = 0.14;
        break;
      case 'bright':
        filter.type = 'highshelf';
        filter.frequency.value = 1800;
        filter.gain.value = 10;
        echoGain.gain.value = Math.min(0.22, echoAmt * 0.32);
        echoFb.gain.value = 0.18;
        break;
      case 'child':
        filter.type = 'highshelf';
        filter.frequency.value = 1350;
        filter.gain.value = 13;
        echoGain.gain.value = Math.min(0.2, echoAmt * 0.25);
        echoFb.gain.value = 0.15;
        break;
      case 'cartoon':
        filter.type = 'peaking';
        filter.frequency.value = 2200;
        filter.Q.value = 3.2;
        filter.gain.value = 14;
        echoGain.gain.value = Math.min(0.28, echoAmt * 0.45);
        echoFb.gain.value = 0.25;
        break;
      case 'radio':
        filter.type = 'bandpass';
        filter.frequency.value = 1350;
        filter.Q.value = 2.6;
        break;
      case 'robot':
        filter.type = 'bandpass';
        filter.frequency.value = 950;
        filter.Q.value = 1.4;
        echoGain.gain.value = 0.24;
        echoFb.gain.value = 0.3;
        dryGain.gain.value = 0.4;
        break;
      default:
        break;
    }
  }, []);

  const cleanupPeer = useCallback(
    (remotePeerId: string) => {
      const entry = peersRef.current.get(remotePeerId);
      if (entry) {
        entry.pc.onicecandidate = null;
        entry.pc.ontrack = null;
        entry.pc.onconnectionstatechange = null;
        entry.pc.oniceconnectionstatechange = null;
        entry.pc.onnegotiationneeded = null;
        try {
          entry.pc.close();
        } catch {
          // ignore
        }
        peersRef.current.delete(remotePeerId);
      }
      const el = audioElsRef.current.get(remotePeerId);
      if (el) {
        try {
          el.pause();
          el.srcObject = null;
          el.remove();
        } catch {
          // ignore
        }
        audioElsRef.current.delete(remotePeerId);
      }
      updateVoiceMetrics();
    },
    [updateVoiceMetrics],
  );

  const cleanupAllPeers = useCallback(() => {
    for (const pid of Array.from(peersRef.current.keys())) {
      cleanupPeer(pid);
    }
    pcmNextTimeRef.current.clear();
    setConnectedPeersCount(0);
    setAudioBlocked(false);
  }, [cleanupPeer]);

  const stopFxContext = useCallback(() => {
    if (fxCtxRef.current) {
      fxCtxRef.current.close().catch(() => {});
      fxCtxRef.current = null;
    }
    echoGainRef.current = null;
    echoFeedbackRef.current = null;
    filterNodeRef.current = null;
    dryGainRef.current = null;
    monitorGainRef.current = null;
  }, []);

  const stopLocalAudio = useCallback(() => {
    if (speakingTimerRef.current) {
      window.clearInterval(speakingTimerRef.current);
      speakingTimerRef.current = null;
    }
    if (meterCtxRef.current) {
      meterCtxRef.current.close().catch(() => {});
      meterCtxRef.current = null;
    }
    if (pcmCapProcRef.current) {
      try {
        pcmCapProcRef.current.onaudioprocess = null;
        pcmCapProcRef.current.disconnect();
      } catch {
        // ignore
      }
      pcmCapProcRef.current = null;
    }
    if (pcmCapCtxRef.current) {
      pcmCapCtxRef.current.close().catch(() => {});
      pcmCapCtxRef.current = null;
    }
    stopFxContext();
    if (rawMicStreamRef.current) {
      rawMicStreamRef.current.getTracks().forEach((t) => t.stop());
      rawMicStreamRef.current = null;
    }
    outgoingTrackRef.current = null;

    // Detach outgoing track on every peer while keeping receive channel alive
    for (const entry of peersRef.current.values()) {
      if (entry.audioSender) {
        entry.audioSender.replaceTrack(null).catch(() => {});
      }
    }
    setMicEnabled(false);
    setLocalMicLevel(0);
  }, [stopFxContext]);

  const pushTrackToAllPeers = useCallback(async (track: MediaStreamTrack | null) => {
    outgoingTrackRef.current = track;
    for (const [remotePeerId, entry] of peersRef.current.entries()) {
      try {
        const audioTr = entry.pc.getTransceivers().find((tr) => tr.receiver.track?.kind === 'audio' || tr.sender.track?.kind === 'audio') || entry.pc.getTransceivers()[0];
        if (audioTr) {
          entry.audioSender = audioTr.sender;
          if (track && audioTr.direction !== 'sendrecv') {
            audioTr.direction = 'sendrecv';
          }
          await audioTr.sender.replaceTrack(track);
          // If negotiated direction doesn't allow sending yet, renegotiate cleanly
          if (track && audioTr.currentDirection && audioTr.currentDirection !== 'sendrecv' && audioTr.currentDirection !== 'sendonly') {
            if (entry.pc.signalingState === 'stable' && !entry.makingOffer) {
              entry.makingOffer = true;
              try {
                const offer = await entry.pc.createOffer({ offerToReceiveAudio: true });
                await entry.pc.setLocalDescription(offer);
                sendWs({ type: 'webrtc:offer', targetPeerId: remotePeerId, sdp: entry.pc.localDescription });
              } finally {
                entry.makingOffer = false;
              }
            }
          }
        } else if (track) {
          const tr = entry.pc.addTransceiver(track, { direction: 'sendrecv' });
          entry.audioSender = tr.sender;
        }
      } catch {
        // Peer might be closing; ignore safely
      }
    }
  }, [sendWs]);

  // Build outgoing track: clean raw mic for 'normal' (best iOS/Android latency & hardware AEC),
  // or Web Audio FX processed track for echo/deep/bright/radio/robot.
  const buildOutgoingTrackForMode = useCallback(
    async (mode: VoiceEffectMode, echoAmt: number): Promise<MediaStreamTrack | null> => {
      const rawStream = rawMicStreamRef.current;
      if (!rawStream) return null;
      const rawTrack = rawStream.getAudioTracks()[0];
      if (!rawTrack) return null;

      stopFxContext();

      // For 'normal' mode with local self-monitor OFF, keep clean raw mic track for minimal latency
      if (mode === 'normal' && !monitorSelfRef.current) {
        return rawTrack;
      }

      const AudioCtor =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return rawTrack;

      try {
        const ctx = new AudioCtor();
        if (ctx.state === 'suspended') {
          await ctx.resume().catch(() => {});
        }
        fxCtxRef.current = ctx;

        const source = ctx.createMediaStreamSource(rawStream);
        const filter = ctx.createBiquadFilter();
        const delay = ctx.createDelay(1.0);
        delay.delayTime.value = 0.24;
        const echoFeedback = ctx.createGain();
        const echoWet = ctx.createGain();
        const dryGain = ctx.createGain();
        const masterMix = ctx.createGain();
        masterMix.gain.value = 1;
        const dest = ctx.createMediaStreamDestination();

        // Local-only hear-self sidetone branch (NEVER fed into dest/peer WebRTC track!)
        const monitorGain = ctx.createGain();
        monitorGain.gain.value = monitorSelfRef.current ? 0.78 : 0;

        source.connect(filter);
        filter.connect(dryGain);
        dryGain.connect(masterMix);

        filter.connect(delay);
        delay.connect(echoFeedback);
        echoFeedback.connect(delay);
        delay.connect(echoWet);
        echoWet.connect(masterMix);

        masterMix.connect(dest);
        masterMix.connect(monitorGain);
        monitorGain.connect(ctx.destination);

        filterNodeRef.current = filter;
        echoGainRef.current = echoWet;
        echoFeedbackRef.current = echoFeedback;
        dryGainRef.current = dryGain;
        monitorGainRef.current = monitorGain;

        applyVoiceEffectNodes(mode, echoAmt);
        // If mode is normal, still transmit clean rawTrack to peers so remote listeners hear zero change!
        if (mode === 'normal') return rawTrack;
        const fxTrack = dest.stream.getAudioTracks()[0];
        return fxTrack || rawTrack;
      } catch {
        return rawTrack;
      }
    },
    [applyVoiceEffectNodes, stopFxContext],
  );

  const setVoiceEffect = useCallback(
    async (mode: VoiceEffectMode) => {
      sfx.tap();
      setVoiceEffectState(mode);
      voiceEffectRef.current = mode;
      if (micEnabledRef.current && rawMicStreamRef.current) {
        if (fxCtxRef.current && mode !== 'normal') {
          applyVoiceEffectNodes(mode, echoLevelRef.current);
        } else {
          const nextTrack = await buildOutgoingTrackForMode(mode, echoLevelRef.current);
          await pushTrackToAllPeers(nextTrack);
        }
      }
      sendWs({ type: 'room:mic:state', voiceEffect: mode });
    },
    [applyVoiceEffectNodes, buildOutgoingTrackForMode, pushTrackToAllPeers, sendWs],
  );

  const setEchoLevel = useCallback(
    (amt: number) => {
      const clamped = Math.max(0, Math.min(0.85, amt));
      setEchoLevelState(clamped);
      echoLevelRef.current = clamped;
      applyVoiceEffectNodes(voiceEffectRef.current, clamped);
    },
    [applyVoiceEffectNodes],
  );

  const toggleMonitorSelf = useCallback(async () => {
    sfx.tap();
    const next = !monitorSelfRef.current;
    monitorSelfRef.current = next;
    setMonitorSelfState(next);

    // If AudioContext already exists, simply toggle local monitor gain (zero impact on peer outgoing track)
    if (monitorGainRef.current) {
      monitorGainRef.current.gain.value = next ? 0.78 : 0;
      if (next && fxCtxRef.current?.state === 'suspended') {
        await fxCtxRef.current.resume().catch(() => {});
      }
      return;
    }

    // If mic is currently active in raw normal mode, spin up the local-only monitor graph
    if (micEnabledRef.current && rawMicStreamRef.current) {
      const nextTrack = await buildOutgoingTrackForMode(voiceEffectRef.current, echoLevelRef.current);
      if (voiceEffectRef.current !== 'normal') {
        await pushTrackToAllPeers(nextTrack);
      }
    }
  }, [buildOutgoingTrackForMode, pushTrackToAllPeers]);

  const flushPendingIce = useCallback(async (entry: PeerEntry) => {
    while (entry.pendingIce.length > 0 && entry.pc.remoteDescription) {
      const cand = entry.pendingIce.shift()!;
      try {
        await entry.pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch {
        // Ignore stale candidate errors
      }
    }
  }, []);

  // Deterministic Perfect Negotiation peer creator — supports 2, 3, 4+ users reliably in both directions!
  const ensurePeer = useCallback(
    (remotePeerId: string, addInitialTransceiver = true): PeerEntry => {
      const existing = peersRef.current.get(remotePeerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection({
        iceServers: iceServersRef.current,
        iceCandidatePoolSize: 4,
      });

      // Only add an upfront sendrecv transceiver when initiating an offer.
      // Answerers reuse the transceiver created by setRemoteDescription(offer) so m-lines ALWAYS match!
      let audioSender: RTCRtpSender | null = null;
      if (addInitialTransceiver) {
        const transceiver = pc.addTransceiver('audio', { direction: 'sendrecv' });
        audioSender = transceiver.sender;
        if (outgoingTrackRef.current && outgoingTrackRef.current.readyState === 'live') {
          audioSender.replaceTrack(outgoingTrackRef.current).catch(() => {});
        }
      }

      const entry: PeerEntry = {
        pc,
        audioSender,
        makingOffer: false,
        ignoreOffer: false,
        pendingIce: [],
        connected: false,
      };
      peersRef.current.set(remotePeerId, entry);

      pc.onicecandidate = (e) => {
        if (e.candidate) {
          sendWs({
            type: 'webrtc:ice-candidate',
            targetPeerId: remotePeerId,
            candidate: e.candidate.toJSON(),
          });
        }
      };

      pc.ontrack = (e) => {
        const stream = e.streams && e.streams[0] ? e.streams[0] : new MediaStream([e.track]);
        let el = audioElsRef.current.get(remotePeerId);
        if (!el) {
          el = document.createElement('audio');
          el.autoplay = true;
          el.setAttribute('playsinline', 'true');
          el.setAttribute('webkit-playsinline', 'true');
          el.dataset.peerId = remotePeerId;
          el.style.display = 'none';
          document.body.appendChild(el);
          audioElsRef.current.set(remotePeerId, el);
        }
        if (el.srcObject !== stream) {
          el.srcObject = stream;
        }
        void tryPlayAudioElement(el);
        e.track.onunmute = () => {
          const targetEl = audioElsRef.current.get(remotePeerId);
          if (targetEl) void tryPlayAudioElement(targetEl);
        };
        updateVoiceMetrics();
      };

      pc.oniceconnectionstatechange = () => {
        const s = pc.iceConnectionState;
        if (s === 'failed') {
          try {
            pc.restartIce();
          } catch {
            // fallback offer below
          }
        }
        updateVoiceMetrics();
      };

      pc.onconnectionstatechange = () => {
        const cs = pc.connectionState;
        if (cs === 'closed') {
          cleanupPeer(remotePeerId);
          return;
        }
        if (cs === 'failed') {
          setVoiceStatus('reconnecting');
          try {
            pc.restartIce();
          } catch {
            // ignore
          }
        }
        updateVoiceMetrics();
      };

      updateVoiceMetrics();
      return entry;
    },
    [cleanupPeer, sendWs, tryPlayAudioElement, updateVoiceMetrics],
  );

  const sendOfferToPeer = useCallback(
    async (remotePeerId: string, iceRestart = false) => {
      if (!remotePeerId || remotePeerId === myPeerIdRef.current) return;
      const entry = ensurePeer(remotePeerId);
      if (entry.makingOffer) return;
      try {
        entry.makingOffer = true;
        if (entry.pc.signalingState !== 'stable') return;
        const offer = await entry.pc.createOffer({
          offerToReceiveAudio: true,
          ...(iceRestart ? { iceRestart: true } : {}),
        });
        await entry.pc.setLocalDescription(offer);
        sendWs({
          type: 'webrtc:offer',
          targetPeerId: remotePeerId,
          sdp: entry.pc.localDescription,
        });
      } catch {
        // Will recover on retry / ICE restart
      } finally {
        entry.makingOffer = false;
      }
    },
    [ensurePeer, sendWs],
  );

  const reconnectVoice = useCallback(() => {
    const room = activeRoomRef.current;
    if (!room) return;
    setVoiceStatus('reconnecting');
    void unlockRoomAudio();
    for (const member of room.members) {
      if (member.peerId && member.peerId !== myPeerIdRef.current) {
        cleanupPeer(member.peerId);
        ensurePeer(member.peerId);
        void sendOfferToPeer(member.peerId, true);
      }
    }
  }, [cleanupPeer, ensurePeer, sendOfferToPeer, unlockRoomAudio]);

  const showEntrance = useCallback((ev: EntranceEventPayload | null | undefined) => {
    if (!ev) return;
    sfx.entrance();
    setActiveEntranceEvent(ev);
    window.setTimeout(() => {
      setActiveEntranceEvent((curr) => (curr?.id === ev.id ? null : curr));
    }, 3600);
  }, []);

  // Main WebSocket Connection + Auto-Reconnect + Auto-Rejoin Room
  useEffect(() => {
    let disposed = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (disposed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        const curr = profileRef.current;
        if (curr) {
          ws.send(
            JSON.stringify({
              type: 'identity',
              userId: curr.uid,
              tafranId: curr.tafranId,
              displayName: curr.displayName,
              avatarUrl: curr.avatarUrl,
              vipLevel: curr.vipLevel,
              level: curr.level,
              frameId: curr.frameId,
              entranceId: curr.entranceId,
            }),
          );
          callbacksRef.current?.onReconnected?.();
        }
        // Automatically rejoin active room after an internet drop
        const lastRoom = lastRoomCredsRef.current;
        if (lastRoom?.roomId) {
          setVoiceStatus('reconnecting');
          ws.send(
            JSON.stringify({
              type: 'room:join',
              roomId: lastRoom.roomId,
              ...(lastRoom.password ? { password: lastRoom.password } : {}),
            }),
          );
        }
      };

      ws.onmessage = async (ev) => {
        let data: Record<string, unknown>;
        try {
          data = JSON.parse(String(ev.data));
        } catch {
          return;
        }
        const t = String(data.type || '');

        if (t === 'connected') {
          const newPid = String(data.peerId || '');
          myPeerIdRef.current = newPid;
          setPeerId(newPid);
          setOnlineCount(Number(data.onlineSockets || 0));
          if (Array.isArray(data.rooms)) setRoomSummaries(data.rooms as RoomSummary[]);
          if (data.greedyState) {
            const gs = data.greedyState as GreedyCatLiveState;
            setGreedyClockOffset(gs.serverTime - Date.now());
            setGreedyState(gs);
          }
          return;
        }
        if (t === 'greedy-cat:state' || t === 'greedy-cat:round-started') {
          if (data.state) {
            const gs = data.state as GreedyCatLiveState;
            setGreedyClockOffset(gs.serverTime - Date.now());
            setGreedyState(gs);
          }
          return;
        }
        if (t === 'greedy-cat:result') {
          if (data.state) {
            const gs = data.state as GreedyCatLiveState;
            setGreedyClockOffset(gs.serverTime - Date.now());
            setGreedyState(gs);
          }
          if (data.result) {
            setGreedyLatestResult(data.result as GreedyCatRoundResult);
          }
          return;
        }
        if (t === 'rooms:summary') {
          setOnlineCount(Number(data.onlineSockets || 0));
          if (Array.isArray(data.rooms)) setRoomSummaries(data.rooms as RoomSummary[]);
          return;
        }
        if (t === 'wallet:updated' && data.wallet) {
          sfx.coin();
          callbacksRef.current?.onWalletUpdated?.(data.wallet as WalletSummary, String(data.message || ''));
          return;
        }
        if (t === 'vip:assigned') {
          sfx.bigWin();
          callbacksRef.current?.onVipAssigned?.(
            Number(data.vipLevel || 0),
            String(data.frameId || 'none'),
            String(data.entranceId || 'none'),
            String(data.message || ''),
            typeof data.avatarUrl === 'string' && data.avatarUrl ? data.avatarUrl : undefined,
          );
          return;
        }
        if (t === 'vip:config' && Array.isArray(data.tiers)) {
          callbacksRef.current?.onVipConfigUpdated?.(data.tiers as VipTierConfig[]);
          return;
        }
        if (t === 'id:updated' && typeof data.tafranId === 'string') {
          callbacksRef.current?.onIdUpdated?.(
            data.tafranId,
            data.wallet as WalletSummary | undefined,
            String(data.message || ''),
          );
          return;
        }
        if (t === 'moment:created' && data.moment) {
          callbacksRef.current?.onMomentCreated?.(data.moment as MomentPost);
          return;
        }
        if (t === 'moment:updated' && data.moment) {
          callbacksRef.current?.onMomentUpdated?.(data.moment as MomentPost);
          return;
        }
        if (t === 'moment:deleted' && typeof data.id === 'string') {
          callbacksRef.current?.onMomentDeleted?.(data.id);
          return;
        }
        if (t === 'gifts-config:updated' && Array.isArray(data.gifts)) {
          callbacksRef.current?.onGiftsConfigUpdated?.(data.gifts as unknown[]);
          return;
        }
        if (t === 'games-config:updated' && Array.isArray(data.games)) {
          callbacksRef.current?.onGamesConfigUpdated?.(data.games as unknown[]);
          return;
        }
        if (t === 'mini-game:update' && typeof data.gameId === 'string') {
          callbacksRef.current?.onMiniGameUpdated?.(data.gameId, String(data.jackpotPool || '50000000'));
          return;
        }
        if (t === 'settings:updated' && data.settings && typeof data.settings === 'object') {
          callbacksRef.current?.onSettingsUpdated?.(data.settings as Record<string, unknown>);
          return;
        }
        if (t === 'discover:updated' && Array.isArray(data.items)) {
          callbacksRef.current?.onDiscoverUpdated?.(data.items as unknown[]);
          return;
        }
        if (t === 'dm:new' && data.message) {
          callbacksRef.current?.onDmNew?.(data.message);
          return;
        }
        if (t === 'notification:new' && data.notification && typeof data.notification === 'object') {
          callbacksRef.current?.onNotificationNew?.(data.notification as AdminNotificationItem);
          return;
        }
        if (t === 'whisper:new' && data.whisper && typeof data.whisper === 'object') {
          sfx.gift();
          callbacksRef.current?.onWhisperNew?.(
            data.whisper as { id: string; senderName: string; senderAvatar?: string; tafranId?: string; text: string; createdAt: string; roomsReached?: number },
          );
          return;
        }
        if (t === 'loan:requested' && data.loan && typeof data.loan === 'object') {
          sfx.coin();
          callbacksRef.current?.onLoanRequested?.(data.loan as LoanRequestRecord);
          return;
        }
        if (t === 'loan:resolved' && data.loan && typeof data.loan === 'object') {
          callbacksRef.current?.onLoanResolved?.(data.loan as LoanRequestRecord);
          return;
        }
        if (t === 'user:avatar-updated' && typeof data.userId === 'string') {
          callbacksRef.current?.onUserAvatarUpdated?.({
            userId: data.userId,
            tafranId: typeof data.tafranId === 'string' ? data.tafranId : undefined,
            displayName: typeof data.displayName === 'string' ? data.displayName : undefined,
            avatarUrl: typeof data.avatarUrl === 'string' ? data.avatarUrl : '',
          });
          return;
        }
        if (t === 'global:broadcast' && data.event && typeof data.event === 'object') {
          callbacksRef.current?.onGlobalBroadcast?.(data.event as GlobalBroadcastEvent);
          return;
        }
        if (t === 'global:gather' && data.event && typeof data.event === 'object') {
          callbacksRef.current?.onGlobalGather?.(data.event as GatherUsersEvent);
          return;
        }
        if ((t === 'lucky-bag:created' || t === 'lucky-bag:updated') && data.bag && typeof data.bag === 'object') {
          callbacksRef.current?.onLuckyBagUpdated?.(data.bag as LuckyBagItem, t === 'lucky-bag:created');
          return;
        }
        if (t === 'room:sticker' && typeof data.roomId === 'string' && typeof data.userId === 'string' && typeof data.sticker === 'string') {
          playEmojiReactionSound(data.sticker);
          callbacksRef.current?.onRoomSticker?.(data.roomId, data.userId, data.sticker);
          return;
        }
        if (t === 'room:password-required') {
          lastRoomCredsRef.current = null;
          setPasswordPromptRoom({ roomId: String(data.roomId), title: String(data.title || '') });
          return;
        }
        if (t.startsWith('video:')) {
          callbacksRef.current?.onVideoEvent?.(data);
          return;
        }
        if (t === 'gift:video') {
          sfx.bigWin();
          callbacksRef.current?.onVideoGiftEvent?.(data);
          return;
        }
        if (t === 'carrom:state') {
          setCarromMatch((data.match as CarromRoomMatch | null) || null);
          return;
        }
        if (t === 'room:joined') {
          setPasswordPromptRoom(null);
          setRoomError(null);
          // Automatic room chat clear: EVERY join starts with an empty session chat feed!
          const roomObj: LiveRoom = { ...sanitizeRoom(data.room as LiveRoom), messages: [] };
          const myPid = typeof data.peerId === 'string' ? data.peerId : myPeerIdRef.current;
          if (myPid) {
            myPeerIdRef.current = myPid;
            setPeerId(myPid);
          }
          setCarromMatch(null);
          activeRoomRef.current = roomObj;
          setActiveRoom(roomObj);
          lastRoomCredsRef.current = {
            roomId: roomObj.id,
            password: lastRoomCredsRef.current?.roomId === roomObj.id ? lastRoomCredsRef.current.password : undefined,
          };
          showEntrance(data.entranceEvent as EntranceEventPayload | null);

          // Establish WebRTC audio mesh with EVERY existing peer in the room!
          cleanupAllPeers();
          pcmNextTimeRef.current.clear();
          void unlockRoomAudio();
          const existingPeers: string[] = Array.isArray(data.existingPeers)
            ? (data.existingPeers as string[])
            : roomObj.members.map((m) => m.peerId).filter((pid) => pid && pid !== myPid);

          if (existingPeers.length === 0) {
            setVoiceStatus('connected');
          } else {
            setVoiceStatus('connecting');
            for (const remotePid of existingPeers) {
              ensurePeer(remotePid);
              // The joining peer always initiates offers to existing peers so both sides connect immediately!
              void sendOfferToPeer(remotePid);
            }
          }
          // If the user switched rooms with their mic already live, push the active track immediately!
          if (micEnabledRef.current && outgoingTrackRef.current) {
            outgoingTrackRef.current.enabled = true;
            void pushTrackToAllPeers(outgoingTrackRef.current);
            sendWs({ type: 'room:mic:state', isMuted: false, isSpeaking: false, voiceEffect: voiceEffectRef.current });
          }
          return;
        }
        if (t === 'room:created') {
          setActiveRoom(sanitizeRoom(data.room as LiveRoom));
          sendWs({ type: 'room:join', roomId: String(data.roomId) });
          return;
        }
        if (t === 'room:updated') {
          const incoming = sanitizeRoom(data.room as LiveRoom);
          // Keep ONLY current-session messages so old server history never reappears!
          setActiveRoom((prev) => (prev && prev.id === incoming.id ? { ...incoming, messages: prev.messages } : { ...incoming, messages: [] }));
          return;
        }
        if (t === 'room:peer-joined') {
          const incoming = sanitizeRoom(data.room as LiveRoom);
          setActiveRoom((prev) => (prev && prev.id === incoming.id ? { ...incoming, messages: prev.messages } : { ...incoming, messages: [] }));
          showEntrance(data.entranceEvent as EntranceEventPayload | null);
          const remotePeerId = String(data.peerId || '');
          // Prepare peer WITHOUT extra transceiver so we cleanly reuse the newcomer's offer m-line!
          if (remotePeerId && remotePeerId !== myPeerIdRef.current) {
            ensurePeer(remotePeerId, false);
          }
          return;
        }
        if (t === 'room:peer-left') {
          cleanupPeer(String(data.peerId || ''));
          const incoming = sanitizeRoom(data.room as LiveRoom);
          setActiveRoom((prev) => (prev && prev.id === incoming.id ? { ...incoming, messages: prev.messages } : { ...incoming, messages: [] }));
          return;
        }
        if (t === 'banners:updated' && Array.isArray(data.banners)) {
          window.dispatchEvent(new CustomEvent('tafran:banners-updated', { detail: data.banners }));
          return;
        }
        if (t === 'room:force-muted') {
          if (data.isMuted) {
            stopLocalAudio();
            sfx.micOff();
            setMicError(typeof data.message === 'string' && data.message ? data.message : 'تم كتم الميكروفون الخاص بك من قبل مشرف الغرفة.');
          } else {
            setMicError(null);
          }
          return;
        }
        if (t === 'room:kicked') {
          lastRoomCredsRef.current = null;
          stopLocalAudio();
          cleanupAllPeers();
          setActiveRoom(null);
          setVoiceStatus('idle');
          setRoomError(typeof data.message === 'string' && data.message ? data.message : 'تم إخراجك من الغرفة من قبل المشرف.');
          return;
        }
        if (t === 'room:chat') {
          const message = data.message as LiveRoom['messages'][number] | undefined;
          if (!message) return;
          setActiveRoom((prev) => {
            if (!prev || prev.id !== data.roomId) return prev;
            return { ...prev, messages: dedupeMessages([...prev.messages, message]) };
          });
          return;
        }
        if (t === 'room:gift') {
          sfx.gift();
          const giftEvent = data.giftEvent as GiftEventPayload;
          const message = data.message as LiveRoom['messages'][number] | undefined;
          setActiveRoom((prev) => {
            if (!prev || prev.id !== data.roomId) return prev;
            return {
              ...prev,
              messages: message ? dedupeMessages([...prev.messages, message]) : prev.messages,
              ...(typeof data.trophyTotal === 'string' ? { trophyTotal: data.trophyTotal } : {}),
              ...(typeof data.rocketProgress === 'number' ? { rocketProgress: data.rocketProgress } : {}),
              ...(data.seatSupport && typeof data.seatSupport === 'object'
                ? { seatSupport: data.seatSupport as Record<string, string> }
                : {}),
              ...(Array.isArray(data.supporters)
                ? { supporters: data.supporters as Array<{ uid: string; displayName: string; total: string }> }
                : {}),
            };
          });
          if (giftEvent) {
            setActiveGiftEvent(giftEvent);
            const isVideo = Boolean(giftEvent.gift?.videoUrl);
            const durMs = isVideo
              ? Math.min(10000, Math.max(2000, Number(giftEvent.durationMs) || 8000))
              : 3000;
            window.setTimeout(() => {
              setActiveGiftEvent((curr) => (curr?.id === giftEvent.id ? null : curr));
            }, durMs);
          }
          return;
        }
        if (t === 'room:rocket:launch') {
          sfx.win();
          const senderName = String(data.senderName || 'بطل طفران');
          const at = Date.now();
          setRocketLaunchEvent({ senderName, at });
          setActiveRoom((prev) => {
            if (!prev || prev.id !== data.roomId) return prev;
            return { ...prev, rocketProgress: 0 };
          });
          window.setTimeout(() => {
            setRocketLaunchEvent((curr) => (curr && curr.at === at ? null : curr));
          }, 4800);
          return;
        }
        if (t === 'error') {
          setRoomError(String(data.message || 'حدث خطأ'));
          window.setTimeout(() => setRoomError(null), 4000);
          return;
        }

        // Perfect Negotiation Signaling (Glare-safe + ICE Queue!)
        if (t === 'webrtc:offer') {
          const fromPeerId = String(data.fromPeerId || '');
          if (!fromPeerId || fromPeerId === myPeerIdRef.current || !data.sdp) return;
          const entry = ensurePeer(fromPeerId, false);
          const polite = myPeerIdRef.current < fromPeerId;
          const desc = new RTCSessionDescription(data.sdp as RTCSessionDescriptionInit);
          const offerCollision = entry.makingOffer || entry.pc.signalingState !== 'stable';
          entry.ignoreOffer = !polite && offerCollision;
          if (entry.ignoreOffer) return;

          try {
            if (offerCollision) {
              await entry.pc.setLocalDescription({ type: 'rollback' });
            }
            await entry.pc.setRemoteDescription(desc);
            await flushPendingIce(entry);
            // Reuse the audio transceiver created by setRemoteDescription and force sendrecv!
            const audioTr =
              entry.pc.getTransceivers().find((tr) => tr.receiver.track?.kind === 'audio' || tr.sender.track?.kind === 'audio') ||
              entry.pc.getTransceivers()[0];
            if (audioTr) {
              audioTr.direction = 'sendrecv';
              entry.audioSender = audioTr.sender;
              if (outgoingTrackRef.current && outgoingTrackRef.current.readyState === 'live') {
                await audioTr.sender.replaceTrack(outgoingTrackRef.current).catch(() => {});
              }
            }
            const answer = await entry.pc.createAnswer();
            await entry.pc.setLocalDescription(answer);
            sendWs({
              type: 'webrtc:answer',
              targetPeerId: fromPeerId,
              sdp: entry.pc.localDescription,
            });
          } catch {
            // Ignore transient collision error
          }
          return;
        }
        if (t === 'webrtc:answer') {
          const fromPeerId = String(data.fromPeerId || '');
          const entry = peersRef.current.get(fromPeerId);
          if (!entry || !data.sdp) return;
          try {
            if (entry.pc.signalingState === 'have-local-offer') {
              await entry.pc.setRemoteDescription(new RTCSessionDescription(data.sdp as RTCSessionDescriptionInit));
              await flushPendingIce(entry);
            }
          } catch {
            // Ignore stale answer
          }
          return;
        }
        if (t === 'webrtc:ice-candidate') {
          const fromPeerId = String(data.fromPeerId || '');
          const candidate = data.candidate as RTCIceCandidateInit | undefined;
          if (!fromPeerId || !candidate) return;
          const entry = ensurePeer(fromPeerId, false);
          if (entry.ignoreOffer) return;
          if (entry.pc.remoteDescription && entry.pc.remoteDescription.type) {
            try {
              await entry.pc.addIceCandidate(new RTCIceCandidate(candidate));
            } catch {
              // ignore bad candidate
            }
          } else {
            entry.pendingIce.push(candidate);
          }
          return;
        }
        // WebSocket live PCM voice relay fallback (only plays when peer isn't directly connected via WebRTC)
        if (t === 'room:audio:chunk') {
          if (roomAudioMutedRef.current) return;
          const fromPeerId = String(data.fromPeerId || '');
          const pcmB64 = typeof data.pcm === 'string' ? data.pcm : '';
          if (!fromPeerId || fromPeerId === myPeerIdRef.current || !pcmB64) return;
          const peerEntry = peersRef.current.get(fromPeerId);
          if (
            peerEntry &&
            (peerEntry.pc.iceConnectionState === 'connected' ||
              peerEntry.pc.iceConnectionState === 'completed' ||
              peerEntry.pc.connectionState === 'connected')
          ) {
            return;
          }
          try {
            const AudioCtor =
              window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            if (!AudioCtor) return;
            if (!pcmPlayCtxRef.current || pcmPlayCtxRef.current.state === 'closed') {
              pcmPlayCtxRef.current = new AudioCtor();
            }
            const ctx = pcmPlayCtxRef.current;
            if (ctx.state === 'suspended') {
              ctx.resume().catch(() => setAudioBlocked(true));
              return;
            }
            const sr = Math.min(48000, Math.max(8000, Number(data.sampleRate) || 16000));
            const bin = atob(pcmB64);
            const len = Math.floor(bin.length / 2);
            if (len === 0) return;
            const buf = ctx.createBuffer(1, len, sr);
            const ch = buf.getChannelData(0);
            const vol = Math.max(0, Math.min(1, roomVolumeRef.current));
            for (let i = 0; i < len; i += 1) {
              const lo = bin.charCodeAt(i * 2);
              const hi = bin.charCodeAt(i * 2 + 1);
              let sample = (hi << 8) | lo;
              if (sample >= 0x8000) sample -= 0x10000;
              ch[i] = (sample / 32768) * vol;
            }
            const src = ctx.createBufferSource();
            src.buffer = buf;
            src.connect(ctx.destination);
            const now = ctx.currentTime;
            const prevEnd = pcmNextTimeRef.current.get(fromPeerId) || 0;
            const startAt = prevEnd > now && prevEnd - now < 0.6 ? prevEnd : now + 0.02;
            src.start(startAt);
            pcmNextTimeRef.current.set(fromPeerId, startAt + buf.duration);
          } catch {
            // ignore malformed frame
          }
          return;
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!disposed) {
          if (lastRoomCredsRef.current) setVoiceStatus('reconnecting');
          reconnectTimer = window.setTimeout(connect, 2000);
        }
      };
    };

    connect();

    // Auto-reconnect promptly when phone network returns online
    const handleOnline = () => {
      if (!wsRef.current || wsRef.current.readyState === WebSocket.CLOSED) {
        connect();
      } else if (activeRoomRef.current) {
        reconnectVoice();
      }
    };
    const handleUnlockGesture = () => {
      if (activeRoomRef.current) {
        void unlockRoomAudio();
      }
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('pointerdown', handleUnlockGesture, { passive: true });
    window.addEventListener('touchstart', handleUnlockGesture, { passive: true });

    return () => {
      disposed = true;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('pointerdown', handleUnlockGesture);
      window.removeEventListener('touchstart', handleUnlockGesture);
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      stopLocalAudio();
      cleanupAllPeers();
      wsRef.current?.close();
    };
  }, [cleanupAllPeers, cleanupPeer, ensurePeer, flushPendingIce, reconnectVoice, sendOfferToPeer, sendWs, showEntrance, stopLocalAudio, unlockRoomAudio]);

  useEffect(() => {
    if (!profile) return;
    if (wsConnected) {
      sendWs({
        type: 'identity',
        userId: profile.uid,
        tafranId: profile.tafranId,
        displayName: profile.displayName,
        avatarUrl: profile.avatarUrl,
        vipLevel: profile.vipLevel,
        level: profile.level,
        frameId: profile.frameId,
        entranceId: profile.entranceId,
      });
    }
    setActiveRoom((curr) => {
      if (!curr) return curr;
      let changed = false;
      const nextMembers = curr.members.map((m) => {
        if (m.userId !== profile.uid) return m;
        if (
          (profile.avatarUrl && m.avatarUrl !== profile.avatarUrl) ||
          m.displayName !== profile.displayName ||
          m.frameId !== profile.frameId ||
          m.vipLevel !== profile.vipLevel
        ) {
          changed = true;
          return {
            ...m,
            avatarUrl: profile.avatarUrl || m.avatarUrl,
            displayName: profile.displayName || m.displayName,
            frameId: profile.frameId || m.frameId,
            vipLevel: profile.vipLevel ?? m.vipLevel,
          };
        }
        return m;
      });
      const nextSeats = curr.seats.map((s) => {
        if (s.userId !== profile.uid) return s;
        if (
          (profile.avatarUrl && s.avatarUrl !== profile.avatarUrl) ||
          s.displayName !== profile.displayName ||
          s.frameId !== profile.frameId ||
          s.vipLevel !== profile.vipLevel
        ) {
          changed = true;
          return {
            ...s,
            avatarUrl: profile.avatarUrl || s.avatarUrl,
            displayName: profile.displayName || s.displayName,
            frameId: profile.frameId || s.frameId,
            vipLevel: profile.vipLevel ?? s.vipLevel,
          };
        }
        return s;
      });
      return changed ? { ...curr, members: nextMembers, seats: nextSeats } : curr;
    });
  }, [profile, sendWs, wsConnected]);

  // Toggle Microphone with hardware Echo Cancellation, Noise Suppression, live meter & instant replaceTrack!
  const toggleMic = useCallback(async () => {
    setMicError(null);
    await unlockRoomAudio();

    if (micEnabledRef.current) {
      stopLocalAudio();
      sfx.micOff();
      sendWs({ type: 'room:mic:state', isMuted: true, isSpeaking: false });
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicError('متصفحك لا يدعم الميكروفون أو أن الصفحة لا تعمل عبر HTTPS.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
        video: false,
      });

      rawMicStreamRef.current = stream;

      // Setup lightweight speaking meter (independent of FX so iOS Safari never silences voice!)
      const AudioCtor =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtor) {
        try {
          const mCtx = new AudioCtor();
          if (mCtx.state === 'suspended') await mCtx.resume().catch(() => {});
          meterCtxRef.current = mCtx;
          const mSrc = mCtx.createMediaStreamSource(stream);
          const analyser = mCtx.createAnalyser();
          analyser.fftSize = 256;
          mSrc.connect(analyser);
          const buffer = new Uint8Array(analyser.frequencyBinCount);
          let prevSpeaking = false;
          speakingTimerRef.current = window.setInterval(() => {
            analyser.getByteFrequencyData(buffer);
            const avg = buffer.reduce((a, b) => a + b, 0) / buffer.length;
            const levelPct = Math.min(100, Math.round(avg * 2.1));
            setLocalMicLevel(levelPct);
            const speaking = avg > 14;
            if (speaking !== prevSpeaking) {
              prevSpeaking = speaking;
              sendWs({ type: 'room:mic:state', isSpeaking: speaking, isMuted: false, voiceEffect: voiceEffectRef.current });
            }
          }, 180);
        } catch {
          // Speaking meter optional; audio track still transmits!
        }
      }

      const outgoingTrack = await buildOutgoingTrackForMode(voiceEffectRef.current, echoLevelRef.current);
      if (outgoingTrack) {
        outgoingTrack.enabled = true;
        await pushTrackToAllPeers(outgoingTrack);
      }

      // Ensure every member currently in the room has a live sendrecv peer connection receiving our voice!
      const currRoom = activeRoomRef.current;
      if (currRoom) {
        for (const member of currRoom.members) {
          if (member.peerId && member.peerId !== myPeerIdRef.current) {
            const existing = peersRef.current.get(member.peerId);
            if (!existing) {
              ensurePeer(member.peerId, true);
              void sendOfferToPeer(member.peerId);
            } else if (
              existing.pc.iceConnectionState === 'failed' ||
              existing.pc.iceConnectionState === 'disconnected' ||
              existing.pc.connectionState === 'failed'
            ) {
              void sendOfferToPeer(member.peerId, true);
            }
          }
        }
      }

      // Start lightweight WebSocket PCM relay capture (streams ONLY when any peer lacks a live WebRTC connection)
      if (AudioCtor) {
        try {
          const capCtx = new AudioCtor({ sampleRate: 16000 });
          if (capCtx.state === 'suspended') await capCtx.resume().catch(() => {});
          pcmCapCtxRef.current = capCtx;
          const capSrc = capCtx.createMediaStreamSource(stream);
          const proc = capCtx.createScriptProcessor(2048, 1, 1);
          const silenceGain = capCtx.createGain();
          silenceGain.gain.value = 0;
          pcmCapProcRef.current = proc;
          proc.onaudioprocess = (ev) => {
            if (!micEnabledRef.current || !activeRoomRef.current) return;
            const ws = wsRef.current;
            if (!ws || ws.readyState !== WebSocket.OPEN) return;
            // Check if at least one peer in the room does NOT have a live WebRTC ICE connection
            const otherMembers = activeRoomRef.current.members.filter((m) => m.peerId && m.peerId !== myPeerIdRef.current);
            if (otherMembers.length === 0) return;
            const needsRelay = otherMembers.some((m) => {
              const pe = peersRef.current.get(m.peerId);
              if (!pe) return true;
              const ice = pe.pc.iceConnectionState;
              const cs = pe.pc.connectionState;
              return ice !== 'connected' && ice !== 'completed' && cs !== 'connected';
            });
            if (!needsRelay) return;
            const input = ev.inputBuffer.getChannelData(0);
            const bytes = new Uint8Array(input.length * 2);
            let maxAmp = 0;
            for (let i = 0; i < input.length; i += 1) {
              const s = Math.max(-1, Math.min(1, input[i]));
              if (Math.abs(s) > maxAmp) maxAmp = Math.abs(s);
              const val = s < 0 ? s * 0x8000 : s * 0x7fff;
              const int16 = val | 0;
              bytes[i * 2] = int16 & 0xff;
              bytes[i * 2 + 1] = (int16 >> 8) & 0xff;
            }
            if (maxAmp < 0.008) return; // voice activity gate saves bandwidth
            let binary = '';
            for (let i = 0; i < bytes.length; i += 1) {
              binary += String.fromCharCode(bytes[i]);
            }
            sendWs({
              type: 'room:audio:chunk',
              sampleRate: capCtx.sampleRate,
              pcm: btoa(binary),
            });
          };
          capSrc.connect(proc);
          proc.connect(silenceGain);
          silenceGain.connect(capCtx.destination);
        } catch {
          // Optional NAT fallback; WebRTC still operates
        }
      }

      setMicEnabled(true);
      try {
        localStorage.setItem('tafran_mic_granted', '1');
      } catch {
        // ignore storage errors
      }
      sfx.micOn();
      sendWs({ type: 'room:mic:state', isMuted: false, isSpeaking: false, voiceEffect: voiceEffectRef.current });
    } catch (err) {
      const msg =
        err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')
          ? 'تم رفض إذن الميكروفون. فعّل إذن الميكروفون من المتصفح ثم اضغط زر المايك مجدداً.'
          : err instanceof DOMException && err.name === 'NotFoundError'
            ? 'لم يتم العثور على ميكروفون في هذا الجهاز.'
            : 'تعذر تشغيل الميكروفون. تأكد من الأذونات واتصال HTTPS.';
      setMicError(msg);
      setMicEnabled(false);
    }
  }, [buildOutgoingTrackForMode, ensurePeer, pushTrackToAllPeers, sendOfferToPeer, sendWs, stopLocalAudio, unlockRoomAudio]);

  const joinRoom = useCallback(
    (roomId: string, password?: string) => {
      sfx.tap();
      void unlockRoomAudio();
      // Switching directly between rooms: clean old peers & PCM timing while keeping unlocked AudioContext alive
      if (activeRoomRef.current && activeRoomRef.current.id !== roomId) {
        cleanupAllPeers();
        pcmNextTimeRef.current.clear();
      }
      lastRoomCredsRef.current = { roomId, password };
      setVoiceStatus('connecting');
      sendWs({ type: 'room:join', roomId, ...(password ? { password } : {}) });
    },
    [cleanupAllPeers, sendWs, unlockRoomAudio],
  );

  const leaveRoom = useCallback(() => {
    lastRoomCredsRef.current = null;
    stopLocalAudio();
    cleanupAllPeers();
    sendWs({ type: 'room:leave' });
    setCarromMatch(null);
    setActiveRoom(null);
    setVoiceStatus('idle');
  }, [cleanupAllPeers, sendWs, stopLocalAudio]);

  const sendVideoSignal = useCallback(
    (payload: Record<string, unknown>) => {
      sendWs(payload);
    },
    [sendWs],
  );

  const sendCarromAction = useCallback(
    (payload: Record<string, unknown>) => {
      sendWs(payload);
    },
    [sendWs],
  );

  const createRoom = useCallback(
    (payload: {
      title: string;
      description: string;
      category: RoomSummary['category'];
      theme: RoomSummary['theme'];
      customImageUrl?: string;
      seatCount: number;
      isPrivate: boolean;
      password?: string;
    }) => {
      sfx.tap();
      void unlockRoomAudio();
      sendWs({ type: 'room:create', ...payload });
    },
    [sendWs, unlockRoomAudio],
  );

  return {
    wsConnected,
    peerId,
    onlineCount,
    roomSummaries,
    activeRoom,
    micEnabled,
    localMicLevel,
    voiceStatus,
    connectedPeersCount,
    audioBlocked,
    roomAudioMuted,
    roomVolume,
    toggleRoomMute,
    setRoomVolume,
    unlockRoomAudio,
    reconnectVoice,
    voiceEffect,
    echoLevel,
    monitorSelf,
    setVoiceEffect,
    setEchoLevel,
    toggleMonitorSelf,
    micError,
    roomError,
    passwordPromptRoom,
    setPasswordPromptRoom,
    activeGiftEvent,
    dismissGiftEvent: useCallback(() => setActiveGiftEvent(null), []),
    activeEntranceEvent,
    rocketLaunchEvent,
    greedyState,
    greedyClockOffset,
    greedyLatestResult,
    carromMatch,
    sendVideoSignal,
    sendCarromAction,
    syncGreedyState: () => sendWs({ type: 'greedy-cat:sync' }),
    joinRoom,
    leaveRoom,
    createRoom,
    toggleMic,
    sendChat: (text: string, extra?: { imageUrl?: string; sticker?: string }) =>
      sendWs({ type: 'room:chat', text, ...(extra || {}) }),
    setActiveRoomDirect: (room: LiveRoom) => setActiveRoom(room),
    updateRoomImage: (customImageUrl: string) => sendWs({ type: 'room:update-image', customImageUrl }),
    setRoomNowPlaying: (nowPlaying: string) => sendWs({ type: 'room:music:state', nowPlaying }),
    requestMic: () => sendWs({ type: 'room:seat:request' }),
    takeSeat: (seatIndex: number) => sendWs({ type: 'room:seat:take', seatIndex }),
    leaveSeat: () => {
      stopLocalAudio();
      sendWs({ type: 'room:seat:leave' });
    },
    acceptMic: (targetUserId: string) => sendWs({ type: 'room:seat:accept', targetUserId }),
    rejectMic: (targetUserId: string) => sendWs({ type: 'room:seat:reject', targetUserId }),
    toggleSeatLock: (seatIndex: number) => sendWs({ type: 'room:seat:lock', seatIndex }),
    muteUser: (targetUserId: string, isMuted?: boolean) => sendWs({ type: 'room:seat:mute', targetUserId, isMuted }),
    kickUser: (targetUserId: string, banFromRoom = false, kickFromRoom = false) =>
      sendWs({ type: 'room:seat:kick', targetUserId, banFromRoom, kickFromRoom: kickFromRoom || banFromRoom }),
    assignMod: (targetUserId: string, role: 'mod' | 'co-owner', action: 'assign' | 'remove' = 'assign') =>
      sendWs({ type: 'room:mod:assign', targetUserId, role, action }),
  };
}
