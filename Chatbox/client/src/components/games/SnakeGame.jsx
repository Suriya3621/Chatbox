import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FiPlay,
  FiPause,
  FiArrowUp,
  FiArrowDown,
  FiArrowLeft,
  FiArrowRight,
  FiUsers,
  FiUser,
} from "react-icons/fi";
import { soundFx } from "../../utils/soundEffects";
import { loadBest, saveBest } from "../../utils/arcadeStorage";

export const SNAKE_LEVELS = {
  1: { level: 1, name: "Chill", ms: 160, mult: 1.0, desc: "Relaxed 160ms" },
  2: { level: 2, name: "Cruise", ms: 145, mult: 1.2, desc: "Easy 145ms" },
  3: { level: 3, name: "Glide", ms: 130, mult: 1.5, desc: "Casual 130ms" },
  4: { level: 4, name: "Pace", ms: 115, mult: 1.8, desc: "Moderate 115ms" },
  5: { level: 5, name: "Arcade", ms: 100, mult: 2.0, desc: "Standard 100ms" },
  6: { level: 6, name: "Agile", ms: 88, mult: 2.5, desc: "Rapid 88ms" },
  7: { level: 7, name: "Dart", ms: 76, mult: 3.0, desc: "Swift 76ms" },
  8: { level: 8, name: "Viper", ms: 65, mult: 3.5, desc: "Pro 65ms" },
  9: { level: 9, name: "Lightning", ms: 54, mult: 4.0, desc: "Lightning 54ms" },
  10: { level: 10, name: "Hyperspace", ms: 42, mult: 5.0, desc: "Hyper 42ms (5x Score)" },
};

const GRID_SIZE = 20;
const INITIAL_SNAKE = [
  { x: 10, y: 10 },
  { x: 10, y: 11 },
  { x: 10, y: 12 },
];
const INITIAL_DIR = { x: 0, y: -1 }; // Moving UP

function getRandomFood(snake) {
  while (true) {
    const x = Math.floor(Math.random() * GRID_SIZE);
    const y = Math.floor(Math.random() * GRID_SIZE);
    if (!snake.some((seg) => seg.x === x && seg.y === y)) {
      return { x, y };
    }
  }
}

export default function SnakeGame({ socket, roomCode, userName, userId, activeMatch }) {
  const [snake, setSnake] = useState(INITIAL_SNAKE);
  const [food, setFood] = useState({ x: 10, y: 5 });
  const [bonusFood, setBonusFood] = useState(null);
  const [dir, setDir] = useState(INITIAL_DIR);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isGameOver, setIsGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => loadBest("snake_5", 0));
  const [level, setLevel] = useState(5); // Default Level 5 (Arcade 100ms)
  const currentConfig = SNAKE_LEVELS[level] || SNAKE_LEVELS[5];
  const speed = currentConfig.ms;
  const [mode, setMode] = useState(activeMatch ? "match" : "solo");
  const [opponentScore, setOpponentScore] = useState(0);

  const dirRef = useRef(INITIAL_DIR);
  const isPlayingRef = useRef(isPlaying);
  const snakeRef = useRef(snake);
  const foodRef = useRef(food);
  const bonusFoodRef = useRef(bonusFood);
  const scoreRef = useRef(score);
  const touchStartRef = useRef({ x: 0, y: 0 });

  dirRef.current = dir;
  isPlayingRef.current = isPlaying;
  snakeRef.current = snake;
  foodRef.current = food;
  bonusFoodRef.current = bonusFood;
  scoreRef.current = score;

  // Socket room sync for live score duel
  useEffect(() => {
    if (!socket || mode === "solo" || !roomCode) return;

    const handleUpdate = (data) => {
      if (data.gameType !== "snake") return;
      if (data.userId !== userId && data.payload?.score !== undefined) {
        setOpponentScore(data.payload.score);
      }
    };

    socket.on("game_update", handleUpdate);
    return () => socket.off("game_update", handleUpdate);
  }, [socket, roomCode, mode, userId]);

  // Spawn bonus fruit periodically
  useEffect(() => {
    if (!isPlaying || isGameOver) return;
    const bonusTimer = setInterval(() => {
      if (Math.random() > 0.4 && !bonusFoodRef.current) {
        setBonusFood(getRandomFood(snakeRef.current));
        setTimeout(() => setBonusFood(null), 6000);
      }
    }, 12000);
    return () => clearInterval(bonusTimer);
  }, [isPlaying, isGameOver]);

  const changeDirection = useCallback((newDir) => {
    const current = dirRef.current;
    // Disallow 180-degree reverse into own body
    if (current.x + newDir.x === 0 && current.y + newDir.y === 0) return;
    try {
      if (navigator.vibrate) navigator.vibrate(8);
    } catch { /* ignore */ }
    setDir(newDir);
    dirRef.current = newDir;
  }, []);

  const handleTouchStart = (e) => {
    if (!e.touches?.[0]) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  };

  const handleTouchEnd = (e) => {
    if (!e.changedTouches?.[0] || !isPlaying || isGameOver) return;
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (Math.max(absX, absY) > 20) {
      if (absX > absY) {
        changeDirection(dx > 0 ? { x: 1, y: 0 } : { x: -1, y: 0 });
      } else {
        changeDirection(dy > 0 ? { x: 0, y: 1 } : { x: 0, y: -1 });
      }
    }
  };

  const handleStartGame = () => {
    setSnake(INITIAL_SNAKE);
    setFood(getRandomFood(INITIAL_SNAKE));
    setBonusFood(null);
    setDir(INITIAL_DIR);
    dirRef.current = INITIAL_DIR;
    setScore(0);
    setIsGameOver(false);
    setIsPlaying(true);
    soundFx.playMove();
  };

  const handleGameOver = useCallback(() => {
    setIsPlaying(false);
    setIsGameOver(true);
    soundFx.playGameOver();

    if (scoreRef.current > highScore) {
      setHighScore(scoreRef.current);
      saveBest(`snake_${level}`, scoreRef.current);
    }

    if (mode !== "solo" && socket && roomCode) {
      socket.emit("game_action", {
        roomCode,
        gameType: "snake",
        action: "game_over",
        payload: { score: scoreRef.current, isFinished: true },
        userId,
        userName,
      });
    }
  }, [highScore, level, mode, socket, roomCode, userId, userName]);

  // Main game tick loop
  useEffect(() => {
    if (!isPlaying || isGameOver) return;

    const interval = setInterval(() => {
      const currentSnake = [...snakeRef.current];
      const head = currentSnake[0];
      const currentDir = dirRef.current;

      const newHead = {
        x: head.x + currentDir.x,
        y: head.y + currentDir.y,
      };

      // Screen wrap-around: passing through any boundary emerges on the opposite side
      newHead.x = (newHead.x + GRID_SIZE) % GRID_SIZE;
      newHead.y = (newHead.y + GRID_SIZE) % GRID_SIZE;

      // Self collision check
      if (currentSnake.some((seg) => seg.x === newHead.x && seg.y === newHead.y)) {
        handleGameOver();
        return;
      }

      currentSnake.unshift(newHead);

      // Check food collision
      const curFood = foodRef.current;
      const curBonus = bonusFoodRef.current;

      let ateFood = false;
      const pts = Math.round(10 * currentConfig.mult);
      const bonusPts = Math.round(35 * currentConfig.mult);

      if (newHead.x === curFood.x && newHead.y === curFood.y) {
        ateFood = true;
        const newScore = scoreRef.current + pts;
        setScore(newScore);
        setFood(getRandomFood(currentSnake));
        soundFx.playEat();

        // Broadcast score update in room
        if (mode !== "solo" && socket && roomCode) {
          socket.emit("game_action", {
            roomCode,
            gameType: "snake",
            action: "score_update",
            payload: { score: newScore },
            userId,
            userName,
          });
        }
      } else if (curBonus && newHead.x === curBonus.x && newHead.y === curBonus.y) {
        ateFood = true;
        const newScore = scoreRef.current + bonusPts;
        setScore(newScore);
        setBonusFood(null);
        soundFx.playWin();
      }

      if (!ateFood) {
        currentSnake.pop();
      }

      setSnake(currentSnake);
    }, speed);

    return () => clearInterval(interval);
  }, [isPlaying, isGameOver, speed, currentConfig.mult, handleGameOver, mode, socket, roomCode, userId, userName]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (["ArrowUp", "KeyW"].includes(e.code)) {
        e.preventDefault();
        changeDirection({ x: 0, y: -1 });
      } else if (["ArrowDown", "KeyS"].includes(e.code)) {
        e.preventDefault();
        changeDirection({ x: 0, y: 1 });
      } else if (["ArrowLeft", "KeyA"].includes(e.code)) {
        e.preventDefault();
        changeDirection({ x: -1, y: 0 });
      } else if (["ArrowRight", "KeyD"].includes(e.code)) {
        e.preventDefault();
        changeDirection({ x: 1, y: 0 });
      } else if (e.code === "Space") {
        e.preventDefault();
        if (isGameOver) handleStartGame();
        else setIsPlaying((p) => !p);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [changeDirection, isGameOver]);

  return (
    <div className="flex flex-col items-center w-full max-w-md 2xl:max-w-lg mx-auto px-2 sm:px-4 py-2 select-none">
      {/* Mode & Speed controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 w-full mb-2.5">
        <div className="flex items-center gap-1.5 p-1 bg-white/[0.06] border border-white/10 rounded-xl">
          <button
            type="button"
            onClick={() => setMode("solo")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              mode === "solo"
                ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-600/30"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <FiUser className="w-3.5 h-3.5" />
            <span>Solo Run</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("room")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              mode === "room" || mode === "match"
                ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-600/30"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <FiUsers className="w-3.5 h-3.5" />
            <span>{activeMatch ? "Challenged Duel" : "Room Score Race"}</span>
          </button>
        </div>

        {/* Level 1-10 Selector */}
        <div className="w-full p-2 rounded-2xl bg-slate-900/80 border border-white/10 backdrop-blur-md flex flex-col gap-1">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-slate-200">
              Level {level}: <strong className="text-emerald-400">{currentConfig.name}</strong>
            </span>
            <span className="text-[11px] text-slate-400 font-mono">
              Speed: {currentConfig.ms}ms • Multiplier: {currentConfig.mult}x
            </span>
          </div>
          <div className="grid grid-cols-10 gap-1 w-full pt-0.5">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((lvl) => {
              const isActive = level === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => {
                    setLevel(lvl);
                    if (isPlaying) {
                      setIsPlaying(false);
                      setIsGameOver(true);
                    }
                  }}
                  className={`py-1 rounded-lg text-[11px] font-black transition-all cursor-pointer border ${
                    isActive
                      ? "bg-gradient-to-t from-emerald-600 to-teal-500 text-white border-emerald-400 shadow-md shadow-emerald-600/30 scale-105"
                      : "bg-white/[0.04] text-slate-400 hover:text-white border-white/5 hover:bg-white/[0.08]"
                  }`}
                  title={SNAKE_LEVELS[lvl].desc}
                >
                  {lvl}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Score header cards */}
      <div className="grid grid-cols-3 gap-2 w-full mb-2.5 text-center">
        <div className="p-2 sm:p-2.5 rounded-2xl bg-slate-900/80 border border-emerald-500/30 shadow-md shadow-emerald-500/10">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Score</span>
          <span className="text-xl font-black text-emerald-400">{score}</span>
        </div>
        <div className="p-2 sm:p-2.5 rounded-2xl bg-slate-900/80 border border-white/10">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Best</span>
          <span className="text-xl font-black text-amber-400">{highScore}</span>
        </div>
        <div className="p-2 sm:p-2.5 rounded-2xl bg-slate-900/80 border border-white/10">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
            {mode === "solo" ? "Length" : "Opponent"}
          </span>
          <span className="text-xl font-black text-cyan-400">
            {mode === "solo" ? snake.length : opponentScore}
          </span>
        </div>
      </div>

      {/* FIXED NEON CYBERPUNK SNAKE ARENA */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative p-2.5 rounded-3xl bg-slate-950 border-2 border-emerald-500/40 shadow-[0_16px_48px_0_rgba(16,185,129,0.25)] flex items-center justify-center overflow-hidden touch-none select-none"
      >
        <div
          className="relative bg-slate-900/90 rounded-2xl overflow-hidden border border-emerald-500/20 shadow-inner"
          style={{
            width: "clamp(260px, 86vw, 380px)",
            height: "clamp(260px, 86vw, 380px)",
          }}
        >
          {/* Subtle grid lines background */}
          <div
            className="absolute inset-0 opacity-[0.06] pointer-events-none"
            style={{
              backgroundImage:
                "linear-gradient(#10b981 1px, transparent 1px), linear-gradient(90deg, #10b981 1px, transparent 1px)",
              backgroundSize: "5% 5%",
            }}
          />

          {/* Snake Segments */}
          {snake.map((seg, i) => {
            const isHead = i === 0;
            return (
              <div
                key={`${seg.x}-${seg.y}-${i}`}
                className={`absolute rounded-md transition-all ${
                  isHead
                    ? "bg-gradient-to-tr from-emerald-400 to-cyan-300 z-10 shadow-[0_0_12px_rgba(52,211,153,0.9)]"
                    : "bg-emerald-500/90 shadow-[0_0_6px_rgba(16,185,129,0.5)]"
                }`}
                style={{
                  left: `${(seg.x / GRID_SIZE) * 100}%`,
                  top: `${(seg.y / GRID_SIZE) * 100}%`,
                  width: `${100 / GRID_SIZE}%`,
                  height: `${100 / GRID_SIZE}%`,
                }}
              />
            );
          })}

          {/* Food Fruit */}
          <div
            className="absolute rounded-full bg-gradient-to-tr from-rose-500 to-amber-400 shadow-[0_0_14px_rgba(244,63,94,0.9)] animate-pulse"
            style={{
              left: `${(food.x / GRID_SIZE) * 100}%`,
              top: `${(food.y / GRID_SIZE) * 100}%`,
              width: `${100 / GRID_SIZE}%`,
              height: `${100 / GRID_SIZE}%`,
            }}
          />

          {/* Bonus Star Food (Gold) */}
          {bonusFood && (
            <div
              className="absolute rounded-full bg-gradient-to-tr from-yellow-300 to-amber-500 shadow-[0_0_18px_rgba(251,191,36,1)] animate-bounce"
              style={{
                left: `${(bonusFood.x / GRID_SIZE) * 100}%`,
                top: `${(bonusFood.y / GRID_SIZE) * 100}%`,
                width: `${100 / GRID_SIZE}%`,
                height: `${100 / GRID_SIZE}%`,
              }}
            />
          )}

          {/* Overlay when game over or paused */}
          <AnimatePresence>
            {(!isPlaying || isGameOver) && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-black/75 backdrop-blur-sm flex flex-col items-center justify-center p-4 text-center z-20"
              >
                {isGameOver ? (
                  <>
                    <span className="text-4xl mb-1">💥</span>
                    <h3 className="text-xl font-black text-rose-400 tracking-tight">Game Over!</h3>
                    <p className="text-xs text-slate-300 mt-1 mb-3">
                      Final Score: <strong className="text-emerald-400">{score}</strong>
                    </p>
                    <button
                      type="button"
                      onClick={handleStartGame}
                      className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-bold text-xs sm:text-sm shadow-lg shadow-emerald-500/30 active:scale-95 transition-all cursor-pointer"
                    >
                      Play Again 🔄
                    </button>
                  </>
                ) : (
                  <>
                    <span className="text-4xl mb-1">🐍</span>
                    <h3 className="text-xl font-black text-emerald-400 tracking-tight">Cyber Snake</h3>
                    <p className="text-xs text-slate-400 mt-1 mb-3">
                      Use Arrow Keys / WASD or Touch D-Pad to glide
                    </p>
                    <button
                      type="button"
                      onClick={handleStartGame}
                      className="px-6 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-bold text-xs sm:text-sm shadow-lg shadow-emerald-500/30 active:scale-95 transition-all cursor-pointer flex items-center gap-1.5"
                    >
                      <FiPlay className="w-4 h-4" />
                      <span>Start Game</span>
                    </button>
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* On-screen Tactile Touch D-Pad for Mobile */}
      <div className="grid grid-cols-3 gap-2 mt-3 sm:hidden w-52 select-none touch-manipulation">
        <div />
        <button
          type="button"
          onClick={() => changeDirection({ x: 0, y: -1 })}
          className="h-12 rounded-2xl bg-white/[0.08] active:bg-emerald-600 text-white flex items-center justify-center border border-white/10 active:scale-95 shadow-md"
          aria-label="Up"
        >
          <FiArrowUp className="w-5 h-5" />
        </button>
        <div />

        <button
          type="button"
          onClick={() => changeDirection({ x: -1, y: 0 })}
          className="h-12 rounded-2xl bg-white/[0.08] active:bg-emerald-600 text-white flex items-center justify-center border border-white/10 active:scale-95 shadow-md"
          aria-label="Left"
        >
          <FiArrowLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => setIsPlaying((p) => !p)}
          className="h-12 rounded-2xl bg-emerald-500/20 active:bg-emerald-600 text-emerald-300 active:text-white flex items-center justify-center border border-emerald-500/30 active:scale-95 shadow-md"
          aria-label={isPlaying ? "Pause" : "Play"}
        >
          {isPlaying ? <FiPause className="w-4 h-4" /> : <FiPlay className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={() => changeDirection({ x: 1, y: 0 })}
          className="h-12 rounded-2xl bg-white/[0.08] active:bg-emerald-600 text-white flex items-center justify-center border border-white/10 active:scale-95 shadow-md"
          aria-label="Right"
        >
          <FiArrowRight className="w-5 h-5" />
        </button>

        <div />
        <button
          type="button"
          onClick={() => changeDirection({ x: 0, y: 1 })}
          className="h-12 rounded-2xl bg-white/[0.08] active:bg-emerald-600 text-white flex items-center justify-center border border-white/10 active:scale-95 shadow-md"
          aria-label="Down"
        >
          <FiArrowDown className="w-5 h-5" />
        </button>
        <div />
      </div>

      <span className="text-[11px] text-slate-500 mt-2 text-center">
        ⚡ In-memory arcade game — zero database saving
      </span>
    </div>
  );
}
