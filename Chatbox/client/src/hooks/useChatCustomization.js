import { useState, useCallback } from "react";

const STORAGE_KEY = "chatbox_ui_customization";

export const DEFAULT_CUSTOMIZATION = {
  areaBackground: "default", // "default" | "dots" | "grid" | "aurora" | "stars" | "glass"
  bubbleStyle: "glass", // "glass" | "neon" | "minimal" | "cyber" | "gradient"
  bubbleRadius: "rounded", // "rounded" | "pill" | "sharp"
  chatDensity: "comfortable", // "compact" | "comfortable" | "cozy"
  fontSize: "base", // "sm" | "base" | "lg"
  chatWidth: "balanced", // "narrow" | "balanced" | "wide"
  showAvatars: true,
  showTimestamps: true,
  chatBoxStyle: "glass", // "glass" | "neon" | "pill" | "matte" | "minimal"
  showCharCount: false,
  sendOnEnter: true,
  accentGlow: true,
};

export const CUSTOMIZATION_PRESETS = [
  {
    id: "cyber-glass",
    name: "Cyber Glass",
    desc: "Balanced glassmorphic default",
    emoji: "✨",
    config: { ...DEFAULT_CUSTOMIZATION },
  },
  {
    id: "neon-arcade",
    name: "Neon Arcade",
    desc: "Aurora glow + neon borders",
    emoji: "⚡",
    config: {
      ...DEFAULT_CUSTOMIZATION,
      areaBackground: "aurora",
      bubbleStyle: "neon",
      chatBoxStyle: "neon",
      accentGlow: true,
    },
  },
  {
    id: "cyber-grid",
    name: "Cyber Matrix",
    desc: "Sharp cyber edges & grid",
    emoji: "🕸️",
    config: {
      ...DEFAULT_CUSTOMIZATION,
      areaBackground: "grid",
      bubbleStyle: "cyber",
      bubbleRadius: "sharp",
      chatBoxStyle: "matte",
      chatDensity: "compact",
    },
  },
  {
    id: "cozy-lounge",
    name: "Cozy Lounge",
    desc: "Pill bubbles & spacious feel",
    emoji: "🛋️",
    config: {
      ...DEFAULT_CUSTOMIZATION,
      areaBackground: "dots",
      bubbleStyle: "gradient",
      bubbleRadius: "pill",
      chatDensity: "cozy",
      fontSize: "lg",
      chatBoxStyle: "pill",
    },
  },
  {
    id: "zen-minimal",
    name: "Zen Minimal",
    desc: "Distraction-free clean layout",
    emoji: "🌿",
    config: {
      ...DEFAULT_CUSTOMIZATION,
      areaBackground: "default",
      bubbleStyle: "minimal",
      chatBoxStyle: "minimal",
      chatDensity: "compact",
      accentGlow: false,
    },
  },
];

function loadSaved() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CUSTOMIZATION;
    return { ...DEFAULT_CUSTOMIZATION, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_CUSTOMIZATION;
  }
}

export function useChatCustomization() {
  const [customization, setCustomization] = useState(loadSaved);

  const updateCustomization = useCallback((patch) => {
    setCustomization((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  }, []);

  const applyPreset = useCallback((presetConfig) => {
    const next = { ...DEFAULT_CUSTOMIZATION, ...presetConfig };
    setCustomization(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const resetCustomization = useCallback(() => {
    setCustomization(DEFAULT_CUSTOMIZATION);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_CUSTOMIZATION));
    } catch {
      // ignore
    }
  }, []);

  return {
    customization,
    updateCustomization,
    applyPreset,
    resetCustomization,
  };
}
