import { useState, useEffect, useCallback, useRef } from "react";
import confetti from "canvas-confetti";
import { FiRefreshCw, FiRotateCcw, FiAward, FiZap, FiArrowUp, FiArrowDown, FiArrowLeft, FiArrowRight } from "react-icons/fi";
import { soundFx } from "../../utils/soundEffects";
import { loadBest, saveBest } from "../../utils/arcadeStorage";

const SIZES = { 4: "Classic 4×4", 5: "Big 5×5", 6: "Huge 6×6" };

function emptyBoard(n) {
  return Array.from({ length: n }, () => Array(n).fill(0));
}

function spawn(board, count = 1) {
  const next = board.map((r) => [...r]);
  const fresh = [];
  for (let i = 0; i < count; i++) {
    const empties = [];
    next.forEach((row, r) => row.forEach((v, c) => v === 0 && empties.push([r, c])));
    if (!empties.length) break;
    const [r, c] = empties[Math.floor(Math.random() * empties.length)];
    next[r][c] = Math.random() < 0.9 ? 2 : 4;
    fresh.push(`${r}-${c}`);
  }
  return { board: next, fresh };
}

function slideRowLeft(row) {
  const tiles = row.filter(Boolean);
  const out = [];
  let gained = 0;
  const merged = [];
  for (let i = 0; i < tiles.length; i++) {
    if (tiles[i] === tiles[i + 1]) {
      const v = tiles[i] * 2;
      out.push(v);
      merged.push(out.length - 1);
      gained += v;
      i++;
    } else {
      out.push(tiles[i]);
    }
  }
  while (out.length < row.length) out.push(0);
  return { row: out, gained, merged };
}

const rotate = (b) => b[0].map((_, c) => b.map((row) => row[c]).reverse()); // 90° clockwise

function move(board, dir) {
  // normalise every direction to "left" by rotating
  const turns = { left: 0, down: 1, right: 2, up: 3 }[dir];
  let b = board.map((r) => [...r]);
  for (let i = 0; i < turns; i++) b = rotate(b);
  let gained = 0;
  const mergedCells = [];
  b = b.map((row, r) => {
    const res = slideRowLeft(row);
    gained += res.gained;
    res.merged.forEach((c) => mergedCells.push([r, c]));
    return res.row;
  });
  const n = board.length;
  // map merged coordinates back through the inverse rotation
  let cells = mergedCells;
  for (let i = 0; i < (4 - turns) % 4; i++) {
    cells = cells.map(([r, c]) => [c, n - 1 - r]);
    b = rotate(b);
  }
  const moved = JSON.stringify(b) !== JSON.stringify(board);
  return { board: b, gained, moved, merged: cells.map(([r, c]) => `${r}-${c}`) };
}

function canMove(board) {
  if (board.some((r) => r.includes(0))) return true;
  return ["left", "down"].some((d) => move(board, d).moved);
}

function tileStyle(v) {
  if (!v) return { background: "rgba(255,255,255,0.05)" };
  const step = Math.min(Math.log2(v), 13);
  const hue = (200 + step * 28) % 360;
  return {
    background: `hsl(${hue} 75% ${Math.max(62 - step * 2.6, 30)}%)`,
    color: v <= 4 ? "#0f172a" : "#fff",
    boxShadow: v >= 128 ? `0 0 ${6 + step * 2}px hsl(${hue} 90% 60% / 0.55)` : "none",
  };
}

export default function Game2048() {
  const [size, setSize] = useState(4);
  const [state, setState] = useState(() => init(4));
  const [best, setBest] = useState(() => loadBest("2048_4"));
  const [history, setHistory] = useState([]);
  const [won, setWon] = useState(false);
  const [keepGoing, setKeepGoing] = useState(false);
  const [hintDir, setHintDir] = useState(null);
  const touch = useRef(null);

  const suggestMove = () => {
    if (state.over) return;
    const dirs = ["up", "left", "right", "down"];
    let bestDir = null;
    let bestVal = -1;
    for (const d of dirs) {
      const res = move(state.board, d);
      if (!res.moved) continue;
      const empties = res.board.flat().filter((x) => x === 0).length;
      const val = res.gained + empties * 12;
      if (val > bestVal) {
        bestVal = val;
        bestDir = d;
      }
    }
    setHintDir(bestDir);
    setTimeout(() => setHintDir(null), 1500);
  };

  function init(n) {
    const a = spawn(emptyBoard(n), 2);
    return { board: a.board, score: 0, fresh: a.fresh, merged: [], over: false };
  }

  const reset = useCallback((n = size) => {
    setState(init(n));
    setHistory([]);
    setWon(false);
    setKeepGoing(false);
    setBest(loadBest(`2048_${n}`));
  }, [size]);

  const changeSize = (n) => {
    setSize(n);
    reset(n);
  };

  const doMove = useCallback(
    (dir) => {
      setState((prev) => {
        if (prev.over) return prev;
        const res = move(prev.board, dir);
        if (!res.moved) return prev;
        const sp = spawn(res.board, 1);
        const score = prev.score + res.gained;
        const over = !canMove(sp.board);
        setHistory((h) => [...h.slice(-19), { board: prev.board, score: prev.score }]);
        if (res.gained) soundFx.playPop();
        else soundFx.playMove();
        if (score > best) {
          setBest(score);
          saveBest(`2048_${size}`, score);
        }
        const top = Math.max(...sp.board.flat());
        if (top >= 2048 && !won) {
          setWon(true);
          soundFx.playWin();
          confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
        }
        if (over) soundFx.playGameOver();
        return { board: sp.board, score, fresh: sp.fresh, merged: res.merged, over };
      });
    },
    [best, size, won]
  );

  const undo = () => {
    setHistory((h) => {
      if (!h.length) return h;
      const last = h[h.length - 1];
      setState({ board: last.board, score: last.score, fresh: [], merged: [], over: false });
      return h.slice(0, -1);
    });
  };

  useEffect(() => {
    const onKey = (e) => {
      const map = {
        ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down",
        a: "left", d: "right", w: "up", s: "down",
      };
      const dir = map[e.key];
      if (dir) {
        e.preventDefault();
        doMove(dir);
      } else if (e.key === "z" || e.key === "u") {
        undo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doMove]);

  const onTouchStart = (e) => {
    const t = e.touches[0];
    touch.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e) => {
    if (!touch.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touch.current.x;
    const dy = t.clientY - touch.current.y;
    touch.current = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) doMove(dx > 0 ? "right" : "left");
    else doMove(dy > 0 ? "down" : "up");
  };

  const fontFor = (v) =>
    size >= 6 ? (v >= 1000 ? "text-[10px]" : "text-xs") : v >= 1000 ? "text-sm sm:text-lg" : v >= 100 ? "text-lg sm:text-2xl" : "text-xl sm:text-3xl";

  return (
    <div className="w-full max-w-md mx-auto flex flex-col gap-3 select-none">
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-2">
          <div className="px-3 py-1.5 rounded-xl bg-white/[0.06] border border-white/10 text-center min-w-[72px]">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Score</div>
            <div className="text-base font-extrabold text-white tabular-nums">{state.score}</div>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-violet-500/15 border border-violet-400/30 text-center min-w-[72px]">
            <div className="text-[10px] uppercase tracking-wider text-violet-300 flex items-center justify-center gap-1">
              <FiAward className="w-3 h-3" /> Best
            </div>
            <div className="text-base font-extrabold text-white tabular-nums">{best}</div>
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={suggestMove} disabled={state.over} title="Smart Move Hint"
            className="px-2.5 py-2.5 rounded-xl bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 hover:bg-cyan-500/25 disabled:opacity-30 cursor-pointer active:scale-95 flex items-center gap-1 text-xs font-bold">
            <FiZap className="w-4 h-4" />
            {hintDir && <span>{{ up: "↑", down: "↓", left: "←", right: "→" }[hintDir]}</span>}
          </button>
          <button type="button" onClick={undo} disabled={!history.length} title="Undo (Z)"
            className="p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-slate-200 hover:bg-white/15 disabled:opacity-30 cursor-pointer active:scale-95">
            <FiRotateCcw className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => reset()} title="New game"
            className="p-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white cursor-pointer active:scale-95">
            <FiRefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex gap-1.5">
        {Object.entries(SIZES).map(([n, label]) => (
          <button key={n} type="button" onClick={() => changeSize(Number(n))}
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-all ${
              size === Number(n)
                ? "bg-violet-600/30 border-violet-400/50 text-white"
                : "bg-white/[0.04] border-white/10 text-slate-400 hover:text-white"
            }`}>
            {label}
          </button>
        ))}
      </div>

      <div
        className="relative rounded-2xl p-2 bg-slate-900/80 border border-white/10 touch-none"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        <div className="grid gap-1.5 sm:gap-2" style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}>
          {state.board.map((row, r) =>
            row.map((v, c) => {
              const id = `${r}-${c}`;
              const anim = state.fresh.includes(id) ? "tile-pop" : state.merged.includes(id) ? "tile-merge" : "";
              return (
                <div key={id}
                  className={`aspect-square rounded-lg sm:rounded-xl flex items-center justify-center font-extrabold ${fontFor(v)} ${anim}`}
                  style={tileStyle(v)}>
                  {v || ""}
                </div>
              );
            })
          )}
        </div>

        {(state.over || (won && !keepGoing)) && (
          <div className="absolute inset-0 rounded-2xl bg-slate-950/80 backdrop-blur-sm flex flex-col items-center justify-center gap-3">
            <div className="text-2xl font-black text-white">{state.over ? "Game Over" : "You made 2048! 🎉"}</div>
            <div className="text-sm text-slate-300">Score {state.score}</div>
            <div className="flex gap-2">
              {!state.over && (
                <button type="button" onClick={() => setKeepGoing(true)}
                  className="px-4 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-sm font-bold cursor-pointer">
                  Keep going
                </button>
              )}
              <button type="button" onClick={() => reset()}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white text-sm font-bold cursor-pointer">
                New game
              </button>
            </div>
          </div>
        )}
      </div>
      {/* Dedicated Mobile Touch D-Pad */}
      <div className="grid grid-cols-3 gap-2 mx-auto w-48 sm:hidden select-none touch-manipulation">
        <div />
        <button
          type="button"
          onClick={() => doMove("up")}
          className="h-11 rounded-2xl bg-white/[0.08] active:bg-violet-600 text-white flex items-center justify-center border border-white/10 active:scale-95 shadow-md"
          aria-label="Slide Up"
        >
          <FiArrowUp className="w-5 h-5" />
        </button>
        <div />
        <button
          type="button"
          onClick={() => doMove("left")}
          className="h-11 rounded-2xl bg-white/[0.08] active:bg-violet-600 text-white flex items-center justify-center border border-white/10 active:scale-95 shadow-md"
          aria-label="Slide Left"
        >
          <FiArrowLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => doMove("down")}
          className="h-11 rounded-2xl bg-white/[0.08] active:bg-violet-600 text-white flex items-center justify-center border border-white/10 active:scale-95 shadow-md"
          aria-label="Slide Down"
        >
          <FiArrowDown className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => doMove("right")}
          className="h-11 rounded-2xl bg-white/[0.08] active:bg-violet-600 text-white flex items-center justify-center border border-white/10 active:scale-95 shadow-md"
          aria-label="Slide Right"
        >
          <FiArrowRight className="w-5 h-5" />
        </button>
      </div>

      <p className="text-center text-[11px] text-slate-500">Swipe or use Arrow keys / WASD · Z to undo</p>
    </div>
  );
}
