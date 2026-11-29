import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { motion, AnimatePresence } from "framer-motion";
import {
  FiHash,
  FiLogOut,
  FiUsers,
  FiTrash2,
  FiAlertTriangle,
  FiSearch,
  FiDownload,
  FiBookmark,
  FiFileText,
  FiCode,
  FiPhoneCall,
  FiVideo,
  FiSliders,
  FiCopy,
  FiCheck,
} from "react-icons/fi";
import { ArcadeGamepadIcon } from "./games/GameIcons";

export default function RoomBar({
  roomCode,
  userName,
  userId,
  activeUsers = [],
  messages = [],
  pinnedCount = 0,
  showSearch = false,
  showPinnedOnly = false,
  onToggleSearch,
  onTogglePinnedOnly,
  onLeave,
  onDeleteUser,
  onOpenGames,
  inCall = false,
  callParticipantsCount = 0,
  onStartVoiceCall,
  onStartVideoCall,
  onOpenCustomizer,
  onMentionUser,
}) {
  const barRef = useRef(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showUsersMenu, setShowUsersMenu] = useState(false);
  const [copiedRoom, setCopiedRoom] = useState(false);
  const [typedName, setTypedName] = useState("");

  useEffect(() => {
    if (!barRef.current) return;
    gsap.fromTo(
      barRef.current,
      { y: -20, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.5, ease: "power3.out" }
    );
  }, []);

  const handleConfirmDelete = () => {
    if (typedName === userName) {
      onDeleteUser();
      setShowDeleteModal(false);
      setTypedName("");
    }
  };

  const downloadFile = (content, filename, type) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setShowExportMenu(false);
  };

  const handleExportMarkdown = () => {
    const lines = [
      `# Chatbox Room #${roomCode} Export`,
      `Generated: ${new Date().toLocaleString()}`,
      `Participants: ${activeUsers.map((u) => u.userName).join(", ")}`,
      "",
      "---",
      "",
    ];

    messages.forEach((m) => {
      const time = m.timestamp ? new Date(m.timestamp).toLocaleTimeString() : "";
      if (m.isSystem) {
        lines.push(`*(${time}) [SYSTEM] ${m.msg}*\n`);
      } else {
        lines.push(`### **${m.user_name || "User"}** \`${time}\`${m.is_pinned ? " 📌" : ""}`);
        if (m.reply_to_msg) {
          lines.push(`> Replying to @${m.reply_to_user_name || "User"}: ${m.reply_to_msg}\n`);
        }
        lines.push(`${m.msg}\n`);
      }
    });

    downloadFile(lines.join("\n"), `chatbox-room-${roomCode}.md`, "text/markdown");
  };

  const handleExportJSON = () => {
    const payload = {
      roomCode: Number(roomCode),
      exportedAt: new Date().toISOString(),
      activeUsers,
      messages,
    };
    downloadFile(JSON.stringify(payload, null, 2), `chatbox-room-${roomCode}.json`, "application/json");
  };

  return (
    <>
      <div
        ref={barRef}
        className="relative z-20 w-full px-3 sm:px-6 py-2 sm:py-2.5 bg-slate-900/80 backdrop-blur-xl border-b border-white/[0.08]"
      >
        <div className="max-w-2xl md:max-w-3xl lg:max-w-4xl xl:max-w-5xl 2xl:max-w-6xl 3xl:max-w-7xl mx-auto w-full flex items-center justify-between gap-2 sm:gap-4">
          {/* Room badge & user */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-shrink-0">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(String(roomCode)).then(() => {
                  setCopiedRoom(true);
                  setTimeout(() => setCopiedRoom(false), 1500);
                }).catch(() => {});
              }}
              className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg bg-violet-500/10 hover:bg-violet-500/20 border border-violet-500/20 flex-shrink-0 cursor-pointer transition-colors"
              title="Copy Room Code"
            >
              <FiHash className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-violet-400" />
              <span className="text-xs sm:text-sm font-bold text-violet-300 font-mono tracking-wide">
                {roomCode}
              </span>
              {copiedRoom ? (
                <FiCheck className="w-3 h-3 text-emerald-400" />
              ) : (
                <FiCopy className="w-3 h-3 text-violet-400/70" />
              )}
            </button>
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-400 truncate">
              <span>Logged in as</span>
              <span className="font-semibold text-slate-200 truncate">{userName}</span>
              <span className="text-slate-600 flex-shrink-0">#{userId}</span>
            </div>
          </div>

          {/* Actions & Utilities */}
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto scrollbar-hide py-0.5 min-w-0">
            {/* Search Toggle */}
            <motion.button
              type="button"
              onClick={onToggleSearch}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className={`flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                showSearch
                  ? "bg-violet-600 text-white border-violet-500 shadow-md shadow-violet-600/30"
                  : "bg-slate-800/60 text-slate-300 hover:text-white border-white/10"
              }`}
              title="Search Messages"
            >
              <FiSearch className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Search</span>
            </motion.button>

            {/* Pinned Messages Filter Toggle */}
            {pinnedCount > 0 && (
              <motion.button
                type="button"
                onClick={onTogglePinnedOnly}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                  showPinnedOnly
                    ? "bg-amber-500/20 text-amber-300 border-amber-400/50"
                    : "bg-slate-800/60 text-slate-300 hover:text-amber-300 border-white/10"
                }`}
                title="Filter Pinned Messages"
              >
                <FiBookmark className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-[11px] font-bold text-amber-400">{pinnedCount}</span>
              </motion.button>
            )}

            {/* Export Chat Dropdown */}
            <div className="relative">
              <motion.button
                type="button"
                onClick={() => setShowExportMenu((v) => !v)}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg bg-slate-800/60 hover:bg-slate-700/60 text-slate-300 hover:text-white border border-white/10 text-xs font-semibold transition-all cursor-pointer"
                title="Export Chat History"
              >
                <FiDownload className="w-3.5 h-3.5 text-cyan-400" />
                <span className="hidden lg:inline">Export</span>
              </motion.button>

              <AnimatePresence>
                {showExportMenu && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: -4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -4 }}
                    className="absolute right-0 top-full mt-1.5 w-44 bg-slate-900 border border-white/10 rounded-xl shadow-xl p-1.5 z-50 space-y-1"
                  >
                    <button
                      type="button"
                      onClick={handleExportMarkdown}
                      className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-slate-300 hover:text-white hover:bg-violet-600/30 rounded-lg transition-colors cursor-pointer text-left"
                    >
                      <FiFileText className="w-3.5 h-3.5 text-violet-400" />
                      <span>Export as Markdown</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportJSON}
                      className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-slate-300 hover:text-white hover:bg-cyan-600/30 rounded-lg transition-colors cursor-pointer text-left"
                    >
                      <FiCode className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Export as JSON</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Online users (clickable member list) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowUsersMenu((v) => !v)}
                className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg bg-slate-800/40 hover:bg-slate-700/50 border border-slate-700/30 cursor-pointer transition-colors"
                title="View Online Members"
              >
                <FiUsers className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-400" />
                <span className="text-xs font-semibold text-emerald-400">{activeUsers.length}</span>

                {/* Avatars stack */}
                <div className="hidden xs:flex -space-x-1.5">
                  {activeUsers.slice(0, 4).map((u) => (
                    <div
                      key={u.socketId}
                      className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 border-2 border-slate-900 flex items-center justify-center text-[8px] sm:text-[9px] font-bold text-white uppercase"
                      title={`${u.userName}${u.userId === userId ? " (You)" : ""}`}
                    >
                      {u.userName?.[0] || "?"}
                    </div>
                  ))}
                  {activeUsers.length > 4 && (
                    <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-slate-700 border-2 border-slate-900 flex items-center justify-center text-[8px] sm:text-[9px] font-semibold text-slate-300">
                      +{activeUsers.length - 4}
                    </div>
                  )}
                </div>
              </button>

              <AnimatePresence>
                {showUsersMenu && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: -4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -4 }}
                    className="absolute right-0 top-full mt-1.5 w-56 max-h-64 overflow-y-auto bg-slate-900/95 backdrop-blur-xl border border-white/15 rounded-xl shadow-2xl p-2 z-50 space-y-1"
                  >
                    <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-white/10">
                      Online in #{roomCode} ({activeUsers.length})
                    </div>
                    {activeUsers.map((u) => (
                      <div
                        key={u.socketId}
                        className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-white/[0.06] text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-2 h-2 rounded-full bg-emerald-400 flex-shrink-0" />
                          <span className="text-slate-200 font-medium truncate">
                            {u.userName} {u.userId === userId ? "(You)" : ""}
                          </span>
                        </div>
                        {u.userId !== userId && onMentionUser && (
                          <button
                            type="button"
                            onClick={() => {
                              onMentionUser(u.userName);
                              setShowUsersMenu(false);
                            }}
                            className="px-1.5 py-0.5 rounded bg-violet-500/20 hover:bg-violet-500/40 text-violet-300 text-[10px] font-bold cursor-pointer"
                          >
                            @
                          </button>
                        )}
                      </div>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Group Voice & Video Call Buttons */}
            <motion.button
              type="button"
              onClick={onStartVoiceCall}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className={`flex items-center gap-1 px-2.5 py-1 sm:py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                inCall
                  ? "bg-emerald-500/25 text-emerald-300 border-emerald-400/50 shadow-sm shadow-emerald-500/20"
                  : callParticipantsCount > 0
                  ? "bg-emerald-600/30 text-emerald-200 border-emerald-400/50 animate-pulse"
                  : "bg-slate-800/60 hover:bg-emerald-500/15 text-slate-300 hover:text-emerald-300 border-white/10"
              }`}
              title="Group Voice Call"
            >
              <FiPhoneCall className="w-3.5 h-3.5" />
              {callParticipantsCount > 0 && (
                <span className="text-[10px] font-extrabold">{callParticipantsCount}</span>
              )}
            </motion.button>

            <motion.button
              type="button"
              onClick={onStartVideoCall}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className={`flex items-center gap-1 px-2.5 py-1 sm:py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                inCall
                  ? "bg-violet-600/30 text-violet-200 border-violet-400/50"
                  : "bg-slate-800/60 hover:bg-violet-500/15 text-slate-300 hover:text-violet-300 border-white/10"
              }`}
              title="Group Video Call"
            >
              <FiVideo className="w-3.5 h-3.5" />
            </motion.button>

            {/* Customize Chat Area & Box */}
            <motion.button
              type="button"
              onClick={onOpenCustomizer}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="flex items-center gap-1 px-2.5 py-1 sm:py-1.5 rounded-lg bg-slate-800/60 hover:bg-fuchsia-500/15 text-slate-300 hover:text-fuchsia-300 border border-white/10 text-xs font-semibold transition-all cursor-pointer"
              title="Customize Chat Area & Box"
            >
              <FiSliders className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Style</span>
            </motion.button>

            {/* Games Arcade button */}
            <motion.button
              type="button"
              onClick={onOpenGames}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg bg-gradient-to-r from-violet-600/30 to-fuchsia-600/30 border border-violet-400/40 text-xs font-bold text-violet-200 hover:text-white hover:border-violet-300 transition-all cursor-pointer shadow-sm shadow-violet-500/20"
              title="Play Arcade Games (Chess, Tic-Tac-Toe, Sudoku, Snake, Tetris, Connect 4)"
            >
              <ArcadeGamepadIcon className="w-4 h-4 text-violet-300 flex-shrink-0" />
              <span className="hidden xs:inline">Games</span>
            </motion.button>

            {/* Leave room */}
            <motion.button
              type="button"
              onClick={onLeave}
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs font-semibold text-amber-400 hover:bg-amber-500/20 active:scale-95 transition-all cursor-pointer"
              title="Leave Room"
            >
              <FiLogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Leave</span>
            </motion.button>

            {/* Delete account */}
            <motion.button
              type="button"
              onClick={() => setShowDeleteModal(true)}
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg bg-red-500/10 border border-red-500/20 text-xs font-semibold text-red-400 hover:bg-red-500/20 active:scale-95 transition-all cursor-pointer"
              title="Delete your account"
            >
              <FiTrash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Delete</span>
            </motion.button>
          </div>
        </div>
      </div>

      {/* Account Deletion Modal with Verification by Typing Name */}
      <AnimatePresence>
        {showDeleteModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="w-full max-w-md 2xl:max-w-lg p-5 sm:p-6 bg-slate-900 border border-red-500/30 rounded-2xl shadow-2xl space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-red-500/15 flex items-center justify-center text-red-400 flex-shrink-0">
                  <FiAlertTriangle className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white">Delete Account</h3>
                  <p className="text-xs text-slate-400">Permanently delete your user credentials</p>
                </div>
              </div>

              <div className="p-3.5 bg-slate-800/50 border border-slate-700/50 rounded-xl text-xs text-slate-300 space-y-1.5">
                <p>⚠️ Your user account and login cookies will be permanently removed.</p>
                <p>
                  🗑️ All messages sent by you will be <strong>permanently deleted</strong> from all rooms.
                </p>
              </div>

              <div className="space-y-2">
                <label className="text-xs text-slate-300 font-medium block">
                  Extra Verification: Please type your username{" "}
                  <span className="font-bold text-violet-400 bg-violet-500/10 px-1.5 py-0.5 rounded border border-violet-500/20">
                    {userName}
                  </span>{" "}
                  to confirm deletion:
                </label>
                <input
                  type="text"
                  placeholder={`Type "${userName}" here`}
                  value={typedName}
                  onChange={(e) => setTypedName(e.target.value)}
                  autoFocus
                  className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-red-500/50 focus:ring-2 focus:ring-red-500/20"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowDeleteModal(false);
                    setTypedName("");
                  }}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={typedName !== userName}
                  onClick={handleConfirmDelete}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-500 disabled:opacity-40 disabled:hover:bg-red-600 disabled:cursor-not-allowed text-white transition-all shadow-lg shadow-red-600/20 cursor-pointer"
                >
                  Confirm Account Deletion
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
