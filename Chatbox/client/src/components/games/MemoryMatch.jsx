import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import confetti from "canvas-confetti";
import { FiRefreshCw, FiClock, FiAward, FiEye } from "react-icons/fi";
import { soundFx } from "../../utils/soundEffects";
import { loadBest, saveBest } from "../../utils/arcadeStorage";

const EMOJI = ["🚀","🦊","🍕","🎸","🐙","🌵","🍄","⚡","🎲","🦄","🍩","🐳","🔮","🌈","🎯","🦖","🍉","🛸","🧩","🐝"];

export const MEMORY_LEVELS = {
  1: { name: "Warm-up", pairs: 3, cols: 3, peek: 900 },
  2: { name: "Easy", pairs: 4, cols: 4, peek: 850 },
  3: { name: "Casual", pairs: 6, cols: 4, peek: 800 },
  4: { name: "Steady", pairs: 8, cols: 4, peek: 750 },
  5: { name: "Sharp", pairs: 10, cols: 5, peek: 700 },
  6: { name: "Focused", pairs: 12, cols: 6, peek: 650 },
  7: { name: "Expert", pairs: 14, cols: 7, peek: 600 },
  8: { name: "Elite", pairs: 16, cols: 8, peek: 550 },
  9: { name: "Master", pairs: 18, cols: 6, peek: 500 },
  10: { name: "Eidetic", pairs: 20, cols: 8, peek: 450 },
};

function shuffled(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function deal(level) {
  const { pairs } = MEMORY_LEVELS[level];
  return shuffled([...EMOJI.slice(0, pairs), ...EMOJI.slice(0, pairs)]).map((face, id) => ({ id, face }));
}

const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export default function MemoryMatch() {
  const [level, setLevel] = useState(3);
  const [cards, setCards] = useState(() => deal(3));
  const [flipped, setFlipped] = useState([]); // ids currently face up (max 2)
  const [matched, setMatched] = useState(new Set());
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [best, setBest] = useState(() => loadBest("memory_3", 0));
  const [combo, setCombo] = useState(0);
  const [peekingAll, setPeekingAll] = useState(false);
  const [peekUsed, setPeekUsed] = useState(false);
  const lock = useRef(false);
  const cfg = MEMORY_LEVELS[level];
  const done = matched.size === cards.length && cards.length > 0;

  const newGame = useCallback((lv = level) => {
    lock.current = false;
    setCards(deal(lv));
    setFlipped([]);
    setMatched(new Set());
    setMoves(0);
    setSeconds(0);
    setRunning(false);
    setCombo(0);
    setPeekingAll(false);
    setPeekUsed(false);
    setBest(loadBest(`memory_${lv}`, 0));
  }, [level]);

  const changeLevel = (lv) => {
    setLevel(lv);
    newGame(lv);
  };

  useEffect(() => {
    if (!running || done) return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [running, done]);

  // Score = fewer moves is better; stored as the lowest move count.
  useEffect(() => {
    if (!done) return;
    setRunning(false);
    soundFx.playWin();
    confetti({ particleCount: 110, spread: 75, origin: { y: 0.65 } });
    if (!best || moves < best) {
      setBest(moves);
      saveBest(`memory_${level}`, moves);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  const flip = (card) => {
    if (lock.current || flipped.includes(card.id) || matched.has(card.id)) return;
    if (!running) setRunning(true);
    soundFx.playPop();
    const next = [...flipped, card.id];
    setFlipped(next);
    if (next.length < 2) return;

    setMoves((m) => m + 1);
    const [a, b] = next.map((id) => cards[id]);
    lock.current = true;
    if (a.face === b.face) {
      setTimeout(() => {
        setMatched((prev) => new Set([...prev, a.id, b.id]));
        setCombo((c) => c + 1);
        setFlipped([]);
        lock.current = false;
        soundFx.playEat();
      }, 280);
    } else {
      setTimeout(() => {
        setCombo(0);
        setFlipped([]);
        lock.current = false;
      }, cfg.peek);
    }
  };

  const cellSize = useMemo(() => (cfg.cols >= 7 ? "text-lg sm:text-2xl" : cfg.cols >= 5 ? "text-xl sm:text-3xl" : "text-3xl sm:text-4xl"), [cfg.cols]);

  return (
    <div className="w-full max-w-lg mx-auto flex flex-col gap-3 select-none">
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-2 text-center">
          <div className="px-3 py-1.5 rounded-xl bg-white/[0.06] border border-white/10 min-w-[64px]">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Moves</div>
            <div className="font-extrabold text-white tabular-nums">{moves}</div>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-white/[0.06] border border-white/10 min-w-[64px]">
            <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center justify-center gap-1"><FiClock className="w-3 h-3" />Time</div>
            <div className="font-extrabold text-white tabular-nums">{fmt(seconds)}</div>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-violet-500/15 border border-violet-400/30 min-w-[64px]">
            <div className="text-[10px] uppercase tracking-wider text-violet-300 flex items-center justify-center gap-1"><FiAward className="w-3 h-3" />Best</div>
            <div className="font-extrabold text-white tabular-nums">{best || "—"}</div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {combo >= 2 && (
            <span className="px-2 py-1 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-extrabold animate-bounce">
              {combo}x 🔥
            </span>
          )}
          <button
            type="button"
            disabled={peekUsed || done || peekingAll}
            onClick={() => {
              setPeekUsed(true);
              setPeekingAll(true);
              setTimeout(() => setPeekingAll(false), 1400);
            }}
            title="Peek all cards (1.4s)"
            className="p-2.5 rounded-xl bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 hover:bg-cyan-500/25 disabled:opacity-30 cursor-pointer active:scale-95"
          >
            <FiEye className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => newGame()} title="Reshuffle"
          className="p-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white cursor-pointer active:scale-95">
          <FiRefreshCw className="w-4 h-4" />
        </button>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 whitespace-nowrap">Level {level} · {cfg.name}</span>
        <input type="range" min={1} max={10} value={level} onChange={(e) => changeLevel(Number(e.target.value))}
          className="flex-1 accent-violet-500" aria-label="Difficulty level" />
      </div>

      <div className="grid gap-1.5 sm:gap-2 p-2 rounded-2xl bg-slate-900/80 border border-white/10"
        style={{ gridTemplateColumns: `repeat(${cfg.cols}, minmax(0, 1fr))` }}>
        {cards.map((card) => {
          const up = peekingAll || flipped.includes(card.id) || matched.has(card.id);
          const isMatch = matched.has(card.id);
          return (
            <button key={card.id} type="button" onClick={() => flip(card)} aria-label={up ? card.face : "Hidden card"}
              className="aspect-square [perspective:600px] cursor-pointer">
              <div className="relative w-full h-full transition-transform duration-300 [transform-style:preserve-3d]"
                style={{ transform: up ? "rotateY(180deg)" : "rotateY(0deg)" }}>
                <div className="absolute inset-0 rounded-lg sm:rounded-xl bg-gradient-to-br from-violet-600 to-indigo-700 border border-white/15 flex items-center justify-center text-white/60 [backface-visibility:hidden]">
                  ?
                </div>
                <div className={`absolute inset-0 rounded-lg sm:rounded-xl flex items-center justify-center [backface-visibility:hidden] border ${cellSize} ${
                  isMatch ? "bg-emerald-500/20 border-emerald-400/50" : "bg-white/10 border-white/20"
                }`} style={{ transform: "rotateY(180deg)" }}>
                  {card.face}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {done && (
        <div className="text-center text-sm text-emerald-300 font-bold">
          Cleared in {moves} moves · {fmt(seconds)} 🎉
        </div>
      )}
    </div>
  );
}
