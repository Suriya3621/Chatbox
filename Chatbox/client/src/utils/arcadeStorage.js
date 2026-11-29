// Tiny safe wrapper around localStorage for arcade best scores.
export function loadBest(key, fallback = 0) {
  try {
    const raw = localStorage.getItem(`chatbox_best_${key}`);
    const n = raw === null ? fallback : Number(raw);
    return Number.isFinite(n) ? n : fallback;
  } catch {
    return fallback;
  }
}

export function saveBest(key, value) {
  try {
    localStorage.setItem(`chatbox_best_${key}`, String(value));
  } catch {
    /* storage unavailable (private mode) - ignore */
  }
}
