import { useEffect, useRef, useState, useCallback } from "react";
import gsap from "gsap";
import { motion, AnimatePresence } from "framer-motion";
import {
  FiTrash2,
  FiCornerUpLeft,
  FiSmile,
  FiPlus,
  FiX,
  FiBookmark,
  FiPhoneCall,
  FiVideo,
  FiCopy,
  FiCheck,
  FiArrowDown,
} from "react-icons/fi";
import MarkdownBody from "./MarkdownBody";
import { DEFAULT_CUSTOMIZATION } from "../hooks/useChatCustomization";

// Top 10 immediate 1-tap reactions
const QUICK_EMOJIS = ["👍", "❤️", "😂", "🔥", "🎉", "🚀", "👏", "😮", "😢", "💯"];

// Categorized rich reaction library (42 emojis)
const REACTION_CATEGORIES = [
  {
    name: "Reactions & Gestures",
    emojis: ["👍", "👎", "👏", "🙌", "🤝", "✌️", "🤞", "🤙", "👊", "🙏"],
  },
  {
    name: "Emotions & Faces",
    emojis: ["❤️", "💖", "😂", "🤣", "😍", "🥰", "🤩", "😎", "🥳", "🥺", "😢", "😭", "😡", "🤯", "🤔", "🤫", "💀", "💩"],
  },
  {
    name: "Vibes & Celebrations",
    emojis: ["🔥", "⚡", "💯", "✨", "🎉", "🎊", "🚀", "🏆", "🎯", "💡", "🌟", "🎈", "☕", "🍕", "🍻", "👀", "💪"],
  },
];

function formatTime(ts) {
  if (!ts) return "";
  try {
    const d = new Date(ts);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

function getDateKey(ts) {
  if (!ts) return "";
  try {
    const d = new Date(ts);
    return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  } catch {
    return "";
  }
}

function formatDateLabel(ts) {
  if (!ts) return "";
  try {
    const d = new Date(ts);
    const now = new Date();
    const todayKey = getDateKey(now);
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const key = getDateKey(d);
    if (key === todayKey) return "Today";
    if (key === getDateKey(yesterday)) return "Yesterday";
    return d.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return "";
  }
}

function SystemMessage({ msg }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className="flex justify-center my-2 sm:my-3"
    >
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800/60 border border-slate-700/40 text-[11px] sm:text-xs text-slate-400 font-medium shadow-sm">
        <span className="w-1.5 h-1.5 rounded-full bg-violet-400/80 animate-pulse" />
        {msg.msg}
      </span>
    </motion.div>
  );
}

function CallInviteMessage({ msg, inCall, callParticipantsCount, onJoinCall }) {
  const isVideo = msg.callType === "video";
  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      className="flex justify-center my-2.5 sm:my-3 px-2"
    >
      <div className="w-full max-w-md p-3.5 rounded-2xl bg-gradient-to-r from-emerald-950/90 via-slate-900/95 to-violet-950/90 border border-emerald-400/40 shadow-xl shadow-emerald-950/30 backdrop-blur-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
              isVideo
                ? "bg-violet-500/25 text-violet-300 border border-violet-400/40"
                : "bg-emerald-500/25 text-emerald-300 border border-emerald-400/40"
            }`}
          >
            {isVideo ? <FiVideo className="w-5 h-5" /> : <FiPhoneCall className="w-5 h-5" />}
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-white truncate">{msg.msg}</p>
            <p className="text-[11px] text-slate-300/90 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>
                {callParticipantsCount > 0
                  ? `${callParticipantsCount} active in call • Join from chat`
                  : "Tap to join the room group call"}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          {inCall ? (
            <span className="px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-[11px] font-bold text-emerald-300">
              In Call ✓
            </span>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onJoinCall?.("voice")}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-600/25 active:scale-95 transition-all cursor-pointer"
              >
                <FiPhoneCall className="w-3.5 h-3.5" />
                <span>Voice</span>
              </button>
              <button
                type="button"
                onClick={() => onJoinCall?.("video")}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold shadow-md shadow-violet-600/25 active:scale-95 transition-all cursor-pointer"
              >
                <FiVideo className="w-3.5 h-3.5" />
                <span>Video</span>
              </button>
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}

function MessageBubble({
  msg,
  isMe,
  userId,
  isFirstMessage,
  isGrouped = false,
  customization = DEFAULT_CUSTOMIZATION,
  onRequestDelete,
  onReply,
  onToggleReaction,
  onTogglePin,
  onScrollToMessage,
}) {
  const bubbleRef = useRef(null);
  const pickerRef = useRef(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showExpandedGrid, setShowExpandedGrid] = useState(false);
  const [placement, setPlacement] = useState("top");
  const [copied, setCopied] = useState(false);

  const handleCopyMsg = () => {
    if (!msg.msg) return;
    navigator.clipboard?.writeText(msg.msg).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }).catch(() => {});
  };

  // Entry animation
  useEffect(() => {
    if (!bubbleRef.current) return;
    gsap.fromTo(
      bubbleRef.current,
      { opacity: 0, y: 12, scale: 0.96 },
      { opacity: 1, y: 0, scale: 1, duration: 0.35, ease: "back.out(1.5)" }
    );
  }, []);

  const handleTogglePicker = useCallback((e) => {
    e?.stopPropagation();
    if (!showEmojiPicker) {
      if (isFirstMessage) {
        setPlacement("bottom");
      } else if (bubbleRef.current) {
        const rect = bubbleRef.current.getBoundingClientRect();
        if (rect.top < 140) {
          setPlacement("bottom");
        } else {
          setPlacement("top");
        }
      } else {
        setPlacement("top");
      }
      setShowExpandedGrid(false);
    }
    setShowEmojiPicker((v) => !v);
  }, [showEmojiPicker, isFirstMessage]);

  // Click outside to close picker
  useEffect(() => {
    if (!showEmojiPicker) return;
    const handleClickOutside = (e) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target)) {
        setShowEmojiPicker(false);
        setShowExpandedGrid(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showEmojiPicker]);

  const handleSelectEmoji = (emoji) => {
    onToggleReaction(msg.id, emoji);
    setShowEmojiPicker(false);
    setShowExpandedGrid(false);
  };

  const densityMargin =
    customization.chatDensity === "compact"
      ? "my-0.5"
      : customization.chatDensity === "cozy"
      ? "my-3 sm:my-3.5"
      : "my-1.5 sm:my-2";

  const radiusClass =
    customization.bubbleRadius === "pill"
      ? "rounded-3xl"
      : customization.bubbleRadius === "sharp"
      ? "rounded-md"
      : isMe
      ? "rounded-2xl rounded-br-md"
      : "rounded-2xl rounded-bl-md";

  const fontSizeClass =
    customization.fontSize === "sm"
      ? "text-xs sm:text-sm"
      : customization.fontSize === "lg"
      ? "text-base sm:text-lg"
      : "text-sm 2xl:text-base";

  const bubbleThemeClass = (() => {
    switch (customization.bubbleStyle) {
      case "neon":
        return isMe
          ? "bg-violet-950/70 text-white border border-violet-400/70 shadow-[0_0_16px_rgba(139,92,246,0.35)]"
          : "bg-slate-900/80 text-slate-100 border border-cyan-400/50 shadow-[0_0_14px_rgba(34,211,238,0.2)]";
      case "gradient":
        return isMe
          ? "bg-gradient-to-br from-violet-600 via-fuchsia-600 to-indigo-600 text-white shadow-lg shadow-fuchsia-600/25"
          : "bg-gradient-to-br from-slate-800/95 to-slate-900/95 text-slate-100 border border-white/10 shadow-md";
      case "cyber":
        return isMe
          ? "bg-violet-600/25 text-violet-50 border-l-4 border-l-violet-400 border border-violet-500/30 backdrop-blur-md"
          : "bg-slate-900/85 text-slate-200 border-l-4 border-l-cyan-400 border border-white/10 backdrop-blur-md";
      case "minimal":
        return isMe
          ? "bg-violet-600/85 text-white shadow-none"
          : "bg-slate-800/60 text-slate-200 border border-white/5 shadow-none";
      case "glass":
      default:
        return isMe
          ? `bg-gradient-to-br from-violet-600 to-indigo-600 text-white ${
              customization.accentGlow ? "shadow-lg shadow-violet-600/25" : "shadow-md"
            }`
          : "bg-slate-800/85 backdrop-blur-md text-slate-200 border border-slate-700/60 shadow-black/25";
    }
  })();

  return (
    <div
      id={`message-${msg.id}`}
      ref={bubbleRef}
      className={`group flex flex-col ${isGrouped ? "my-0.5" : densityMargin} px-1 transition-all ${
        isMe ? "items-end" : "items-start"
      }`}
    >
      {/* Sender Name */}
      {!isMe && !isGrouped && customization.showAvatars !== false && (
        <div className="flex items-center gap-1.5 mb-1 px-1 text-xs text-slate-400">
          <div className="flex items-center justify-center w-4 h-4 rounded-full bg-violet-500/20 text-[9px] font-bold text-violet-300 uppercase">
            {msg.user_name?.[0] || "?"}
          </div>
          <span className="font-semibold text-slate-300">{msg.user_name || "User"}</span>
        </div>
      )}
      {!isMe && !isGrouped && customization.showAvatars === false && (
        <span className="text-[11px] font-semibold text-slate-400 mb-0.5 px-1">
          {msg.user_name || "User"}
        </span>
      )}

      {/* Bubble Row */}
      <div className={`relative flex items-center gap-1.5 max-w-[85%] sm:max-w-[75%] lg:max-w-[65%] 2xl:max-w-[55%] ${
        isMe ? "flex-row-reverse" : "flex-row"
      }`}>
        {/* Actions for "Me" (React, Pin, Reply, Delete) */}
        {isMe && msg.id && typeof msg.id === "number" && (
          <div className="flex items-center gap-0.5 opacity-70 sm:opacity-0 group-hover:opacity-100 sm:group-hover:opacity-100 transition-opacity flex-shrink-0">
            <button
              type="button"
              onClick={handleTogglePicker}
              className="p-1 sm:p-1.5 rounded-lg hover:bg-white/10 active:bg-white/20 text-slate-400 hover:text-amber-300 transition-colors cursor-pointer"
              title="React with emoji"
            >
              <FiSmile className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              type="button"
              onClick={handleCopyMsg}
              className="p-1 sm:p-1.5 rounded-lg hover:bg-white/10 active:bg-white/20 text-slate-400 hover:text-emerald-300 transition-colors cursor-pointer"
              title="Copy message"
            >
              {copied ? <FiCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400" /> : <FiCopy className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
            </button>
            <button
              type="button"
              onClick={() => onTogglePin(msg.id)}
              className={`p-1 sm:p-1.5 rounded-lg transition-colors cursor-pointer ${
                msg.is_pinned
                  ? "text-amber-300 bg-amber-400/20"
                  : "text-slate-400 hover:text-amber-300 hover:bg-white/10"
              }`}
              title={msg.is_pinned ? "Unpin message" : "Pin message"}
            >
              <FiBookmark className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              type="button"
              onClick={() => onReply(msg)}
              className="p-1 sm:p-1.5 rounded-lg hover:bg-white/10 active:bg-white/20 text-slate-400 hover:text-violet-300 transition-colors cursor-pointer"
              title="Reply to message"
            >
              <FiCornerUpLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              type="button"
              onClick={handleCopyMsg}
              className="p-1 sm:p-1.5 rounded-lg hover:bg-white/10 active:bg-white/20 text-slate-400 hover:text-emerald-300 transition-colors cursor-pointer"
              title="Copy message"
            >
              {copied ? <FiCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400" /> : <FiCopy className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
            </button>
            <button
              type="button"
              onClick={() => onRequestDelete(msg)}
              className="p-1 sm:p-1.5 rounded-lg hover:bg-red-500/10 active:bg-red-500/20 text-slate-500 hover:text-red-400 transition-colors cursor-pointer"
              title="Delete message"
            >
              <FiTrash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>
        )}

        {/* Bubble Card */}
        <div
          className={`relative px-3.5 sm:px-4 ${
            customization.chatDensity === "compact"
              ? "py-1.5"
              : customization.chatDensity === "cozy"
              ? "py-3"
              : "py-2 sm:py-2.5"
          } ${radiusClass} ${fontSizeClass} leading-relaxed break-words transition-all ${bubbleThemeClass}`}
        >
          {/* Pinned Badge */}
          {msg.is_pinned && (
            <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold text-amber-300 pb-1 mb-1.5 border-b border-amber-300/20">
              <span>📌</span>
              <span>Pinned message</span>
            </div>
          )}

          {/* Quoted Message Context Preview */}
          {msg.reply_to_id && msg.reply_to_msg && (
            <div
              onClick={() => onScrollToMessage(msg.reply_to_id)}
              className={`mb-2 flex items-center gap-1.5 sm:gap-2 px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-all border-l-2 ${
                isMe
                  ? "bg-black/25 border-violet-300 hover:bg-black/35"
                  : "bg-slate-900/70 border-violet-500 hover:bg-slate-900/90"
              }`}
              title="Click to jump to quoted message"
            >
              <FiCornerUpLeft className="w-3 h-3 text-violet-300 flex-shrink-0" />
              <span className="font-semibold text-violet-300 flex-shrink-0">
                @{msg.reply_to_user_name || "User"}:
              </span>
              <span className="truncate italic text-slate-300/90 max-w-[150px] xs:max-w-[220px] sm:max-w-[320px] md:max-w-[420px]">
                "{msg.reply_to_msg}"
              </span>
            </div>
          )}

          {/* Markdown Message Body */}
          <MarkdownBody content={msg.msg} isMe={isMe} />

          {/* Timestamp */}
          {customization.showTimestamps !== false && (
            <span
              className={`block text-[10px] 2xl:text-xs mt-1 select-none ${
                isMe ? "text-violet-200/70 text-right" : "text-slate-400/80"
              }`}
            >
              {formatTime(msg.timestamp)}
            </span>
          )}
        </div>

        {/* Quick Action Buttons for "Them" (React, Pin, Reply) */}
        {!isMe && msg.id && typeof msg.id === "number" && (
          <div className="flex items-center gap-0.5 opacity-70 sm:opacity-0 group-hover:opacity-100 sm:group-hover:opacity-100 transition-opacity flex-shrink-0">
            <button
              type="button"
              onClick={() => onReply(msg)}
              className="p-1 sm:p-1.5 rounded-lg hover:bg-white/10 active:bg-white/20 text-slate-400 hover:text-violet-300 transition-colors cursor-pointer"
              title="Reply to message"
            >
              <FiCornerUpLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              type="button"
              onClick={handleCopyMsg}
              className="p-1 sm:p-1.5 rounded-lg hover:bg-white/10 active:bg-white/20 text-slate-400 hover:text-emerald-300 transition-colors cursor-pointer"
              title="Copy message"
            >
              {copied ? <FiCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400" /> : <FiCopy className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
            </button>
            <button
              type="button"
              onClick={() => onTogglePin(msg.id)}
              className={`p-1 sm:p-1.5 rounded-lg transition-colors cursor-pointer ${
                msg.is_pinned
                  ? "text-amber-300 bg-amber-400/20"
                  : "text-slate-400 hover:text-amber-300 hover:bg-white/10"
              }`}
              title={msg.is_pinned ? "Unpin message" : "Pin message"}
            >
              <FiBookmark className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              type="button"
              onClick={handleTogglePicker}
              className="p-1 sm:p-1.5 rounded-lg hover:bg-white/10 active:bg-white/20 text-slate-400 hover:text-amber-300 transition-colors cursor-pointer"
              title="React with emoji"
            >
              <FiSmile className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              type="button"
              onClick={handleCopyMsg}
              className="p-1 sm:p-1.5 rounded-lg hover:bg-white/10 active:bg-white/20 text-slate-400 hover:text-emerald-300 transition-colors cursor-pointer"
              title="Copy message"
            >
              {copied ? <FiCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400" /> : <FiCopy className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
            </button>
          </div>
        )}

        {/* Floating Emoji Picker Popup */}
        <AnimatePresence>
          {showEmojiPicker && (
            <motion.div
              ref={pickerRef}
              initial={{ opacity: 0, scale: 0.9, y: placement === "bottom" ? 8 : -8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: placement === "bottom" ? 8 : -8 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
              className={`absolute z-50 ${
                placement === "bottom" ? "top-full mt-2" : "bottom-full mb-2"
              } ${
                isMe ? "right-0" : "left-0"
              } max-w-[calc(100vw-2rem)] sm:max-w-md bg-slate-900/98 backdrop-blur-2xl border border-white/20 rounded-2xl shadow-2xl p-1.5 sm:p-2 text-slate-100`}
              style={{
                filter: "drop-shadow(0 12px 24px rgba(0,0,0,0.6))",
              }}
            >
              {/* Quick One-Tap Emoji Row */}
              <div className="flex items-center gap-0.5 sm:gap-1 overflow-x-auto scrollbar-hide py-0.5">
                {QUICK_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => handleSelectEmoji(emoji)}
                    className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center text-base sm:text-lg rounded-xl hover:bg-white/15 active:scale-90 hover:scale-120 transition-all cursor-pointer flex-shrink-0"
                    title={emoji}
                  >
                    {emoji}
                  </button>
                ))}

                <div className="w-px h-5 bg-white/20 mx-0.5 flex-shrink-0" />

                {/* Toggle More Reactions */}
                <button
                  type="button"
                  onClick={() => setShowExpandedGrid((g) => !g)}
                  className={`w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-xl transition-all cursor-pointer flex-shrink-0 ${
                    showExpandedGrid
                      ? "bg-violet-600 text-white shadow-md shadow-violet-600/40"
                      : "hover:bg-white/15 text-slate-300 hover:text-white"
                  }`}
                  title={showExpandedGrid ? "Close library" : "Browse all reactions"}
                >
                  {showExpandedGrid ? (
                    <FiX className="w-3.5 h-3.5" />
                  ) : (
                    <FiPlus className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              {/* Expanded Categorized Reaction Library */}
              <AnimatePresence>
                {showExpandedGrid && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    className="overflow-hidden border-t border-white/10 mt-1.5 pt-2"
                  >
                    <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
                      {REACTION_CATEGORIES.map((cat) => (
                        <div key={cat.name} className="space-y-1">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-violet-300/80 px-1 block">
                            {cat.name}
                          </span>
                          <div className="grid grid-cols-6 sm:grid-cols-8 gap-1">
                            {cat.emojis.map((emoji) => (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => handleSelectEmoji(emoji)}
                                className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center text-sm sm:text-base rounded-lg hover:bg-white/20 active:scale-90 hover:scale-125 transition-all cursor-pointer"
                                title={emoji}
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Reactions Row below Bubble */}
      {msg.reactions && msg.reactions.length > 0 && (
        <div className={`flex flex-wrap items-center gap-1 mt-1.5 ${isMe ? "justify-end" : "justify-start"}`}>
          {msg.reactions.map((r) => {
            const hasReacted = r.users && r.users.includes(userId);
            return (
              <button
                key={r.emoji}
                type="button"
                onClick={() => onToggleReaction(msg.id, r.emoji)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium transition-all cursor-pointer border ${
                  hasReacted
                    ? "bg-violet-500/30 border-violet-400/60 text-violet-200 shadow-sm"
                    : "bg-slate-800/80 border-slate-700/60 text-slate-300 hover:bg-slate-700/70"
                }`}
                title={`${r.count} reaction${r.count > 1 ? "s" : ""}`}
              >
                <span className="text-sm">{r.emoji}</span>
                <span className="text-[11px] font-semibold">{r.count}</span>
              </button>
            );
          })}

          {/* Quick mini Add-Reaction button */}
          <button
            type="button"
            onClick={handleTogglePicker}
            className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-800/50 hover:bg-white/15 border border-slate-700/50 text-slate-400 hover:text-white transition-colors cursor-pointer text-xs"
            title="Add reaction"
          >
            <FiPlus className="w-3 h-3" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function MessageList({
  messages,
  userId,
  onDeleteMessage,
  onReplyMessage,
  onToggleReaction,
  onTogglePin,
  typingUsers,
  messagesEndRef,
  searchQuery = "",
  showPinnedOnly = false,
  customization = DEFAULT_CUSTOMIZATION,
  inCall = false,
  callParticipantsCount = 0,
  onJoinCall,
}) {
  const [targetMessage, setTargetMessage] = useState(null);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const scrollContainerRef = useRef(null);
  const prevLenRef = useRef(messages.length);

  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const isAway = distanceFromBottom > 140;
    setShowScrollBtn(isAway);
    if (!isAway) setUnreadCount(0);
  }, []);

  useEffect(() => {
    if (messages.length > prevLenRef.current && showScrollBtn) {
      setUnreadCount((c) => c + (messages.length - prevLenRef.current));
    }
    prevLenRef.current = messages.length;
  }, [messages.length, showScrollBtn]);

  const jumpToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    setUnreadCount(0);
    setShowScrollBtn(false);
  };

  const confirmDelete = () => {
    if (targetMessage) {
      onDeleteMessage(targetMessage.id);
      setTargetMessage(null);
    }
  };

  const handleScrollToMessage = (messageId) => {
    if (!messageId) return;
    const el = document.getElementById(`message-${messageId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("ring-2", "ring-violet-400", "rounded-2xl");
      setTimeout(() => {
        el.classList.remove("ring-2", "ring-violet-400", "rounded-2xl");
      }, 1400);
    }
  };

  const pinnedMessages = messages.filter((m) => m.is_pinned && !m.isSystem);

  // Filter messages by search or pinned
  const filteredMessages = messages.filter((m) => {
    if (showPinnedOnly && !m.is_pinned) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchMsg = m.msg?.toLowerCase().includes(q);
      const matchUser = m.user_name?.toLowerCase().includes(q);
      return matchMsg || matchUser;
    }
    return true;
  });

  const areaBgClass =
    customization.areaBackground && customization.areaBackground !== "default"
      ? `chat-bg-${customization.areaBackground}`
      : "";

  const containerWidthClass =
    customization.chatWidth === "narrow"
      ? "max-w-xl md:max-w-2xl"
      : customization.chatWidth === "wide"
      ? "max-w-full px-1 sm:px-4"
      : "max-w-2xl md:max-w-3xl lg:max-w-4xl xl:max-w-5xl 2xl:max-w-6xl 3xl:max-w-7xl";

  return (
    <div
      ref={scrollContainerRef}
      onScroll={handleScroll}
      className={`relative flex-1 overflow-y-auto px-3 sm:px-6 pt-4 sm:pt-6 pb-4 sm:pb-6 scroll-smooth transition-all duration-300 ${areaBgClass}`}
      style={{ scrollbarGutter: "stable" }}
    >
      <div className={`${containerWidthClass} mx-auto w-full flex flex-col space-y-1 min-h-full`}>
        {/* Pinned Messages Header Banner */}
        {pinnedMessages.length > 0 && !showPinnedOnly && (
          <div className="sticky top-0 z-30 mb-2 sm:mb-3 px-3.5 py-2 rounded-xl bg-slate-900/90 border border-amber-400/30 backdrop-blur-md flex items-center justify-between text-xs text-amber-200 shadow-md">
            <div
              className="flex items-center gap-2 truncate cursor-pointer hover:text-white transition-colors"
              onClick={() => handleScrollToMessage(pinnedMessages[pinnedMessages.length - 1].id)}
              title="Click to jump to latest pinned message"
            >
              <span className="text-sm">📌</span>
              <span className="font-semibold text-amber-300 flex-shrink-0">Pinned:</span>
              <span className="truncate italic text-slate-300">
                "{pinnedMessages[pinnedMessages.length - 1].msg}"
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleScrollToMessage(pinnedMessages[pinnedMessages.length - 1].id)}
              className="text-[10px] font-bold bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 px-2 py-0.5 rounded-full ml-2 flex-shrink-0 cursor-pointer"
            >
              {pinnedMessages.length} pinned
            </button>
          </div>
        )}

        {filteredMessages.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-12 sm:py-20">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="space-y-3 sm:space-y-4 max-w-sm px-4"
            >
              <div className="text-5xl sm:text-6xl 2xl:text-7xl mb-2 select-none">💬</div>
              <h3 className="text-lg sm:text-xl 2xl:text-2xl font-bold text-slate-200">
                {searchQuery || showPinnedOnly ? "No messages found" : "No messages yet"}
              </h3>
              <p className="text-xs sm:text-sm 2xl:text-base text-slate-400">
                {searchQuery
                  ? `No messages matched "${searchQuery}"`
                  : showPinnedOnly
                  ? "There are currently no pinned messages in this room."
                  : "Be the first to send a message and start the conversation!"}
              </p>
            </motion.div>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {filteredMessages.map((m, idx) => {
              const prev = idx > 0 ? filteredMessages[idx - 1] : null;
              const dateKey = getDateKey(m.timestamp);
              const prevDateKey = prev ? getDateKey(prev.timestamp) : "";
              const showDateDivider = Boolean(dateKey && dateKey !== prevDateKey);

              if (m.isCallInvite) {
                return (
                  <div key={m.id || `call-${idx}`}>
                    {showDateDivider && (
                      <div className="flex justify-center my-3">
                        <span className="px-3 py-0.5 rounded-full bg-slate-900/80 border border-white/10 text-[10px] font-bold text-slate-400">
                          {formatDateLabel(m.timestamp)}
                        </span>
                      </div>
                    )}
                    <CallInviteMessage
                      msg={m}
                      inCall={inCall}
                      callParticipantsCount={callParticipantsCount}
                      onJoinCall={onJoinCall}
                    />
                  </div>
                );
              }
              if (m.isSystem) {
                return <SystemMessage key={m.id || `sys-${idx}`} msg={m} />;
              }
              const isMe = m.user_id === userId;
              const isGrouped =
                !showDateDivider &&
                prev &&
                !prev.isSystem &&
                !prev.isCallInvite &&
                prev.user_id === m.user_id &&
                Math.abs(new Date(m.timestamp) - new Date(prev.timestamp)) < 120000;

              return (
                <div key={m.id || idx}>
                  {showDateDivider && (
                    <div className="flex justify-center my-3">
                      <span className="px-3 py-0.5 rounded-full bg-slate-900/80 border border-white/10 text-[10px] font-bold text-slate-400">
                        {formatDateLabel(m.timestamp)}
                      </span>
                    </div>
                  )}
                  <MessageBubble
                    msg={m}
                    isMe={isMe}
                    userId={userId}
                    isFirstMessage={idx === 0}
                    isGrouped={Boolean(isGrouped)}
                    customization={customization}
                    onRequestDelete={(message) => setTargetMessage(message)}
                    onReply={(message) => onReplyMessage(message)}
                    onToggleReaction={onToggleReaction}
                    onTogglePin={onTogglePin}
                    onScrollToMessage={handleScrollToMessage}
                  />
                </div>
              );
            })}
          </AnimatePresence>
        )}

        {/* Typing indicator */}
        {typingUsers.size > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-center gap-2 px-3 py-1.5"
          >
            <div className="flex gap-1">
              {[0, 1, 2].map((i) => (
                <motion.div
                  key={i}
                  className="w-2 h-2 rounded-full bg-violet-400"
                  animate={{ y: [0, -6, 0] }}
                  transition={{
                    duration: 0.6,
                    repeat: Infinity,
                    delay: i * 0.15,
                    ease: "easeInOut",
                  }}
                />
              ))}
            </div>
            <span className="text-xs sm:text-sm text-slate-400 italic">
              {Array.from(typingUsers).join(", ")} {typingUsers.size === 1 ? "is" : "are"} typing…
            </span>
          </motion.div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Floating Jump to Latest Pill */}
      <AnimatePresence>
        {showScrollBtn && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 12, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.9 }}
            onClick={jumpToBottom}
            className="sticky bottom-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold shadow-xl shadow-violet-600/35 border border-violet-400/50 cursor-pointer"
          >
            <FiArrowDown className="w-3.5 h-3.5" />
            <span>{unreadCount > 0 ? `${unreadCount} new` : "Latest"}</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Message Deletion Confirmation Modal */}
      <AnimatePresence>
        {targetMessage && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-sm 2xl:max-w-md p-5 sm:p-6 bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-500/15 flex items-center justify-center text-red-400 flex-shrink-0">
                  <FiTrash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Delete Message?</h3>
                  <p className="text-xs text-slate-400">Are you sure you want to permanently delete this message?</p>
                </div>
              </div>

              <div className="p-3 bg-slate-800/60 border border-slate-700/50 rounded-xl max-h-24 overflow-y-auto">
                <p className="text-xs text-slate-300 italic whitespace-pre-wrap break-words">
                  "{targetMessage.msg}"
                </p>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setTargetMessage(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmDelete}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-500 text-white transition-colors cursor-pointer shadow-lg shadow-red-600/20"
                >
                  Yes, Delete Message
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
