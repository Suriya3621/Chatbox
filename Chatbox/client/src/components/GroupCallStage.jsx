import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FiMic,
  FiMicOff,
  FiVideo,
  FiVideoOff,
  FiPhoneOff,
  FiPhoneCall,
  FiMonitor,
  FiVolume2,
  FiVolumeX,
  FiMaximize2,
  FiMinimize2,
  FiLayout,
  FiShare2,
  FiHeadphones,
} from "react-icons/fi";

function formatDuration(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function RemoteAudioPlayer({ stream, deafened }) {
  const audioRef = useRef(null);
  useEffect(() => {
    if (audioRef.current && stream) {
      audioRef.current.srcObject = stream;
    }
  }, [stream]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = Boolean(deafened);
    }
  }, [deafened]);

  return <audio ref={audioRef} autoPlay playsInline className="hidden" />;
}

function ParticipantTile({
  participant,
  isLocal,
  stream,
  isSpeaking,
  isPinned,
  onTogglePin,
  compact = false,
}) {
  const videoRef = useRef(null);
  const hasActiveVideo =
    stream &&
    stream.getVideoTracks().some((t) => t.readyState === "live" && t.enabled) &&
    (participant.videoEnabled || participant.screenSharing);

  useEffect(() => {
    if (videoRef.current && stream && hasActiveVideo) {
      videoRef.current.srcObject = stream;
    }
  }, [stream, hasActiveVideo]);

  return (
    <motion.div
      layout
      onClick={() => onTogglePin(participant.socketId)}
      className={`relative overflow-hidden rounded-2xl border transition-all cursor-pointer select-none group ${
        isPinned ? "col-span-full sm:col-span-2 row-span-2" : ""
      } ${
        isSpeaking
          ? "border-emerald-400/80 shadow-[0_0_20px_rgba(52,211,153,0.35)] bg-slate-900/90"
          : "border-white/10 bg-slate-900/80 hover:border-violet-400/40"
      } ${compact ? "h-28 sm:h-36" : "min-h-[150px] sm:min-h-[200px]"}`}
    >
      {hasActiveVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal}
          className={`w-full h-full object-cover ${isLocal && !participant.screenSharing ? "scale-x-[-1]" : ""}`}
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-3 bg-gradient-to-br from-slate-900 via-slate-900 to-violet-950/50">
          <div className="relative">
            {isSpeaking && (
              <span className="absolute -inset-2 rounded-full bg-emerald-400/25 animate-ping" />
            )}
            <div
              className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center text-lg sm:text-xl font-extrabold uppercase text-white shadow-lg transition-transform ${
                isSpeaking
                  ? "bg-gradient-to-br from-emerald-500 to-teal-600 scale-105 ring-2 ring-emerald-300"
                  : "bg-gradient-to-br from-violet-600 to-indigo-600"
              }`}
            >
              {participant.userName?.[0] || "?"}
            </div>
          </div>
          {isSpeaking && (
            <div className="flex items-end gap-0.5 h-3">
              {[0, 1, 2, 3].map((i) => (
                <motion.span
                  key={i}
                  animate={{ height: ["30%", "100%", "40%"] }}
                  transition={{ duration: 0.45, repeat: Infinity, delay: i * 0.1 }}
                  className="w-1 bg-emerald-400 rounded-full"
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Top-right status badges */}
      <div className="absolute top-2 right-2 flex items-center gap-1">
        {participant.screenSharing && (
          <span className="px-1.5 py-0.5 rounded-md bg-cyan-500/80 text-[10px] font-bold text-white flex items-center gap-1 backdrop-blur-sm">
            <FiMonitor className="w-3 h-3" /> Screen
          </span>
        )}
        {participant.listenerOnly && (
          <span className="p-1 rounded-md bg-amber-500/80 text-white backdrop-blur-sm" title="Listener only">
            <FiHeadphones className="w-3 h-3" />
          </span>
        )}
        {!participant.audioEnabled && !participant.listenerOnly && (
          <span className="p-1 rounded-md bg-red-500/85 text-white backdrop-blur-sm" title="Muted">
            <FiMicOff className="w-3 h-3" />
          </span>
        )}
      </div>

      {/* Bottom-left Name Tag */}
      <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2">
        <span className="px-2 py-0.5 rounded-lg bg-black/60 backdrop-blur-md text-[11px] font-semibold text-white truncate border border-white/10">
          {participant.userName} {isLocal ? "(You)" : ""}
        </span>
        {isPinned && (
          <span className="px-1.5 py-0.5 rounded bg-violet-600/80 text-[9px] font-bold text-white">
            PINNED
          </span>
        )}
      </div>
    </motion.div>
  );
}

export default function GroupCallStage({
  socketId,
  participants = [],
  inCall,
  audioEnabled,
  videoEnabled,
  screenSharing,
  deafened,
  onToggleDeafen,
  localStream,
  remoteStreams,
  speakingMap,
  callDuration,
  onJoinCall,
  onLeaveCall,
  onToggleAudio,
  onToggleVideo,
  onToggleScreenShare,
  onPostInviteToChat,
}) {
  const [viewMode, setViewMode] = useState("stage"); // "strip" | "stage" | "expanded"
  const [pinnedId, setPinnedId] = useState(null);

  const hasVideoInRoom = participants.some((p) => p.videoEnabled || p.screenSharing || p.callType === "video");

  // Always keep remote audio players mounted while inCall
  const remoteAudioElements = inCall
    ? Object.entries(remoteStreams).map(([id, stream]) => (
        <RemoteAudioPlayer key={`audio-${id}`} stream={stream} deafened={deafened} />
      ))
    : null;

  // 1. Not in call, but call is active in room -> show Join Banner
  if (!inCall && participants.length > 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -12 }}
        className="w-full px-3 sm:px-6 pt-2 z-20"
      >
        <div className="max-w-2xl md:max-w-3xl lg:max-w-4xl xl:max-w-5xl 2xl:max-w-6xl mx-auto p-2.5 sm:p-3 rounded-2xl bg-gradient-to-r from-emerald-950/90 via-slate-900/95 to-violet-950/90 border border-emerald-500/40 shadow-lg shadow-emerald-950/40 backdrop-blur-xl flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="relative flex h-3 w-3 flex-shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500" />
            </span>
            <div className="flex -space-x-2">
              {participants.slice(0, 4).map((p) => (
                <div
                  key={p.socketId}
                  className="w-7 h-7 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 border-2 border-slate-900 flex items-center justify-center text-[10px] font-bold text-white uppercase"
                  title={p.userName}
                >
                  {p.userName?.[0] || "?"}
                </div>
              ))}
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-white truncate">
                Group {hasVideoInRoom ? "Video" : "Voice"} Call Active
              </p>
              <p className="text-[11px] text-emerald-300/90 truncate">
                {participants.length} {participants.length === 1 ? "person" : "people"} in call:{" "}
                {participants.map((p) => p.userName).join(", ")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={() => onJoinCall("voice")}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-600/30 active:scale-95 transition-all cursor-pointer"
            >
              <FiPhoneCall className="w-3.5 h-3.5" />
              <span>Join Voice</span>
            </button>
            <button
              type="button"
              onClick={() => onJoinCall("video")}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold shadow-md shadow-violet-600/30 active:scale-95 transition-all cursor-pointer"
            >
              <FiVideo className="w-3.5 h-3.5" />
              <span>Join Video</span>
            </button>
          </div>
        </div>
      </motion.div>
    );
  }

  if (!inCall) return null;

  const isExpanded = viewMode === "expanded";
  const isStrip = viewMode === "strip";

  return (
    <>
      {remoteAudioElements}
      <AnimatePresence>
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          className={
            isExpanded
              ? "fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-2xl flex flex-col p-3 sm:p-6"
              : "w-full px-3 sm:px-6 pt-2 z-20"
          }
        >
          <div
            className={`${
              isExpanded
                ? "flex-1 flex flex-col max-w-7xl w-full mx-auto min-h-0"
                : "max-w-2xl md:max-w-3xl lg:max-w-4xl xl:max-w-5xl 2xl:max-w-6xl mx-auto"
            } rounded-2xl bg-slate-900/90 border border-violet-500/30 shadow-2xl backdrop-blur-xl overflow-hidden`}
          >
            {/* Header Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2 bg-white/[0.03] border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-xs sm:text-sm font-bold text-white">
                  Group {videoEnabled || hasVideoInRoom ? "Video" : "Voice"} Call
                </span>
                <span className="px-2 py-0.5 rounded-full bg-white/10 text-[11px] font-mono text-emerald-300">
                  {formatDuration(callDuration)}
                </span>
                <span className="text-[11px] text-slate-400 hidden sm:inline">
                  • {participants.length} connected
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onPostInviteToChat()}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/30 text-[11px] font-semibold text-violet-200 transition-all cursor-pointer"
                  title="Post Join Link to Chat"
                >
                  <FiShare2 className="w-3 h-3" />
                  <span className="hidden sm:inline">Invite in Chat</span>
                </button>

                <button
                  type="button"
                  onClick={() => setViewMode(isStrip ? "stage" : "strip")}
                  className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/15 text-slate-300 hover:text-white transition-all cursor-pointer"
                  title={isStrip ? "Show Call Stage" : "Minimize to Strip"}
                >
                  <FiLayout className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setViewMode(isExpanded ? "stage" : "expanded")}
                  className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/15 text-slate-300 hover:text-white transition-all cursor-pointer"
                  title={isExpanded ? "Exit Fullscreen" : "Expand Call"}
                >
                  {isExpanded ? <FiMinimize2 className="w-3.5 h-3.5" /> : <FiMaximize2 className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* Participant Grid (Hidden in Strip mode) */}
            {!isStrip && (
              <div
                className={`p-3 grid gap-2.5 overflow-y-auto ${
                  isExpanded
                    ? "flex-1 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 auto-rows-fr"
                    : participants.length <= 2
                    ? "grid-cols-2 max-h-56"
                    : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 max-h-64"
                }`}
              >
                {participants.map((p) => {
                  const isLocal = p.socketId === socketId;
                  const stream = isLocal ? localStream : remoteStreams[p.socketId];
                  return (
                    <ParticipantTile
                      key={p.socketId}
                      participant={p}
                      isLocal={isLocal}
                      stream={stream}
                      isSpeaking={Boolean(speakingMap[p.socketId])}
                      isPinned={pinnedId === p.socketId}
                      onTogglePin={(id) => setPinnedId((prev) => (prev === id ? null : id))}
                      compact={!isExpanded}
                    />
                  );
                })}
              </div>
            )}

            {/* Strip Mode Avatar Row */}
            {isStrip && (
              <div className="px-3 py-2 flex items-center gap-2 overflow-x-auto scrollbar-hide">
                {participants.map((p) => {
                  const isSpeaking = Boolean(speakingMap[p.socketId]);
                  return (
                    <div
                      key={p.socketId}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs flex-shrink-0 ${
                        isSpeaking
                          ? "bg-emerald-500/20 border-emerald-400/60 text-emerald-200"
                          : "bg-slate-800/70 border-white/10 text-slate-300"
                      }`}
                    >
                      <span className="w-2 h-2 rounded-full bg-emerald-400" />
                      <span className="font-semibold">{p.userName}</span>
                      {!p.audioEnabled && <FiMicOff className="w-3 h-3 text-red-400" />}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Call Controls */}
            <div className="flex items-center justify-center gap-2 sm:gap-3 px-3 py-2.5 bg-black/25 border-t border-white/10">
              <button
                type="button"
                onClick={onToggleAudio}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  audioEnabled
                    ? "bg-slate-800 hover:bg-slate-700 text-white border border-white/10"
                    : "bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/40"
                }`}
                title={audioEnabled ? "Mute Microphone" : "Unmute Microphone"}
              >
                {audioEnabled ? <FiMic className="w-4 h-4" /> : <FiMicOff className="w-4 h-4" />}
                <span className="hidden sm:inline">{audioEnabled ? "Mute" : "Unmute"}</span>
              </button>

              <button
                type="button"
                onClick={onToggleVideo}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  videoEnabled
                    ? "bg-violet-600 hover:bg-violet-500 text-white shadow-md shadow-violet-600/30"
                    : "bg-slate-800 hover:bg-slate-700 text-slate-300 border border-white/10"
                }`}
                title={videoEnabled ? "Turn Camera Off" : "Turn Camera On"}
              >
                {videoEnabled ? <FiVideo className="w-4 h-4" /> : <FiVideoOff className="w-4 h-4" />}
                <span className="hidden sm:inline">{videoEnabled ? "Cam On" : "Cam Off"}</span>
              </button>

              <button
                type="button"
                onClick={onToggleScreenShare}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  screenSharing
                    ? "bg-cyan-600 hover:bg-cyan-500 text-white shadow-md shadow-cyan-600/30"
                    : "bg-slate-800 hover:bg-slate-700 text-slate-300 border border-white/10"
                }`}
                title={screenSharing ? "Stop Screen Share" : "Share Screen"}
              >
                <FiMonitor className="w-4 h-4" />
                <span className="hidden md:inline">{screenSharing ? "Sharing" : "Share"}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleDeafen((d) => !d)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  deafened
                    ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                    : "bg-slate-800 hover:bg-slate-700 text-slate-300 border border-white/10"
                }`}
                title={deafened ? "Undeafen" : "Deafen"}
              >
                {deafened ? <FiVolumeX className="w-4 h-4" /> : <FiVolume2 className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={onLeaveCall}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold shadow-lg shadow-red-600/30 active:scale-95 transition-all cursor-pointer"
                title="Leave Call"
              >
                <FiPhoneOff className="w-4 h-4" />
                <span>Leave</span>
              </button>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </>
  );
}
