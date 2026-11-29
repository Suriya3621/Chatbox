import { useEffect, useRef, useState, useCallback } from "react";
import { FiRefreshCw, FiPlay, FiPause, FiAward, FiHeart, FiArrowLeft, FiArrowRight } from "react-icons/fi";
import { soundFx } from "../../utils/soundEffects";
import { loadBest, saveBest } from "../../utils/arcadeStorage";

const W = 480;
const H = 360;
const PADDLE_H = 10;
const BALL_R = 6;

export const BREAKOUT_LEVELS = {
  1: { name: "Chill", speed: 3.2, paddle: 110, rows: 3 },
  2: { name: "Easy", speed: 3.6, paddle: 105, rows: 4 },
  3: { name: "Casual", speed: 4.0, paddle: 100, rows: 4 },
  4: { name: "Steady", speed: 4.4, paddle: 95, rows: 5 },
  5: { name: "Sharp", speed: 4.8, paddle: 90, rows: 5 },
  6: { name: "Fast", speed: 5.2, paddle: 85, rows: 6 },
  7: { name: "Expert", speed: 5.6, paddle: 80, rows: 6 },
  8: { name: "Elite", speed: 6.0, paddle: 74, rows: 7 },
  9: { name: "Master", speed: 6.5, paddle: 68, rows: 7 },
  10: { name: "Insane", speed: 7.0, paddle: 60, rows: 8 },
};

function buildBricks(rows) {
  const cols = 10;
  const gap = 4;
  const bw = (W - gap * (cols + 1)) / cols;
  const bh = 16;
  const bricks = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      bricks.push({ x: gap + c * (bw + gap), y: 36 + r * (bh + gap), w: bw, h: bh, row: r, alive: true });
  return bricks;
}

function newState(level) {
  const cfg = BREAKOUT_LEVELS[level];
  const angle = (-Math.PI / 2) + (Math.random() * 0.8 - 0.4);
  return {
    paddleX: W / 2 - cfg.paddle / 2,
    ball: { x: W / 2, y: H - 40, vx: Math.cos(angle) * cfg.speed, vy: Math.sin(angle) * cfg.speed },
    bricks: buildBricks(cfg.rows),
    score: 0,
    lives: 3,
    powerups: [], // { x, y, type: "life" | "bonus" | "wide" }
    wideUntil: 0,
    launched: false,
    status: "ready", // ready | playing | paused | won | lost
  };
}

export default function BreakoutGame() {
  const [level, setLevel] = useState(3);
  const [ui, setUi] = useState({ score: 0, lives: 3, status: "ready" });
  const [best, setBest] = useState(() => loadBest("breakout_3"));
  const canvasRef = useRef(null);
  const stateRef = useRef(newState(3));
  const keys = useRef({ left: false, right: false });
  const levelRef = useRef(3);
  const bestRef = useRef(best);

  const sync = () => {
    const s = stateRef.current;
    setUi({ score: s.score, lives: s.lives, status: s.status });
  };

  const reset = useCallback((lv = levelRef.current) => {
    levelRef.current = lv;
    stateRef.current = newState(lv);
    const b = loadBest(`breakout_${lv}`);
    bestRef.current = b;
    setBest(b);
    sync();
  }, []);

  const changeLevel = (lv) => {
    setLevel(lv);
    reset(lv);
  };

  const launch = useCallback(() => {
    const s = stateRef.current;
    if (s.status === "ready") s.status = "playing";
    else if (s.status === "playing") s.status = "paused";
    else if (s.status === "paused") s.status = "playing";
    else if (s.status === "won" || s.status === "lost") reset();
    sync();
  }, [reset]);

  const tap = useCallback(() => {
    // Canvas taps start / restart only; pausing is explicit (button or Space) so drags never pause mid-play.
    const st = stateRef.current.status;
    if (st === "ready" || st === "won" || st === "lost") launch();
  }, [launch]);

  // Input
  useEffect(() => {
    const down = (e) => {
      if (e.key === "ArrowLeft" || e.key === "a") keys.current.left = true;
      if (e.key === "ArrowRight" || e.key === "d") keys.current.right = true;
      if (e.key === " ") {
        e.preventDefault();
        launch();
      }
    };
    const up = (e) => {
      if (e.key === "ArrowLeft" || e.key === "a") keys.current.left = false;
      if (e.key === "ArrowRight" || e.key === "d") keys.current.right = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [launch]);

  const pointerMove = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const s = stateRef.current;
    const pw = BREAKOUT_LEVELS[levelRef.current].paddle;
    s.paddleX = Math.max(0, Math.min(W - pw, x - pw / 2));
  };

  // Game loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const accent = getComputedStyle(document.documentElement).getPropertyValue("--theme-accent").trim() || "#8b5cf6";
    let raf;

    const step = () => {
      const s = stateRef.current;
      const cfg = BREAKOUT_LEVELS[levelRef.current];
      const pw = Date.now() < (s.wideUntil || 0) ? Math.min(160, cfg.paddle * 1.45) : cfg.paddle;

      if (s.status === "playing" || s.status === "ready") {
        if (keys.current.left) s.paddleX = Math.max(0, s.paddleX - 7);
        if (keys.current.right) s.paddleX = Math.min(W - pw, s.paddleX + 7);
      }

      if (s.status === "ready") {
        s.ball.x = s.paddleX + pw / 2;
        s.ball.y = H - 30 - PADDLE_H - BALL_R;
      } else if (s.status === "playing") {
        const b = s.ball;
        b.x += b.vx;
        b.y += b.vy;
        if (b.x < BALL_R) { b.x = BALL_R; b.vx = Math.abs(b.vx); }
        if (b.x > W - BALL_R) { b.x = W - BALL_R; b.vx = -Math.abs(b.vx); }
        if (b.y < BALL_R) { b.y = BALL_R; b.vy = Math.abs(b.vy); }

        // paddle
        const py = H - 30;
        if (b.vy > 0 && b.y + BALL_R >= py && b.y + BALL_R <= py + PADDLE_H + 6 && b.x >= s.paddleX - 2 && b.x <= s.paddleX + pw + 2) {
          const hit = (b.x - (s.paddleX + pw / 2)) / (pw / 2); // -1..1
          const angle = hit * (Math.PI / 3);
          const speed = Math.min(Math.hypot(b.vx, b.vy) * 1.01, cfg.speed * 1.8);
          b.vx = Math.sin(angle) * speed;
          b.vy = -Math.cos(angle) * speed;
          b.y = py - BALL_R;
          soundFx.playMove();
        }

        // bricks
        for (const br of s.bricks) {
          if (!br.alive) continue;
          if (b.x + BALL_R > br.x && b.x - BALL_R < br.x + br.w && b.y + BALL_R > br.y && b.y - BALL_R < br.y + br.h) {
            br.alive = false;
            const overlapX = Math.min(b.x + BALL_R - br.x, br.x + br.w - (b.x - BALL_R));
            const overlapY = Math.min(b.y + BALL_R - br.y, br.y + br.h - (b.y - BALL_R));
            if (overlapX < overlapY) b.vx = -b.vx; else b.vy = -b.vy;
            s.score += 10 * (cfg.rows - br.row) + levelRef.current * 2;
            if (Math.random() < 0.16) {
              const types = ["bonus", "wide", "life"];
              const type = types[Math.floor(Math.random() * types.length)];
              s.powerups.push({ x: br.x + br.w / 2, y: br.y + br.h / 2, type });
            }
            soundFx.playPop();
            if (s.score > bestRef.current) {
              bestRef.current = s.score;
              saveBest(`breakout_${levelRef.current}`, s.score);
              setBest(s.score);
            }
            sync();
            break;
          }
        }
        // powerups
        for (let i = s.powerups.length - 1; i >= 0; i--) {
          const pu = s.powerups[i];
          pu.y += 2.3;
          if (pu.y >= py - 6 && pu.y <= py + PADDLE_H + 6 && pu.x >= s.paddleX && pu.x <= s.paddleX + pw) {
            if (pu.type === "life") s.lives = Math.min(5, s.lives + 1);
            else if (pu.type === "bonus") s.score += 50;
            else if (pu.type === "wide") s.wideUntil = Date.now() + 8000;
            soundFx.playEat();
            s.powerups.splice(i, 1);
            sync();
          } else if (pu.y > H + 12) {
            s.powerups.splice(i, 1);
          }
        }

        if (s.bricks.every((x) => !x.alive)) {
          s.status = "won";
          soundFx.playWin();
          sync();
        }

        if (b.y > H + BALL_R) {
          s.lives -= 1;
          soundFx.playGameOver();
          if (s.lives <= 0) {
            s.status = "lost";
          } else {
            s.status = "ready";
            const a = (-Math.PI / 2) + (Math.random() * 0.8 - 0.4);
            b.vx = Math.cos(a) * cfg.speed;
            b.vy = Math.sin(a) * cfg.speed;
          }
          sync();
        }
      }

      // draw
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "rgba(2,6,23,0.85)";
      ctx.fillRect(0, 0, W, H);
      for (const br of s.bricks) {
        if (!br.alive) continue;
        ctx.fillStyle = `hsl(${(br.row * 38 + 190) % 360} 80% 58%)`;
        ctx.beginPath();
        ctx.roundRect(br.x, br.y, br.w, br.h, 4);
        ctx.fill();
      }
      for (const pu of s.powerups || []) {
        ctx.fillStyle = pu.type === "life" ? "#f43f5e" : pu.type === "wide" ? "#38bdf8" : "#facc15";
        ctx.beginPath();
        ctx.arc(pu.x, pu.y, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = accent;
      ctx.shadowColor = accent;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.roundRect(s.paddleX, H - 30, pw, PADDLE_H, 5);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(s.ball.x, s.ball.y, BALL_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  const overlay = {
    ready: "Tap / Space to launch",
    paused: "Paused — tap / Space to resume",
    won: "Cleared! 🎉 Tap to play again",
    lost: "Game over — tap to retry",
  }[ui.status];

  return (
    <div className="w-full max-w-xl mx-auto flex flex-col gap-3 select-none">
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-2 text-center">
          <div className="px-3 py-1.5 rounded-xl bg-white/[0.06] border border-white/10 min-w-[70px]">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Score</div>
            <div className="font-extrabold text-white tabular-nums">{ui.score}</div>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-violet-500/15 border border-violet-400/30 min-w-[70px]">
            <div className="text-[10px] uppercase tracking-wider text-violet-300 flex items-center justify-center gap-1"><FiAward className="w-3 h-3" />Best</div>
            <div className="font-extrabold text-white tabular-nums">{best}</div>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-white/[0.06] border border-white/10 min-w-[70px] flex flex-col items-center">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Lives</div>
            <div className="flex gap-0.5 text-rose-400 mt-0.5">
              {Array.from({ length: 3 }, (_, i) => (
                <FiHeart key={i} className={`w-3.5 h-3.5 ${i < ui.lives ? "fill-current" : "opacity-20"}`} />
              ))}
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={launch} title="Launch / Pause"
            className="p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-slate-200 hover:bg-white/15 cursor-pointer active:scale-95">
            {ui.status === "playing" ? <FiPause className="w-4 h-4" /> : <FiPlay className="w-4 h-4" />}
          </button>
          <button type="button" onClick={() => reset()} title="Restart"
            className="p-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white cursor-pointer active:scale-95">
            <FiRefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 whitespace-nowrap">Level {level} · {BREAKOUT_LEVELS[level].name}</span>
        <input type="range" min={1} max={10} value={level} onChange={(e) => changeLevel(Number(e.target.value))}
          className="flex-1 accent-violet-500" aria-label="Difficulty level" />
      </div>

      <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-slate-950 touch-none">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="w-full h-auto block"
          onPointerMove={pointerMove}
          onPointerDown={(e) => { pointerMove(e); }}
          onClick={tap}
        />
        {overlay && (
          <div className="absolute inset-x-0 bottom-14 text-center pointer-events-none">
            <span className="px-3 py-1.5 rounded-full bg-slate-900/85 border border-white/15 text-xs font-bold text-white">{overlay}</span>
          </div>
        )}
      </div>
      {/* Dedicated Mobile Touch Paddle Controller */}
      <div className="grid grid-cols-3 gap-2 sm:hidden w-full select-none touch-manipulation">
        <button
          type="button"
          onPointerDown={() => { keys.current.left = true; }}
          onPointerUp={() => { keys.current.left = false; }}
          onPointerLeave={() => { keys.current.left = false; }}
          onPointerCancel={() => { keys.current.left = false; }}
          className="h-12 rounded-2xl bg-white/[0.08] active:bg-violet-600 text-white flex items-center justify-center gap-1.5 border border-white/10 active:scale-95 shadow-md font-bold text-xs"
          aria-label="Slide Paddle Left"
        >
          <FiArrowLeft className="w-5 h-5" />
          <span>Left</span>
        </button>

        <button
          type="button"
          onClick={launch}
          className="h-12 rounded-2xl bg-violet-600/30 active:bg-violet-600 text-violet-200 active:text-white flex items-center justify-center gap-1.5 border border-violet-400/40 active:scale-95 shadow-md font-bold text-xs"
          aria-label="Launch or Pause"
        >
          {ui.status === "playing" ? <FiPause className="w-4 h-4" /> : <FiPlay className="w-4 h-4" />}
          <span>{ui.status === "playing" ? "Pause" : "Launch"}</span>
        </button>

        <button
          type="button"
          onPointerDown={() => { keys.current.right = true; }}
          onPointerUp={() => { keys.current.right = false; }}
          onPointerLeave={() => { keys.current.right = false; }}
          onPointerCancel={() => { keys.current.right = false; }}
          className="h-12 rounded-2xl bg-white/[0.08] active:bg-violet-600 text-white flex items-center justify-center gap-1.5 border border-white/10 active:scale-95 shadow-md font-bold text-xs"
          aria-label="Slide Paddle Right"
        >
          <span>Right</span>
          <FiArrowRight className="w-5 h-5" />
        </button>
      </div>

      <p className="text-center text-[11px] text-slate-500">Drag / move mouse, or ← → keys · Space to launch &amp; pause</p>
    </div>
  );
}
