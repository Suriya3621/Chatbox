import { useState, useEffect, useRef } from "react";
import gsap from "gsap";
import {
  FiMessageCircle,
  FiWifi,
  FiWifiOff,
  FiVolume2,
  FiVolumeX,
  FiActivity,
  FiDroplet,
  FiCheck,
} from "react-icons/fi";
import { HiOutlineLogout } from "react-icons/hi";

export default function Header({
  isConnected,
  userName,
  userId,
  latencyMs,
  isMuted,
  onToggleMute,
  onLogout,
  theme,
  onChangeTheme,
  themes = [],
}) {
  const [showThemeMenu, setShowThemeMenu] = useState(false);
  const themeMenuRef = useRef(null);
  const logoRef = useRef(null);
  const dotRef = useRef(null);

  // Close theme menu on outside click
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (themeMenuRef.current && !themeMenuRef.current.contains(e.target)) {
        setShowThemeMenu(false);
      }
    };
    if (showThemeMenu) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [showThemeMenu]);

  useEffect(() => {
    if (!logoRef.current) return;
    gsap.fromTo(
      logoRef.current,
      { x: -30, opacity: 0 },
      { x: 0, opacity: 1, duration: 0.7, ease: "back.out(1.4)" }
    );
  }, []);

  useEffect(() => {
    if (!dotRef.current) return;
    if (isConnected) {
      gsap.to(dotRef.current, {
        boxShadow: "0 0 12px 3px rgba(34,197,94,0.6)",
        duration: 0.8,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });
    } else {
      gsap.killTweensOf(dotRef.current);
      gsap.set(dotRef.current, { boxShadow: "none" });
    }
  }, [isConnected]);

  return (
    <header
      className="sticky top-0 z-50 px-3 sm:px-6 py-2.5 sm:py-3.5 border-b border-white/10 shadow-lg backdrop-blur-md transition-colors duration-300"
      style={{
        background:
          "var(--theme-header, linear-gradient(to right, #1e1b4b, #2e1065, #3b0764))",
      }}
    >
      <div className="max-w-7xl 2xl:max-w-[1800px] 3xl:max-w-[2400px] mx-auto w-full flex items-center justify-between gap-2 sm:gap-4">
        {/* Left – Brand */}
        <div ref={logoRef} className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
          <div className="flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 shadow-md shadow-violet-500/30 flex-shrink-0">
            <FiMessageCircle className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
          </div>
          <div className="leading-tight">
            <h1 className="text-base sm:text-lg lg:text-xl font-bold text-white tracking-tight flex items-center gap-1.5">
              <span>Chatbox</span>
              <span className="text-[10px] sm:text-[11px] font-semibold text-emerald-400 bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.5 rounded-full uppercase tracking-wider">
                v2.0 Pro
              </span>
            </h1>
            <span className="hidden sm:inline-block text-[10px] sm:text-[11px] font-medium text-violet-300/70 tracking-wide">
              Ultra-Responsive Real-Time Chat & Arcade
            </span>
          </div>
        </div>

        {/* Right – Status & Session */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 flex-shrink-0">
          {/* Dynamic Theme Switcher */}
          <div className="relative" ref={themeMenuRef}>
            <button
              type="button"
              onClick={() => setShowThemeMenu((v) => !v)}
              className="flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/[0.07] hover:bg-white/15 active:scale-95 text-slate-300 hover:text-white transition-all cursor-pointer border border-white/10"
              title="Change Visual Theme"
            >
              <FiDroplet className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-cyan-300" />
            </button>

            {/* Theme Dropdown Modal */}
            {showThemeMenu && (
              <div className="absolute right-0 mt-2 w-48 sm:w-56 py-2 max-h-[70dvh] overflow-y-auto bg-slate-900/95 border border-white/15 rounded-2xl shadow-2xl backdrop-blur-2xl z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="px-3 py-1.5 border-b border-white/10 mb-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Select Theme
                  </span>
                </div>
                {themes.map((t) => {
                  const isCurrent = theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        onChangeTheme(t.id);
                        setShowThemeMenu(false);
                      }}
                      className={`w-full px-3 py-2 text-xs flex items-center justify-between hover:bg-white/10 transition-colors cursor-pointer ${
                        isCurrent ? "font-bold text-white bg-white/[0.08]" : "text-slate-300"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-white/30 flex-shrink-0"
                          style={{ backgroundColor: t.primary }}
                        />
                        <span>{t.name}</span>
                      </div>
                      {isCurrent && <FiCheck className="w-4 h-4 text-emerald-400" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Sound FX Toggle */}
          <button
            type="button"
            onClick={onToggleMute}
            className="flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/[0.07] hover:bg-white/15 active:scale-95 text-slate-300 hover:text-white transition-all cursor-pointer border border-white/10"
            title={isMuted ? "Unmute Sound FX" : "Mute Sound FX"}
          >
            {isMuted ? (
              <FiVolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400" />
            ) : (
              <FiVolume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-violet-300" />
            )}
          </button>

          {/* Connection Status & Ping */}
          <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full bg-white/[0.07] border border-white/10 backdrop-blur text-xs">
            <div
              ref={dotRef}
              className={`w-2 sm:w-2.5 h-2 sm:h-2.5 rounded-full transition-colors ${
                isConnected ? "bg-green-400" : "bg-red-400"
              }`}
            />
            <span className="hidden sm:inline text-xs font-medium text-slate-300">
              {isConnected ? "Online" : "Offline"}
            </span>
            {isConnected && latencyMs !== null && (
              <span className="hidden md:flex items-center gap-0.5 text-[10px] font-mono font-medium text-emerald-300/90 pl-1 border-l border-white/15">
                <FiActivity className="w-2.5 h-2.5" />
                {latencyMs}ms
              </span>
            )}
            {isConnected ? (
              <FiWifi className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-green-400" />
            ) : (
              <FiWifiOff className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-red-400" />
            )}
          </div>

          {/* User Session Pill */}
          {userId && (
            <div className="flex items-center gap-1.5 sm:gap-2.5 pl-2 sm:pl-3 pr-1 sm:pr-1.5 py-1 rounded-full bg-white/[0.07] border border-white/10 backdrop-blur">
              <div className="flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 text-[10px] sm:text-[11px] font-bold text-white uppercase flex-shrink-0">
                {userName?.[0] || "?"}
              </div>
              <span className="text-xs sm:text-sm font-medium text-slate-200 max-w-[70px] sm:max-w-[120px] md:max-w-[180px] 2xl:max-w-[240px] truncate">
                {userName}
              </span>
              <button
                type="button"
                onClick={onLogout}
                title="Logout & clear cookies"
                className="flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-full hover:bg-red-500/20 active:scale-95 transition-all group cursor-pointer flex-shrink-0"
              >
                <HiOutlineLogout className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 group-hover:text-red-400 transition-colors" />
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
