import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FiInfo,
  FiAlertTriangle,
  FiAlertOctagon,
  FiCheckCircle,
  FiX,
  FiBell,
} from "react-icons/fi";

const TYPE_CONFIG = {
  info: {
    icon: FiInfo,
    badgeBg: "bg-cyan-500/15 border-cyan-400/30 text-cyan-300",
    border: "border-cyan-500/40",
    glow: "shadow-cyan-500/20",
    accent: "text-cyan-400",
    gradient: "from-cyan-950/80 via-slate-900/90 to-indigo-950/80",
    titleColor: "text-cyan-200",
  },
  warning: {
    icon: FiAlertTriangle,
    badgeBg: "bg-amber-500/15 border-amber-400/30 text-amber-300",
    border: "border-amber-500/40",
    glow: "shadow-amber-500/20",
    accent: "text-amber-400",
    gradient: "from-amber-950/80 via-slate-900/90 to-orange-950/80",
    titleColor: "text-amber-200",
  },
  danger: {
    icon: FiAlertOctagon,
    badgeBg: "bg-red-500/15 border-red-400/30 text-red-300",
    border: "border-red-500/40",
    glow: "shadow-red-500/20",
    accent: "text-red-400",
    gradient: "from-red-950/80 via-slate-900/90 to-rose-950/80",
    titleColor: "text-red-200",
  },
  alert: {
    icon: FiAlertOctagon,
    badgeBg: "bg-red-500/15 border-red-400/30 text-red-300",
    border: "border-red-500/40",
    glow: "shadow-red-500/20",
    accent: "text-red-400",
    gradient: "from-red-950/80 via-slate-900/90 to-rose-950/80",
    titleColor: "text-red-200",
  },
  success: {
    icon: FiCheckCircle,
    badgeBg: "bg-emerald-500/15 border-emerald-400/30 text-emerald-300",
    border: "border-emerald-500/40",
    glow: "shadow-emerald-500/20",
    accent: "text-emerald-400",
    gradient: "from-emerald-950/80 via-slate-900/90 to-teal-950/80",
    titleColor: "text-emerald-200",
  },
};

export default function AnnouncementBanner({ announcement }) {
  const [isDismissed, setIsDismissed] = useState(false);

  if (!announcement || isDismissed) return null;

  const type = announcement.type?.toLowerCase() || "info";
  const conf = TYPE_CONFIG[type] || TYPE_CONFIG.info;
  const IconComponent = conf.icon;

  const formattedDate = announcement.created_at
    ? new Date(announcement.created_at).toLocaleDateString([], {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -16, scale: 0.98 }}
        className="w-full max-w-xl mx-auto px-3 sm:px-4 mb-4 sm:mb-6"
      >
        <div
          className={`relative rounded-2xl border ${conf.border} bg-gradient-to-r ${conf.gradient} backdrop-blur-xl p-3.5 sm:p-4 shadow-xl ${conf.glow} overflow-hidden`}
        >
          {/* Subtle pulse line */}
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-white/30 to-transparent animate-pulse" />

          <div className="flex items-start gap-3">
            <div
              className={`flex-shrink-0 w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center border ${conf.badgeBg}`}
            >
              <IconComponent className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>

            <div className="flex-1 min-w-0 pr-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/10 text-white/90">
                  <FiBell className="w-2.5 h-2.5" />
                  Official Announcement
                </span>
                {formattedDate && (
                  <span className="text-[10px] text-slate-400 font-mono">
                    {formattedDate}
                  </span>
                )}
              </div>

              <h4 className={`text-xs sm:text-sm font-bold ${conf.titleColor} tracking-tight`}>
                {announcement.title}
              </h4>
              <p className="text-xs text-slate-300 mt-0.5 leading-relaxed break-words whitespace-pre-wrap">
                {announcement.message}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsDismissed(true)}
              className="flex-shrink-0 p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              title="Dismiss announcement"
            >
              <FiX className="w-4 h-4" />
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
