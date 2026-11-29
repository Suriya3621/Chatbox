import { useState, useRef, useCallback, useEffect } from "react";
import { FiRefreshCw, FiAward, FiZap } from "react-icons/fi";
import { soundFx } from "../../utils/soundEffects";
import { loadBest, saveBest } from "../../utils/arcadeStorage";

const PADS = [
  { id: 0, freq: 329.63, hue: 150, key: "q" },
  { id: 1, freq: 392.0, hue: 0, key: "w" },
  { id: 2, freq: 440.0, hue: 50, key: "a" },
  { id: 3, freq: 523.25, hue: 215, key: "s" },
];

export const ECHO_LEVELS = {
  1: { name: "Slow", gap: 780 },
  2: { name: "Easy", gap: 700 },
  3: { name: "Casual", gap: 630 },
  4: { name: "Steady", gap: 560 },
  5: { name: "Sharp", gap: 500 },
  6: { name: "Fast", gap: 440 },
  7: { name: "Expert", gap: 390 },
  8: { name: "Elite", gap: 340 },
  9: { name: "Master", gap: 300 },
  10: { name: "Lightning", gap: 260 },
};

function tone(freq, ms = 260) {
  try {
    const ctx = soundFx.getContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + ms / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + ms / 1000 + 0.05);
  } catch {
    /* ignore audio errors */
  }
}

export default function NeonEcho() {
  const [level, setLevel] = useState(4);
  const [seq, setSeq] = useState([]);
  const [phase, setPhase] = useState("idle"); // idle | showing | input | over
  const [lit, setLit] = useState(null);
  const [step, setStep] = useState(0);
  const [best, setBest] = useState(() => loadBest("echo_4"));
  const [replayUsed, setReplayUsed] = useState(false);
  const timers = useRef([]);
  const levelRef = useRef(4);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  const flash = useCallback((id, ms = 260) => {
    setLit(id);
    tone(PADS[id].freq, ms);
    timers.current.push(setTimeout(() => setLit(null), ms - 40));
  }, []);

  const playback = useCallback((sequence) => {
    clearTimers();
    setPhase("showing");
    setStep(0);
    const gap = ECHO_LEVELS[levelRef.current].gap;
    sequence.forEach((id, i) => {
      timers.current.push(setTimeout(() => flash(id, Math.min(gap - 60, 300)), 600 + i * gap));
    });
    timers.current.push(setTimeout(() => setPhase("input"), 600 + sequence.length * gap));
  }, [flash]);

  const start = useCallback(() => {
    const first = [Math.floor(Math.random() * 4)];
    setReplayUsed(false);
    setSeq(first);
    playback(first);
  }, [playback]);

  const changeLevel = (lv) => {
    clearTimers();
    levelRef.current = lv;
    setLevel(lv);
    setSeq([]);
    setPhase("idle");
    setLit(null);
    setBest(loadBest(`echo_${lv}`));
  };

  const press = useCallback((id) => {
    if (phase !== "input") return;
    flash(id, 200);
    if (id !== seq[step]) {
      soundFx.playGameOver();
      setPhase("over");
      return;
    }
    const nextStep = step + 1;
    if (nextStep === seq.length) {
      const score = seq.length;
      if (score > best) {
        setBest(score);
        saveBest(`echo_${levelRef.current}`, score);
      }
      const next = [...seq, Math.floor(Math.random() * 4)];
      setSeq(next);
      setStep(0);
      timers.current.push(setTimeout(() => { soundFx.playEat(); playback(next); }, 500));
      setPhase("showing");
    } else {
      setStep(nextStep);
    }
  }, [phase, seq, step, best, flash, playback]);

  useEffect(() => {
    const onKey = (e) => {
      const pad = PADS.find((p) => p.key === e.key.toLowerCase());
      if (pad) press(pad.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [press]);

  const score = Math.max(seq.length - 1, 0);
  const status = {
    idle: "Watch the pattern, then repeat it",
    showing: "Watch…",
    input: `Your turn — ${step}/${seq.length}`,
    over: `Wrong pad! You reached round ${Math.max(seq.length, 1)}`,
  }[phase];

  return (
    <div className="w-full max-w-sm mx-auto flex flex-col gap-3 select-none">
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-2 text-center">
          <div className="px-3 py-1.5 rounded-xl bg-white/[0.06] border border-white/10 min-w-[72px]">
            <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center justify-center gap-1"><FiZap className="w-3 h-3" />Round</div>
            <div className="font-extrabold text-white tabular-nums">{phase === "idle" ? 0 : seq.length}</div>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-violet-500/15 border border-violet-400/30 min-w-[72px]">
            <div className="text-[10px] uppercase tracking-wider text-violet-300 flex items-center justify-center gap-1"><FiAward className="w-3 h-3" />Best</div>
            <div className="font-extrabold text-white tabular-nums">{best}</div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {phase === "input" && !replayUsed && (
            <button
              type="button"
              onClick={() => {
                setReplayUsed(true);
                playback(seq);
              }}
              title="Replay sequence (1 per game)"
              className="px-2.5 py-2 rounded-xl bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 hover:bg-cyan-500/25 text-xs font-bold cursor-pointer active:scale-95"
            >
              Replay
            </button>
          )}
          <button type="button" onClick={start} title="Start / restart"
            className="px-3 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white text-sm font-bold flex items-center gap-1.5 cursor-pointer active:scale-95">
            <FiRefreshCw className="w-4 h-4" />
            {phase === "idle" ? "Start" : "Restart"}
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 whitespace-nowrap">Level {level} · {ECHO_LEVELS[level].name}</span>
        <input type="range" min={1} max={10} value={level} onChange={(e) => changeLevel(Number(e.target.value))}
          className="flex-1 accent-violet-500" aria-label="Difficulty level" />
      </div>

      <div className="grid grid-cols-2 gap-3 p-3 rounded-3xl bg-slate-900/80 border border-white/10">
        {PADS.map((p) => {
          const on = lit === p.id;
          return (
            <button key={p.id} type="button" onPointerDown={() => press(p.id)}
              disabled={phase !== "input"}
              aria-label={`Pad ${p.id + 1}`}
              className="aspect-square rounded-2xl border-2 transition-all duration-100 cursor-pointer disabled:cursor-default active:scale-[0.97]"
              style={{
                background: `hsl(${p.hue} 85% ${on ? 62 : 26}%)`,
                borderColor: `hsl(${p.hue} 90% ${on ? 80 : 40}%)`,
                boxShadow: on ? `0 0 34px 6px hsl(${p.hue} 95% 60% / 0.65)` : "none",
                transform: on ? "scale(1.03)" : undefined,
              }}>
              <span className="text-white/40 text-xs font-bold uppercase">{p.key}</span>
            </button>
          );
        })}
      </div>

      <p className={`text-center text-sm font-semibold ${phase === "over" ? "text-rose-300" : "text-slate-300"}`}>{status}</p>
      {phase === "over" && <p className="text-center text-xs text-slate-500">Score: {score} full rounds</p>}
    </div>
  );
}
