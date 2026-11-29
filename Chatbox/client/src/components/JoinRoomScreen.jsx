import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { motion } from "framer-motion";
import { FiHash, FiArrowRight, FiLogOut, FiAlertCircle } from "react-icons/fi";
import { HiOutlineChatBubbleLeftRight } from "react-icons/hi2";
import AnnouncementBanner from "./AnnouncementBanner";

export default function JoinRoomScreen({ isConnected, userName, userId, socket, onJoined, onLogout, announcement }) {
  const cardRef = useRef(null);
  const [roomCode, setRoomCode] = useState("101");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!cardRef.current) return;
    gsap.fromTo(
      cardRef.current,
      { y: 50, opacity: 0, scale: 0.94 },
      { y: 0, opacity: 1, scale: 1, duration: 0.8, ease: "back.out(1.5)" }
    );
  }, []);

  // Strict integer-only filter (no floats, no dots, no chars)
  const handleRoomCodeChange = (e) => {
    const rawVal = e.target.value;
    // Strip everything that is not a digit (0-9)
    const digitsOnly = rawVal.replace(/[^0-9]/g, "");
    setRoomCode(digitsOnly);
    if (rawVal !== digitsOnly) {
      setError("Room code must contain only whole numbers (no letters, symbols, or decimals)");
    } else {
      setError("");
    }
  };

  const handleKeyDown = (e) => {
    // Block '.', ',', 'e', 'E', '+', '-' directly on keyboard
    if (["e", "E", "+", "-", ".", ","].includes(e.key)) {
      e.preventDefault();
      setError("Decimals, signs, and exponential characters are not allowed");
    }
  };

  const handleJoin = (e) => {
    e.preventDefault();
    const cleanCode = roomCode.trim();

    // Verification: must be positive whole number
    if (!cleanCode || !/^\d+$/.test(cleanCode) || parseInt(cleanCode, 10) <= 0) {
      setError("Please enter a valid whole number for room code (e.g. 101, 202)");
      return;
    }

    if (!socket) return;
    setLoading(true);
    setError("");

    socket.emit(
      "join_room",
      { roomCode: cleanCode, userId, userName },
      (ack) => {
        setLoading(false);
        if (ack?.status === "ok") {
          onJoined(cleanCode);
        } else {
          setError(ack?.message || "Failed to join room");
        }
      }
    );
  };

  return (
    <main className="relative flex-1 flex items-center justify-center overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-violet-950">
      {/* Subtle radial glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-violet-600/[0.07] blur-[120px] pointer-events-none" />

      {/* Grid overlay */}
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)",
          backgroundSize: "60px 60px",
        }}
      />

      <div ref={cardRef} className="relative z-10 w-full max-w-md md:max-w-lg 2xl:max-w-xl mx-3 sm:mx-4 flex flex-col items-center">
        {/* Global Announcement Banner (Show only on login & join room pages) */}
        <AnnouncementBanner announcement={announcement} />

        <div className="w-full relative bg-white/[0.06] backdrop-blur-2xl rounded-3xl border border-white/[0.1] shadow-2xl shadow-black/40 overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-indigo-400 to-transparent" />

          <div className="p-6 sm:p-8 2xl:p-12 pt-8 sm:pt-10 2xl:pt-14">
            {/* Header */}
            <div className="text-center mb-6 sm:mb-8 2xl:mb-10">
              <motion.div
                className="inline-flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 2xl:w-20 2xl:h-20 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-xl shadow-indigo-500/30 mb-4"
                whileHover={{ rotate: [0, -8, 8, -4, 0], scale: 1.05 }}
                transition={{ duration: 0.5 }}
              >
                <HiOutlineChatBubbleLeftRight className="w-7 h-7 sm:w-8 sm:h-8 2xl:w-10 2xl:h-10 text-white" />
              </motion.div>

              <h2 className="text-xl sm:text-2xl 2xl:text-3xl font-bold text-white mb-1 tracking-tight">Join a Room</h2>
              <p className="text-xs sm:text-sm 2xl:text-base text-slate-400">
                Logged in as <span className="text-violet-400 font-semibold">{userName}</span>
              </p>
            </div>

            {/* Logged-in user pill */}
            <div className="flex items-center justify-between mb-4 sm:mb-6 px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-xl bg-white/[0.04] border border-white/[0.08]">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div className="w-8 h-8 sm:w-9 sm:h-9 2xl:w-11 2xl:h-11 rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center text-xs sm:text-sm font-bold text-white uppercase flex-shrink-0">
                  {userName?.[0] || "?"}
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-semibold text-white truncate">{userName}</p>
                  <p className="text-[10px] sm:text-xs text-slate-500">User ID #{userId}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium text-slate-400 hover:text-red-400 hover:bg-red-500/10 active:scale-95 transition-all cursor-pointer flex-shrink-0"
              >
                <FiLogOut className="w-3.5 h-3.5" />
                <span className="hidden xs:inline">Logout</span>
              </button>
            </div>

            {/* Error banner */}
            {error && (
              <div className="mb-4 flex items-center gap-2 px-3.5 sm:px-4 py-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-xs sm:text-sm text-red-400">
                <FiAlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleJoin} className="space-y-4 sm:space-y-6">
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-xs 2xl:text-sm font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <FiHash className="w-3.5 h-3.5" /> Room Code (Number only)
                  </label>
                  <span className="text-[10px] sm:text-xs text-slate-500 font-mono">0-9 only</span>
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  placeholder="e.g. 101, 202, 5001"
                  value={roomCode}
                  onChange={handleRoomCodeChange}
                  onKeyDown={handleKeyDown}
                  required
                  autoFocus
                  className="w-full px-3.5 sm:px-4 py-3 sm:py-3.5 2xl:py-4 bg-white/[0.06] border border-white/[0.1] rounded-xl text-white placeholder-slate-500 text-sm sm:text-base 2xl:text-lg focus:outline-none focus:border-indigo-500/50 focus:ring-2 focus:ring-indigo-500/20 transition-all font-mono"
                />
              </div>

              <motion.button
                type="submit"
                disabled={!isConnected || loading || !roomCode.trim()}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="relative w-full py-3.5 sm:py-4 2xl:py-5 rounded-xl text-white font-semibold text-sm sm:text-base 2xl:text-lg tracking-wide overflow-hidden disabled:opacity-40 disabled:cursor-not-allowed group cursor-pointer"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600" />
                <div className="absolute inset-0 bg-gradient-to-r from-indigo-500 via-violet-500 to-purple-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                <span className="relative flex items-center justify-center gap-2">
                  {loading ? (
                    <>
                      <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                      Joining Room...
                    </>
                  ) : (
                    <>
                      Enter Room #{roomCode || "..."}
                      <FiArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </>
                  )}
                </span>
              </motion.button>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}
