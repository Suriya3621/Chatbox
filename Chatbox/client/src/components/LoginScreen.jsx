import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { motion } from "framer-motion";
import { FiUser, FiArrowRight, FiZap } from "react-icons/fi";
import { HiOutlineSparkles } from "react-icons/hi2";
import AnnouncementBanner from "./AnnouncementBanner";

export default function LoginScreen({ isConnected, onLogin, announcement }) {
  const cardRef = useRef(null);
  const particlesRef = useRef(null);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!cardRef.current) return;
    gsap.fromTo(
      cardRef.current,
      { y: 60, opacity: 0, scale: 0.92 },
      { y: 0, opacity: 1, scale: 1, duration: 0.9, ease: "back.out(1.6)" }
    );
  }, []);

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

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    setError("");
    try {
      await onLogin(name.trim());
    } catch (err) {
      setError(err.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative flex-1 flex items-center justify-center overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-violet-950">
      {/* Background particles */}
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
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)",
          backgroundSize: "60px 60px",
        }}
      />

      {/* Card */}
      <div ref={cardRef} className="relative z-10 w-full max-w-md md:max-w-lg 2xl:max-w-xl mx-3 sm:mx-4 flex flex-col items-center">
        {/* Global Announcement Banner (Show only on login & join room pages) */}
        <AnnouncementBanner announcement={announcement} />

        <div className="w-full relative bg-white/[0.06] backdrop-blur-2xl rounded-3xl border border-white/[0.1] shadow-2xl shadow-black/40 overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-violet-400 to-transparent" />

          <div className="p-6 sm:p-8 2xl:p-12 pt-8 sm:pt-10 2xl:pt-14">
            {/* Header */}
            <div className="text-center mb-6 sm:mb-8 2xl:mb-10">
              <motion.div
                className="inline-flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 2xl:w-20 2xl:h-20 rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 shadow-xl shadow-violet-500/30 mb-4"
                whileHover={{ rotate: [0, -10, 10, -5, 0], scale: 1.05 }}
                transition={{ duration: 0.5 }}
              >
                <HiOutlineSparkles className="w-7 h-7 sm:w-8 sm:h-8 2xl:w-10 2xl:h-10 text-white" />
              </motion.div>
              <h2 className="text-xl sm:text-2xl 2xl:text-3xl font-bold text-white mb-1 tracking-tight">Welcome to Chatbox</h2>
              <p className="text-xs sm:text-sm 2xl:text-base text-slate-400">Enter your username to get started</p>
            </div>

            {/* Error */}
            {error && (
              <div className="mb-4 px-4 py-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-xs sm:text-sm text-red-400">
                {error}
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
              <div className="space-y-2">
                <label className="text-xs 2xl:text-sm font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <FiUser className="w-3.5 h-3.5" /> Username
                </label>
                <div className="relative group">
                  <input
                    type="text"
                    placeholder="What should we call you?"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={30}
                    required
                    autoFocus
                    className="w-full px-3.5 sm:px-4 py-3 sm:py-3.5 2xl:py-4 bg-white/[0.06] border border-white/[0.1] rounded-xl text-white placeholder-slate-500 text-sm sm:text-base 2xl:text-lg focus:outline-none focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20 transition-all"
                  />
                  <div className="absolute inset-0 rounded-xl bg-gradient-to-r from-violet-500/10 to-indigo-500/10 opacity-0 group-focus-within:opacity-100 transition-opacity -z-10" />
                </div>
              </div>

              <motion.button
                type="submit"
                disabled={!isConnected || loading || !name.trim()}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="relative w-full py-3.5 sm:py-4 2xl:py-5 rounded-xl text-white font-semibold text-sm sm:text-base 2xl:text-lg tracking-wide overflow-hidden disabled:opacity-40 disabled:cursor-not-allowed group cursor-pointer"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-violet-600 via-indigo-600 to-purple-600 transition-all" />
                <div className="absolute inset-0 bg-gradient-to-r from-violet-500 via-indigo-500 to-purple-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                <span className="relative flex items-center justify-center gap-2">
                  {loading ? (
                    <>
                      <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                      Signing in...
                    </>
                  ) : isConnected ? (
                    <>
                      <FiZap className="w-4 h-4" />
                      Continue
                      <FiArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </>
                  ) : (
                    "Connecting to server..."
                  )}
                </span>
              </motion.button>
            </form>

            {/* Footer info */}
            <p className="text-center text-xs 2xl:text-sm text-slate-500 mt-4 sm:mt-6">
              Your session is saved in cookies — you'll stay logged in.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
