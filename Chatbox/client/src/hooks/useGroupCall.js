import { useState, useEffect, useRef, useCallback } from "react";
import toast from "react-hot-toast";
import { soundFx } from "../utils/soundEffects";

const ICE_CONFIG = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};

export function useGroupCall({ socket, roomCode, userId, userName }) {
  const [participants, setParticipants] = useState([]);
  const [inCall, setInCall] = useState(false);
  const [callType, setCallType] = useState("voice"); // "voice" | "video"
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [listenerOnly, setListenerOnly] = useState(false);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStreams, setRemoteStreams] = useState({}); // { [socketId]: MediaStream }
  const [speakingMap, setSpeakingMap] = useState({}); // { [socketId]: boolean }
  const [callDuration, setCallDuration] = useState(0);

  const pcsRef = useRef(new Map()); // socketId -> RTCPeerConnection
  const pendingIceRef = useRef(new Map()); // socketId -> RTCIceCandidateInit[]
  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const inCallRef = useRef(false);
  const audioCtxRef = useRef(null);
  const analysersRef = useRef(new Map()); // socketId -> { analyser, data }

  useEffect(() => {
    inCallRef.current = inCall;
  }, [inCall]);

  // Call duration timer
  useEffect(() => {
    if (!inCall) {
      setCallDuration(0);
      return;
    }
    const start = Date.now();
    const timer = setInterval(() => {
      setCallDuration(Math.floor((Date.now() - start) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [inCall]);

  // Setup Web Audio speaking detection for a stream
  const attachAnalyser = useCallback((id, stream) => {
    if (!stream || stream.getAudioTracks().length === 0) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") ctx.resume().catch(() => {});

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      analysersRef.current.set(id, { analyser, data, source });
    } catch {
      // Ignore audio context restrictions
    }
  }, []);

  // Poll speaking levels
  useEffect(() => {
    if (!inCall) {
      setSpeakingMap({});
      return;
    }
    const interval = setInterval(() => {
      const next = {};
      for (const [id, item] of analysersRef.current.entries()) {
        item.analyser.getByteFrequencyData(item.data);
        let sum = 0;
        for (let i = 0; i < item.data.length; i++) sum += item.data[i];
        const avg = sum / item.data.length;
        next[id] = avg > 14;
      }
      setSpeakingMap(next);
    }, 180);
    return () => clearInterval(interval);
  }, [inCall]);

  const closePeer = useCallback((targetSocketId) => {
    const pc = pcsRef.current.get(targetSocketId);
    if (pc) {
      try {
        pc.ontrack = null;
        pc.onicecandidate = null;
        pc.onconnectionstatechange = null;
        pc.close();
      } catch {
        // ignore
      }
      pcsRef.current.delete(targetSocketId);
    }
    pendingIceRef.current.delete(targetSocketId);
    analysersRef.current.delete(targetSocketId);
    setRemoteStreams((prev) => {
      if (!prev[targetSocketId]) return prev;
      const copy = { ...prev };
      delete copy[targetSocketId];
      return copy;
    });
  }, []);

  const cleanupAllMedia = useCallback(() => {
    for (const id of Array.from(pcsRef.current.keys())) {
      closePeer(id);
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    analysersRef.current.clear();
    setLocalStream(null);
    setRemoteStreams({});
    setSpeakingMap({});
    setScreenSharing(false);
    setListenerOnly(false);
  }, [closePeer]);

  const createPeerConnection = useCallback(
    (targetSocketId) => {
      if (pcsRef.current.has(targetSocketId)) {
        return pcsRef.current.get(targetSocketId);
      }

      const pc = new RTCPeerConnection(ICE_CONFIG);

      // Add local tracks if present
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current);
        });
      }

      pc.onicecandidate = (event) => {
        if (event.candidate && socket) {
          socket.emit("call_signal", {
            targetSocketId,
            roomCode,
            fromUserId: userId,
            fromUserName: userName,
            signal: { type: "candidate", candidate: event.candidate },
          });
        }
      };

      pc.ontrack = (event) => {
        const [stream] = event.streams;
        if (stream) {
          setRemoteStreams((prev) => ({ ...prev, [targetSocketId]: stream }));
          attachAnalyser(targetSocketId, stream);
        } else {
          setRemoteStreams((prev) => {
            const existing = prev[targetSocketId] || new MediaStream();
            existing.addTrack(event.track);
            attachAnalyser(targetSocketId, existing);
            return { ...prev, [targetSocketId]: existing };
          });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed" || pc.connectionState === "closed") {
          closePeer(targetSocketId);
        }
      };

      pcsRef.current.set(targetSocketId, pc);
      return pc;
    },
    [socket, roomCode, userId, userName, attachAnalyser, closePeer]
  );

  const sendOfferTo = useCallback(
    async (targetSocketId) => {
      if (!socket || !targetSocketId) return;
      const pc = createPeerConnection(targetSocketId);
      try {
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
        });
        await pc.setLocalDescription(offer);
        socket.emit("call_signal", {
          targetSocketId,
          roomCode,
          fromUserId: userId,
          fromUserName: userName,
          signal: { type: "offer", sdp: pc.localDescription },
        });
      } catch (err) {
        console.warn("Failed to create WebRTC offer:", err);
      }
    },
    [socket, roomCode, userId, userName, createPeerConnection]
  );

  // Socket event listeners for group call
  useEffect(() => {
    if (!socket) return;

    const handleParticipants = ({ roomCode: rc, participants: list }) => {
      if (String(rc) !== String(roomCode)) return;
      setParticipants(list || []);
    };

    const handleUserJoined = ({ roomCode: rc, participant }) => {
      if (String(rc) !== String(roomCode)) return;
      if (inCallRef.current && participant?.socketId !== socket.id) {
        soundFx.playPop();
      }
    };

    const handleUserLeft = ({ socketId: leftId, roomCode: rc }) => {
      if (String(rc) !== String(roomCode)) return;
      closePeer(leftId);
    };

    const handleSignal = async ({ fromSocketId, signal }) => {
      if (!inCallRef.current || !fromSocketId || !signal) return;
      const pc = createPeerConnection(fromSocketId);

      try {
        if (signal.type === "offer") {
          await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
          const queued = pendingIceRef.current.get(fromSocketId) || [];
          for (const cand of queued) {
            await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
          }
          pendingIceRef.current.delete(fromSocketId);

          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socket.emit("call_signal", {
            targetSocketId: fromSocketId,
            roomCode,
            fromUserId: userId,
            fromUserName: userName,
            signal: { type: "answer", sdp: pc.localDescription },
          });
        } else if (signal.type === "answer") {
          await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
          const queued = pendingIceRef.current.get(fromSocketId) || [];
          for (const cand of queued) {
            await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
          }
          pendingIceRef.current.delete(fromSocketId);
        } else if (signal.type === "candidate" && signal.candidate) {
          if (pc.remoteDescription && pc.remoteDescription.type) {
            await pc.addIceCandidate(new RTCIceCandidate(signal.candidate)).catch(() => {});
          } else {
            const list = pendingIceRef.current.get(fromSocketId) || [];
            list.push(signal.candidate);
            pendingIceRef.current.set(fromSocketId, list);
          }
        }
      } catch (err) {
        console.warn("WebRTC signal error:", err);
      }
    };

    socket.on("call_participants", handleParticipants);
    socket.on("call_user_joined", handleUserJoined);
    socket.on("call_user_left", handleUserLeft);
    socket.on("call_signal", handleSignal);

    return () => {
      socket.off("call_participants", handleParticipants);
      socket.off("call_user_joined", handleUserJoined);
      socket.off("call_user_left", handleUserLeft);
      socket.off("call_signal", handleSignal);
    };
  }, [socket, roomCode, userId, userName, createPeerConnection, closePeer]);

  // Leave call on unmount or room change
  useEffect(() => {
    return () => {
      if (inCallRef.current && socket) {
        socket.emit("call_leave", { roomCode });
      }
      cleanupAllMedia();
      setInCall(false);
    };
  }, [roomCode, socket, cleanupAllMedia]);

  const joinCall = useCallback(
    async (requestedType = "voice", { announceInChat = false } = {}) => {
      if (!socket || !roomCode || !userId) return;
      if (inCallRef.current) {
        toast("You are already in the call", { icon: "🎧" });
        return;
      }

      let stream = null;
      let hasAudio = false;
      let hasVideo = false;
      let isListener = false;

      if (navigator.mediaDevices?.getUserMedia) {
        if (requestedType === "video") {
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              audio: { echoCancellation: true, noiseSuppression: true },
              video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
            });
            hasAudio = stream.getAudioTracks().length > 0;
            hasVideo = stream.getVideoTracks().length > 0;
          } catch {
            // Fallback to voice-only if camera unavailable
            try {
              stream = await navigator.mediaDevices.getUserMedia({
                audio: { echoCancellation: true, noiseSuppression: true },
              });
              hasAudio = stream.getAudioTracks().length > 0;
              toast("Camera unavailable — joined with voice only", { icon: "🎙️" });
            } catch {
              isListener = true;
              toast("Mic/Camera unavailable — joined in Listener Mode", { icon: "🎧" });
            }
          }
        } else {
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              audio: { echoCancellation: true, noiseSuppression: true },
            });
            hasAudio = stream.getAudioTracks().length > 0;
          } catch {
            isListener = true;
            toast("Mic unavailable — joined in Listener Mode", { icon: "🎧" });
          }
        }
      } else {
        isListener = true;
        toast("Media devices unavailable — joined in Listener Mode", { icon: "🎧" });
      }

      localStreamRef.current = stream;
      setLocalStream(stream);
      setCallType(hasVideo ? "video" : requestedType);
      setAudioEnabled(hasAudio);
      setVideoEnabled(hasVideo);
      setListenerOnly(isListener);
      setInCall(true);
      inCallRef.current = true;

      if (stream && socket.id) {
        attachAnalyser(socket.id, stream);
      }

      soundFx.playPop();

      socket.emit(
        "call_join",
        {
          roomCode,
          userId,
          userName,
          callType: requestedType,
          audioEnabled: hasAudio,
          videoEnabled: hasVideo,
          listenerOnly: isListener,
        },
        async (ack) => {
          if (ack?.status === "ok" && Array.isArray(ack.participants)) {
            setParticipants(ack.participants);
            for (const p of ack.participants) {
              if (p.socketId !== socket.id) {
                await sendOfferTo(p.socketId);
              }
            }
          }
        }
      );

      if (announceInChat) {
        socket.emit("call_invite_chat", {
          roomCode,
          userId,
          userName,
          callType: requestedType,
        });
      }
    },
    [socket, roomCode, userId, userName, attachAnalyser, sendOfferTo]
  );

  const leaveCall = useCallback(() => {
    if (socket && roomCode) {
      socket.emit("call_leave", { roomCode });
    }
    cleanupAllMedia();
    setInCall(false);
    inCallRef.current = false;
    toast("Left group call", { icon: "📞", duration: 1500 });
  }, [socket, roomCode, cleanupAllMedia]);

  const toggleAudio = useCallback(async () => {
    if (!inCallRef.current) return;
    if (localStreamRef.current && localStreamRef.current.getAudioTracks().length > 0) {
      const next = !audioEnabled;
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = next;
      });
      setAudioEnabled(next);
      socket?.emit("call_media_state", { roomCode, audioEnabled: next });
    } else {
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const track = audioStream.getAudioTracks()[0];
        if (!localStreamRef.current) {
          localStreamRef.current = new MediaStream([track]);
        } else {
          localStreamRef.current.addTrack(track);
        }
        setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
        setAudioEnabled(true);
        setListenerOnly(false);
        if (socket?.id) attachAnalyser(socket.id, localStreamRef.current);

        for (const [peerId, pc] of pcsRef.current.entries()) {
          pc.addTrack(track, localStreamRef.current);
          await sendOfferTo(peerId);
        }
        socket?.emit("call_media_state", { roomCode, audioEnabled: true, listenerOnly: false });
      } catch {
        toast.error("Cannot access microphone");
      }
    }
  }, [audioEnabled, socket, roomCode, attachAnalyser, sendOfferTo]);

  const toggleVideo = useCallback(async () => {
    if (!inCallRef.current) return;
    const existingVideo = localStreamRef.current?.getVideoTracks()?.[0];
    if (existingVideo) {
      const next = !videoEnabled;
      existingVideo.enabled = next;
      setVideoEnabled(next);
      socket?.emit("call_media_state", {
        roomCode,
        videoEnabled: next,
        callType: next ? "video" : callType,
      });
    } else {
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
        });
        const track = camStream.getVideoTracks()[0];
        if (!localStreamRef.current) {
          localStreamRef.current = new MediaStream([track]);
        } else {
          localStreamRef.current.addTrack(track);
        }
        setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
        setVideoEnabled(true);
        setCallType("video");

        for (const [peerId, pc] of pcsRef.current.entries()) {
          pc.addTrack(track, localStreamRef.current);
          await sendOfferTo(peerId);
        }
        socket?.emit("call_media_state", {
          roomCode,
          videoEnabled: true,
          callType: "video",
        });
      } catch {
        toast.error("Camera not available or permission denied");
      }
    }
  }, [videoEnabled, callType, socket, roomCode, sendOfferTo]);

  const toggleScreenShare = useCallback(async () => {
    if (!inCallRef.current) return;
    if (screenSharing) {
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
        screenStreamRef.current = null;
      }
      const camTrack = localStreamRef.current?.getVideoTracks()?.[0] || null;
      for (const pc of pcsRef.current.values()) {
        const sender = pc.getSenders().find((s) => s.track?.kind === "video");
        if (sender) {
          await sender.replaceTrack(camTrack).catch(() => {});
        }
      }
      setScreenSharing(false);
      socket?.emit("call_media_state", { roomCode, screenSharing: false });
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const screenTrack = displayStream.getVideoTracks()[0];
      screenStreamRef.current = displayStream;

      for (const [peerId, pc] of pcsRef.current.entries()) {
        const sender = pc.getSenders().find((s) => s.track?.kind === "video");
        if (sender) {
          await sender.replaceTrack(screenTrack);
        } else {
          pc.addTrack(screenTrack, displayStream);
          await sendOfferTo(peerId);
        }
      }

      screenTrack.onended = () => {
        setScreenSharing(false);
        const camTrack = localStreamRef.current?.getVideoTracks()?.[0] || null;
        for (const pc of pcsRef.current.values()) {
          const sender = pc.getSenders().find((s) => s.track?.kind === "video");
          if (sender) sender.replaceTrack(camTrack).catch(() => {});
        }
        socket?.emit("call_media_state", { roomCode, screenSharing: false });
      };

      setScreenSharing(true);
      socket?.emit("call_media_state", { roomCode, screenSharing: true, callType: "video" });
    } catch {
      // User cancelled screen picker
    }
  }, [screenSharing, socket, roomCode, sendOfferTo]);

  const postCallInviteToChat = useCallback(
    (type = callType) => {
      if (!socket || !roomCode) return;
      socket.emit("call_invite_chat", {
        roomCode,
        userId,
        userName,
        callType: type,
      });
      toast.success("Call invite posted to chat!", { icon: "📢", duration: 1500 });
    },
    [socket, roomCode, userId, userName, callType]
  );

  return {
    participants,
    inCall,
    callType,
    audioEnabled,
    videoEnabled,
    screenSharing,
    deafened,
    setDeafened,
    listenerOnly,
    localStream,
    remoteStreams,
    speakingMap,
    callDuration,
    joinCall,
    leaveCall,
    toggleAudio,
    toggleVideo,
    toggleScreenShare,
    postCallInviteToChat,
  };
}
