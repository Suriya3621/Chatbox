import { motion, AnimatePresence } from "framer-motion";
import { FiX, FiSliders, FiRotateCcw, FiCheck } from "react-icons/fi";
import { CUSTOMIZATION_PRESETS } from "../hooks/useChatCustomization";

function OptionGroup({ label, options, value, onChange }) {
  return (
    <div className="space-y-1.5">
      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
        {label}
      </span>
      <div className="grid grid-cols-3 gap-1.5">
        {options.map((opt) => {
          const active = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              className={`px-2.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                active
                  ? "bg-violet-600/30 border-violet-400 text-white shadow-sm shadow-violet-500/20"
                  : "bg-slate-800/60 border-white/10 text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              {opt.icon && <span>{opt.icon}</span>}
              <span className="truncate">{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ToggleRow({ label, description, checked, onChange }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-slate-800/50 border border-white/10 hover:border-white/20 transition-all cursor-pointer text-left"
    >
      <div>
        <div className="text-xs font-semibold text-slate-200">{label}</div>
        {description && <div className="text-[10px] text-slate-400">{description}</div>}
      </div>
      <div
        className={`w-9 h-5 rounded-full transition-colors p-0.5 flex items-center ${
          checked ? "bg-violet-600 justify-end" : "bg-slate-700 justify-start"
        }`}
      >
        <div className="w-4 h-4 rounded-full bg-white shadow-sm" />
      </div>
    </button>
  );
}

export default function ChatCustomizerModal({
  isOpen,
  onClose,
  customization,
  onUpdate,
  onApplyPreset,
  onReset,
}) {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
          <div className="flex-1" onClick={onClose} />
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
            className="w-full max-w-sm sm:max-w-md h-full bg-slate-950/95 border-l border-white/15 shadow-2xl backdrop-blur-2xl flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/10 bg-white/[0.02]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-600 flex items-center justify-center text-white shadow-md">
                  <FiSliders className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Customize Chat Area & Box</h3>
                  <p className="text-[11px] text-slate-400">Live preview • Saved automatically</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onReset}
                  className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
                  title="Reset to default"
                >
                  <FiRotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
                  title="Close"
                >
                  <FiX className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              {/* Quick Presets */}
              <div className="space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-violet-300">
                  Quick Presets
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {CUSTOMIZATION_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onApplyPreset(preset.config)}
                      className="p-2.5 rounded-xl bg-slate-900/90 border border-white/10 hover:border-violet-400/50 hover:bg-violet-500/10 transition-all text-left cursor-pointer group"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-white flex items-center gap-1.5">
                          <span>{preset.emoji}</span>
                          <span>{preset.name}</span>
                        </span>
                        <FiCheck className="w-3.5 h-3.5 text-violet-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                      <p className="text-[10px] text-slate-400 mt-0.5 truncate">{preset.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Chat Area Section */}
              <div className="space-y-3.5 pt-2 border-t border-white/10">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-cyan-300">
                  Chat Area
                </h4>

                <OptionGroup
                  label="Area Wallpaper"
                  value={customization.areaBackground}
                  onChange={(v) => onUpdate({ areaBackground: v })}
                  options={[
                    { value: "default", label: "Clean", icon: "🌑" },
                    { value: "dots", label: "Dots", icon: "⁙" },
                    { value: "grid", label: "Cyber Grid", icon: "▦" },
                    { value: "aurora", label: "Aurora", icon: "🌌" },
                    { value: "stars", label: "Starfield", icon: "✨" },
                    { value: "glass", label: "Frosted", icon: "🧊" },
                  ]}
                />

                <OptionGroup
                  label="Message Bubble Style"
                  value={customization.bubbleStyle}
                  onChange={(v) => onUpdate({ bubbleStyle: v })}
                  options={[
                    { value: "glass", label: "Glass" },
                    { value: "neon", label: "Neon" },
                    { value: "gradient", label: "Gradient" },
                    { value: "cyber", label: "Cyber" },
                    { value: "minimal", label: "Minimal" },
                  ]}
                />

                <OptionGroup
                  label="Bubble Shape"
                  value={customization.bubbleRadius}
                  onChange={(v) => onUpdate({ bubbleRadius: v })}
                  options={[
                    { value: "rounded", label: "Rounded" },
                    { value: "pill", label: "Pill" },
                    { value: "sharp", label: "Sharp" },
                  ]}
                />

                <OptionGroup
                  label="Density"
                  value={customization.chatDensity}
                  onChange={(v) => onUpdate({ chatDensity: v })}
                  options={[
                    { value: "compact", label: "Compact" },
                    { value: "comfortable", label: "Normal" },
                    { value: "cozy", label: "Cozy" },
                  ]}
                />

                <OptionGroup
                  label="Font Size"
                  value={customization.fontSize}
                  onChange={(v) => onUpdate({ fontSize: v })}
                  options={[
                    { value: "sm", label: "Small" },
                    { value: "base", label: "Medium" },
                    { value: "lg", label: "Large" },
                  ]}
                />

                <OptionGroup
                  label="Chat Area Width"
                  value={customization.chatWidth}
                  onChange={(v) => onUpdate({ chatWidth: v })}
                  options={[
                    { value: "narrow", label: "Narrow" },
                    { value: "balanced", label: "Balanced" },
                    { value: "wide", label: "Wide" },
                  ]}
                />

                <div className="space-y-2 pt-1">
                  <ToggleRow
                    label="Show Sender Avatars"
                    checked={customization.showAvatars}
                    onChange={(v) => onUpdate({ showAvatars: v })}
                  />
                  <ToggleRow
                    label="Show Message Timestamps"
                    checked={customization.showTimestamps}
                    onChange={(v) => onUpdate({ showTimestamps: v })}
                  />
                </div>
              </div>

              {/* Chat Box (Input) Section */}
              <div className="space-y-3.5 pt-3 border-t border-white/10">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-fuchsia-300">
                  Chat Box (Input)
                </h4>

                <OptionGroup
                  label="Chat Box Style"
                  value={customization.chatBoxStyle}
                  onChange={(v) => onUpdate({ chatBoxStyle: v })}
                  options={[
                    { value: "glass", label: "Glass" },
                    { value: "neon", label: "Neon" },
                    { value: "pill", label: "Pill" },
                    { value: "matte", label: "Matte" },
                    { value: "minimal", label: "Minimal" },
                  ]}
                />

                <div className="space-y-2 pt-1">
                  <ToggleRow
                    label="Accent Glow Effect"
                    description="Subtle neon shimmer on chat box & bubbles"
                    checked={customization.accentGlow}
                    onChange={(v) => onUpdate({ accentGlow: v })}
                  />
                  <ToggleRow
                    label="Show Character Counter"
                    description="Display live character & word count"
                    checked={customization.showCharCount}
                    onChange={(v) => onUpdate({ showCharCount: v })}
                  />
                  <ToggleRow
                    label="Enter to Send"
                    description="Disable to require Ctrl+Enter for sending"
                    checked={customization.sendOnEnter}
                    onChange={(v) => onUpdate({ sendOnEnter: v })}
                  />
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
