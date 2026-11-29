import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { motion } from "framer-motion";
import { FiUser, FiHash, FiArrowRight, FiZap } from "react-icons/fi";
import { HiOutlineSparkles } from "react-icons/hi2";

export default function JoinScreen({ isConnected, userName, setUserName, roomCode, setRoomCode, onJoin }) {
  const cardRef = useRef(null);
  const particlesRef = useRef(null);
  const [isHovering, setIsHovering] = useState(false);

  useEffect(() => {
    if (!cardRef.current) return;
    gsap.fromTo(
      cardRef.current,
      { y: 60, opacity: 0, scale: 0.92 },
      { y: 0, opacity: 1, scale: 1, duration: 0.9, ease: "back.out(1.6)" }
    );
  }, []);

  // Floating background particles
  useEffect(() => {
    if (!particlesRef.current) return;
    const particles = particlesRef.current.querySelectorAll(".particle");
    particles.forEach((p, i) => {
      gsap.to(p, {
        y: `random(-80, 80)`,
        x: `random(-40, 40)`,
        rotation: `random(-180, 180)`,
        duration: `random(4, 8)`,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
        delay: i * 0.4,
      });
    });
  }, []);

  const quickUsers = [
    { name: "Suriya", emoji: "🔥" },
    { name: "Bavi", emoji: "✨" },
  ];

  return (
    <main className="relative flex-1 flex items-center justify-center overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-violet-950">
      {/* Background animated particles */}
      <div ref={particlesRef} className="absolute inset-0 overflow-hidden pointer-events-none">
        {[...Array(6)].map((_, i) => (
          <div
            key={i}
            className="particle absolute rounded-full opacity-20"
            style={{
              width: `${60 + i * 30}px`,
              height: `${60 + i * 30}px`,
              background: `radial-gradient(circle, ${
                i % 2 === 0 ? "rgba(139,92,246,0.3)" : "rgba(99,102,241,0.25)"
              }, transparent)`,
              left: `${10 + i * 15}%`,
              top: `${15 + (i % 3) * 25}%`,
            }}
          />
        ))}
      </div>

      {/* Grid overlay */}
      <div className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)",
          backgroundSize: "60px 60px",
        }}
      />

      {/* Card */}
      <div ref={cardRef} className="relative z-10 w-full max-w-md mx-4">
        <div className="relative bg-white/[0.06] backdrop-blur-2xl rounded-3xl border border-white/[0.1] shadow-2xl shadow-black/40 overflow-hidden">
          {/* Top shimmer accent */}
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-violet-400 to-transparent" />

          <div className="p-8 pt-10">
            {/* Header */}
            <div className="text-center mb-8">
              <motion.div
                className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 shadow-xl shadow-violet-500/30 mb-4"
                whileHover={{ rotate: [0, -10, 10, -5, 0], scale: 1.05 }}
                transition={{ duration: 0.5 }}
              >
                <HiOutlineSparkles className="w-8 h-8 text-white" />
              </motion.div>
              <h2 className="text-2xl font-bold text-white mb-1 tracking-tight">Join a Room</h2>
              <p className="text-sm text-slate-400">Connect, chat, and collaborate in real-time</p>
            </div>

            {/* Form */}
            <form onSubmit={onJoin} className="space-y-5">
              {/* Username */}
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <FiUser className="w-3.5 h-3.5" /> Username
                </label>
                <div className="relative group">
                  <input
                    type="text"
                    placeholder="Enter your name..."
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    maxLength={30}
                    required
                    className="w-full px-4 py-3.5 bg-white/[0.06] border border-white/[0.1] rounded-xl text-white placeholder-slate-500 text-sm focus:outline-none focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20 transition-all"
                  />
                  <div className="absolute inset-0 rounded-xl bg-gradient-to-r from-violet-500/10 to-indigo-500/10 opacity-0 group-focus-within:opacity-100 transition-opacity -z-10" />
                </div>
              </div>

              {/* Room Code */}
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <FiHash className="w-3.5 h-3.5" /> Room Code
                </label>
                <input
                  type="number"
                  placeholder="e.g. 101"
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value)}
                  required
                  className="w-full px-4 py-3.5 bg-white/[0.06] border border-white/[0.1] rounded-xl text-white placeholder-slate-500 text-sm focus:outline-none focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20 transition-all"
                />
              </div>

              {/* Quick Presets */}
              <div className="flex items-center gap-2 pt-1">
                <span className="text-xs text-slate-500">Quick pick:</span>
                {quickUsers.map((u) => (
                  <button
                    key={u.name}
                    type="button"
                    onClick={() => setUserName(u.name)}
                    className="px-3 py-1.5 rounded-full bg-violet-500/10 border border-violet-500/20 text-xs font-medium text-violet-300 hover:bg-violet-500/20 hover:border-violet-400/30 transition-all"
                  >
                    {u.emoji} {u.name}
                  </button>
                ))}
              </div>

              {/* Submit */}
              <motion.button
                type="submit"
                disabled={!isConnected}
                onHoverStart={() => setIsHovering(true)}
                onHoverEnd={() => setIsHovering(false)}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="relative w-full py-4 rounded-xl text-white font-semibold text-sm tracking-wide overflow-hidden disabled:opacity-40 disabled:cursor-not-allowed group"
              >
                {/* Button gradient background */}
                <div className="absolute inset-0 bg-gradient-to-r from-violet-600 via-indigo-600 to-purple-600 transition-all" />
                <div className="absolute inset-0 bg-gradient-to-r from-violet-500 via-indigo-500 to-purple-500 opacity-0 group-hover:opacity-100 transition-opacity" />

                {/* Shine sweep on hover */}
                {isHovering && (
                  <motion.div
                    className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent"
                    initial={{ x: "-100%" }}
                    animate={{ x: "100%" }}
                    transition={{ duration: 0.6, ease: "easeInOut" }}
                  />
                )}

                <span className="relative flex items-center justify-center gap-2">
                  {isConnected ? (
                    <>
                      <FiZap className="w-4 h-4" />
                      Join Room
                      <FiArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </>
                  ) : (
                    <>Connecting to server...</>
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
