import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FiPlay,
  FiRefreshCw,
  FiArrowLeft,
  FiArrowRight,
  FiArrowDown,
  FiRotateCw,
  FiDownload,
  FiUsers,
  FiUser,
} from "react-icons/fi";
import { soundFx } from "../../utils/soundEffects";
import { loadBest, saveBest } from "../../utils/arcadeStorage";

export const TETRIS_LEVELS = {
  1: { level: 1, name: "Gentle", ms: 850, mult: 1.0, desc: "Relaxed 850ms" },
  2: { level: 2, name: "Steady", ms: 740, mult: 1.2, desc: "Standard 740ms" },
  3: { level: 3, name: "Paced", ms: 630, mult: 1.5, desc: "Moderate 630ms" },
  4: { level: 4, name: "Brisk", ms: 520, mult: 1.8, desc: "Brisk 520ms" },
  5: { level: 5, name: "Arcade", ms: 420, mult: 2.0, desc: "Classic Arcade 420ms" },
  6: { level: 6, name: "Rapid", ms: 330, mult: 2.5, desc: "Fast 330ms" },
  7: { level: 7, name: "Turbo", ms: 250, mult: 3.0, desc: "Turbo 250ms" },
  8: { level: 8, name: "Master", ms: 180, mult: 3.5, desc: "Master 180ms" },
  9: { level: 9, name: "Grandmaster", ms: 120, mult: 4.0, desc: "Extreme 120ms" },
  10: { level: 10, name: "Hyperspace", ms: 75, mult: 5.0, desc: "Insane 75ms (5x Score)" },
};

const COLS = 10;
const ROWS = 20;

const TETROMINOES = {
  I: { shape: [[1, 1, 1, 1]], color: "#06b6d4" }, // Cyan
  J: { shape: [[1, 0, 0], [1, 1, 1]], color: "#3b82f6" }, // Blue
  L: { shape: [[0, 0, 1], [1, 1, 1]], color: "#f97316" }, // Orange
  O: { shape: [[1, 1], [1, 1]], color: "#eab308" }, // Yellow
  S: { shape: [[0, 1, 1], [1, 1, 0]], color: "#22c55e" }, // Green
  T: { shape: [[0, 1, 0], [1, 1, 1]], color: "#a855f7" }, // Purple
  Z: { shape: [[1, 1, 0], [0, 1, 1]], color: "#ef4444" }, // Red
};

const TETRO_KEYS = ["I", "J", "L", "O", "S", "T", "Z"];

function randomTetromino() {
  const key = TETRO_KEYS[Math.floor(Math.random() * TETRO_KEYS.length)];
  return { key, ...TETROMINOES[key] };
}

function createEmptyGrid() {
  return Array(ROWS).fill(null).map(() => Array(COLS).fill(0));
}

function rotateMatrix(matrix) {
  const m = matrix.length;
  const n = matrix[0].length;
  const rotated = Array(n).fill(null).map(() => Array(m).fill(0));
  for (let r = 0; r < m; r++) {
    for (let c = 0; c < n; c++) {
      rotated[c][m - 1 - r] = matrix[r][c];
    }
  }
  return rotated;
}

export default function TetrisGame({ socket, roomCode, userName, userId, activeMatch }) {
  const [grid, setGrid] = useState(createEmptyGrid);
  const [currentPiece, setCurrentPiece] = useState(randomTetromino);
  const [nextPiece, setNextPiece] = useState(randomTetromino);
  const [heldPiece, setHeldPiece] = useState(null);
  const [canHold, setCanHold] = useState(true);
  const [pos, setPos] = useState({ r: 0, c: 3 });

  const [score, setScore] = useState(0);
  const [lines, setLines] = useState(0);
  const [level, setLevel] = useState(1);
  const [startLevel, setStartLevel] = useState(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isGameOver, setIsGameOver] = useState(false);
  const [mode, setMode] = useState(activeMatch ? "match" : "solo");
  const [opponentLines, setOpponentLines] = useState(0);

  const gridRef = useRef(grid);
  const pieceRef = useRef(currentPiece);
  const posRef = useRef(pos);
  const isPlayingRef = useRef(isPlaying);
  const isGameOverRef = useRef(isGameOver);

  gridRef.current = grid;
  pieceRef.current = currentPiece;
  posRef.current = pos;
  isPlayingRef.current = isPlaying;
  isGameOverRef.current = isGameOver;

  // Listen for multiplayer duel line updates
  useEffect(() => {
    if (!socket || mode === "solo" || !roomCode) return;

    const handleUpdate = (data) => {
      if (data.gameType !== "tetris") return;
      if (data.userId !== userId && data.payload?.lines !== undefined) {
        setOpponentLines(data.payload.lines);
      }
    };

    socket.on("game_update", handleUpdate);
    return () => socket.off("game_update", handleUpdate);
  }, [socket, roomCode, mode, userId]);

  // Collision detection
  const checkCollision = useCallback((pieceMatrix, offsetR, offsetC, customGrid = gridRef.current) => {
    for (let r = 0; r < pieceMatrix.length; r++) {
      for (let c = 0; c < pieceMatrix[r].length; c++) {
        if (pieceMatrix[r][c] !== 0) {
          const newR = r + offsetR;
          const newC = c + offsetC;
          if (newC < 0 || newC >= COLS || newR >= ROWS) return true;
          if (newR >= 0 && customGrid[newR][newC] !== 0) return true;
        }
      }
    }
    return false;
  }, []);

  // Ghost piece calculation (landing preview)
  const ghostRow = useMemo(() => {
    let offset = pos.r;
    while (!checkCollision(currentPiece.shape, offset + 1, pos.c)) {
      offset++;
    }
    return offset;
  }, [currentPiece.shape, pos, checkCollision]);

  // Lock piece into board & clear lines
  const lockPiece = useCallback(() => {
    const p = pieceRef.current;
    const pPos = posRef.current;
    const newGrid = gridRef.current.map((row) => [...row]);

    for (let r = 0; r < p.shape.length; r++) {
      for (let c = 0; c < p.shape[r].length; c++) {
        if (p.shape[r][c] !== 0) {
          const boardR = r + pPos.r;
          const boardC = c + pPos.c;
          if (boardR >= 0 && boardR < ROWS && boardC >= 0 && boardC < COLS) {
            newGrid[boardR][boardC] = p.color;
          }
        }
      }
    }

    // Line clearing
    let clearedLines = 0;
    const filteredGrid = newGrid.filter((row) => {
      const isFull = row.every((cell) => cell !== 0);
      if (isFull) clearedLines++;
      return !isFull;
    });

    while (filteredGrid.length < ROWS) {
      filteredGrid.unshift(Array(COLS).fill(0));
    }

    if (clearedLines > 0) {
      soundFx.playLineClear();
      const points = [0, 100, 300, 500, 800][clearedLines] * level;
      setScore((s) => {
        const nextScore = s + points;
        const prevBest = loadBest("tetris_best", 0);
        if (nextScore > prevBest) saveBest("tetris_best", nextScore);
        return nextScore;
      });
      setLines((l) => {
        const nextLines = l + clearedLines;
        setLevel(Math.floor(nextLines / 10) + 1);
        return nextLines;
      });

      if (mode !== "solo" && socket && roomCode) {
        socket.emit("game_action", {
          roomCode,
          gameType: "tetris",
          action: "lines_update",
          payload: { lines: lines + clearedLines },
          userId,
          userName,
        });
      }
    } else {
      soundFx.playDrop();
    }

    // Spawn next piece
    const next = nextPiece;
    const nextNext = randomTetromino();
    setNextPiece(nextNext);
    setCurrentPiece(next);
    setPos({ r: 0, c: 3 });
    setCanHold(true);
    setGrid(filteredGrid);

    // Game over check on spawn
    if (checkCollision(next.shape, 0, 3, filteredGrid)) {
      setIsPlaying(false);
      setIsGameOver(true);
      soundFx.playGameOver();
    }
  }, [nextPiece, level, lines, mode, socket, roomCode, userId, userName, checkCollision]);

  // Movement methods
  const moveHorizontal = useCallback((dir) => {
    if (!isPlayingRef.current || isGameOverRef.current) return;
    const p = pieceRef.current;
    const curPos = posRef.current;
    if (!checkCollision(p.shape, curPos.r, curPos.c + dir)) {
      setPos((prev) => ({ ...prev, c: prev.c + dir }));
    }
  }, [checkCollision]);

  const dropOne = useCallback(() => {
    if (!isPlayingRef.current || isGameOverRef.current) return;
    const p = pieceRef.current;
    const curPos = posRef.current;

    if (!checkCollision(p.shape, curPos.r + 1, curPos.c)) {
      setPos((prev) => ({ ...prev, r: prev.r + 1 }));
    } else {
      lockPiece();
    }
  }, [checkCollision, lockPiece]);

  const hardDrop = useCallback(() => {
    if (!isPlayingRef.current || isGameOverRef.current) return;
    const p = pieceRef.current;
    let offset = posRef.current.r;
    while (!checkCollision(p.shape, offset + 1, posRef.current.c)) {
      offset++;
    }
    posRef.current.r = offset;
    setPos((prev) => ({ ...prev, r: offset }));
    lockPiece();
  }, [checkCollision, lockPiece]);

  const rotate = useCallback(() => {
    if (!isPlayingRef.current || isGameOverRef.current) return;
    const p = pieceRef.current;
    const curPos = posRef.current;
    const rotatedShape = rotateMatrix(p.shape);

    // Wall kick attempts (normal, shift left, shift right)
    for (const offset of [0, -1, 1, -2, 2]) {
      if (!checkCollision(rotatedShape, curPos.r, curPos.c + offset)) {
        setCurrentPiece((prev) => ({ ...prev, shape: rotatedShape }));
        setPos((prev) => ({ ...prev, c: prev.c + offset }));
        soundFx.playRotate();
        return;
      }
    }
  }, [checkCollision]);

  const handleHold = useCallback(() => {
    if (!isPlayingRef.current || isGameOverRef.current || !canHold) return;
    const p = currentPiece;
    if (!heldPiece) {
      setHeldPiece(p);
      const next = nextPiece;
      setNextPiece(randomTetromino());
      setCurrentPiece(next);
    } else {
      const temp = heldPiece;
      setHeldPiece(p);
      setCurrentPiece(temp);
    }
    setPos({ r: 0, c: 3 });
    setCanHold(false);
    soundFx.playRotate();
  }, [canHold, currentPiece, heldPiece, nextPiece]);

  const handleStartGame = () => {
    setGrid(createEmptyGrid());
    setCurrentPiece(randomTetromino());
    setNextPiece(randomTetromino());
    setHeldPiece(null);
    setCanHold(true);
    setPos({ r: 0, c: 3 });
    setScore(0);
    setLines(0);
    setLevel(startLevel);
    setIsGameOver(false);
    setIsPlaying(true);
    soundFx.playMove();
  };

  // Game loop tick
  useEffect(() => {
    if (!isPlaying || isGameOver) return;
    const cfg = TETRIS_LEVELS[level] || TETRIS_LEVELS[10];
    const tickMs = cfg ? cfg.ms : Math.max(75, 850 - (level - 1) * 75);
    const interval = setInterval(dropOne, tickMs);
    return () => clearInterval(interval);
  }, [isPlaying, isGameOver, level, dropOne]);

  // Keyboard controls
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (["ArrowLeft", "KeyA"].includes(e.code)) {
        e.preventDefault();
        moveHorizontal(-1);
      } else if (["ArrowRight", "KeyD"].includes(e.code)) {
        e.preventDefault();
        moveHorizontal(1);
      } else if (["ArrowDown", "KeyS"].includes(e.code)) {
        e.preventDefault();
        dropOne();
      } else if (["ArrowUp", "KeyW"].includes(e.code)) {
        e.preventDefault();
        rotate();
      } else if (e.code === "Space") {
        e.preventDefault();
        hardDrop();
      } else if (["KeyC", "ShiftLeft", "ShiftRight"].includes(e.code)) {
        e.preventDefault();
        handleHold();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [moveHorizontal, dropOne, rotate, hardDrop, handleHold]);

  return (
    <div className="flex flex-col items-center w-full max-w-md 2xl:max-w-lg mx-auto px-2 sm:px-4 py-2 select-none">
      {/* Mode & Header */}
      <div className="flex items-center justify-between w-full mb-2.5">
        <div className="flex items-center gap-1.5 p-1 bg-white/[0.06] border border-white/10 rounded-xl">
          <button
            type="button"
            onClick={() => setMode("solo")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              mode === "solo"
                ? "bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-md shadow-cyan-600/30"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <FiUser className="w-3.5 h-3.5" />
            <span>Solo Marathon</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("room")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              mode === "room" || mode === "match"
                ? "bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-md shadow-cyan-600/30"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <FiUsers className="w-3.5 h-3.5" />
            <span>{activeMatch ? "Duel Lines" : "Room Lines Duel"}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleStartGame}
          className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/15 text-slate-300 hover:text-white text-xs font-bold transition-all cursor-pointer border border-white/10"
        >
          <FiRefreshCw className="w-3.5 h-3.5" />
          <span>New Game</span>
        </button>
      </div>

      {/* Level 1-10 Starting Difficulty Selector */}
      <div className="w-full p-2 rounded-2xl bg-slate-900/80 border border-white/10 backdrop-blur-md flex flex-col gap-1 mb-2.5">
        <div className="flex items-center justify-between text-xs font-bold px-0.5">
          <span className="text-slate-200">
            Level {isPlaying ? level : startLevel}: <strong className="text-cyan-400">{TETRIS_LEVELS[isPlaying ? level : startLevel]?.name}</strong>
          </span>
          <span className="text-[11px] text-slate-400 font-mono">
            Drop: {TETRIS_LEVELS[isPlaying ? level : startLevel]?.ms}ms • Multiplier: {TETRIS_LEVELS[isPlaying ? level : startLevel]?.mult}x
          </span>
        </div>
        <div className="grid grid-cols-10 gap-1 w-full pt-0.5">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((lvl) => {
            const currentLvl = isPlaying ? level : startLevel;
            const isActive = currentLvl === lvl;
            return (
              <button
                key={lvl}
                type="button"
                onClick={() => {
                  setStartLevel(lvl);
                  if (isPlaying) setLevel(lvl);
                }}
                className={`py-1 rounded-lg text-[11px] font-black transition-all cursor-pointer border ${
                  isActive
                    ? "bg-gradient-to-t from-cyan-600 to-blue-500 text-white border-cyan-400 shadow-md shadow-cyan-600/30 scale-105"
                    : "bg-white/[0.04] text-slate-400 hover:text-white border-white/5 hover:bg-white/[0.08]"
                }`}
                title={TETRIS_LEVELS[lvl].desc}
              >
                {lvl}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Tetris Layout: Hold Box | Board | Next Box & Stats */}
      <div className="flex items-center justify-center gap-2 sm:gap-4 w-full">
        {/* Left Side: Hold Box & Stats */}
        <div className="flex flex-col gap-2 w-16 sm:w-20 shrink-0">
          <button
            type="button"
            onClick={handleHold}
            disabled={!canHold || !isPlaying || isGameOver}
            className={`p-2 rounded-2xl border text-center transition-all ${
              canHold && isPlaying && !isGameOver
                ? "bg-slate-900/80 hover:bg-slate-800/80 border-cyan-500/30 hover:border-cyan-400 cursor-pointer shadow-sm hover:shadow-cyan-500/20 active:scale-95"
                : "bg-slate-900/40 border-white/5 opacity-60 cursor-not-allowed"
            }`}
            title="Click or press 'C' to Hold Piece"
          >
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Hold
            </span>
            <div className="w-12 h-12 mx-auto flex items-center justify-center">
              {heldPiece ? (
                <div
                  className="grid gap-0.5"
                  style={{
                    gridTemplateColumns: `repeat(${heldPiece.shape[0].length}, 1fr)`,
                  }}
                >
                  {heldPiece.shape.map((row, r) =>
                    row.map((val, c) => (
                      <div
                        key={`${r}-${c}`}
                        className="w-2.5 h-2.5 rounded-sm"
                        style={{
                          backgroundColor: val ? heldPiece.color : "transparent",
                        }}
                      />
                    ))
                  )}
                </div>
              ) : (
                <span className="text-[10px] text-slate-600 italic">None</span>
              )}
            </div>
          </button>

          <div className="p-2 rounded-2xl bg-slate-900/80 border border-white/10 text-center">
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block">Level</span>
            <span className="text-sm font-black text-cyan-400">{level}</span>
          </div>

          {mode !== "solo" && (
            <div className="p-2 rounded-2xl bg-slate-900/80 border border-white/10 text-center">
              <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block">Rival</span>
              <span className="text-sm font-black text-rose-400">{opponentLines}</span>
            </div>
          )}
        </div>

        {/* FIXED 10x20 MODERN TETRIS BOARD */}
        <div className="relative p-2 rounded-3xl bg-slate-950 border-2 border-cyan-500/40 shadow-[0_16px_48px_0_rgba(6,182,212,0.25)] flex items-center justify-center overflow-hidden select-none shrink-0">
          <div
            className="relative bg-slate-900/90 rounded-2xl overflow-hidden border border-cyan-500/20 shadow-inner touch-none"
            style={{
              height: "clamp(320px, min(56vh, 70vw), 460px)",
              width: "calc(clamp(320px, min(56vh, 70vw), 460px) / 2)",
              aspectRatio: "1 / 2",
              display: "grid",
              gridTemplateColumns: "repeat(10, 1fr)",
              gridTemplateRows: "repeat(20, 1fr)",
            }}
          >
            {/* Board Cells */}
            {grid.map((row, r) =>
              row.map((cellColor, c) => {
                // Check if current active piece occupies (r, c)
                let activeColor = null;
                const p = currentPiece;
                if (
                  r >= pos.r &&
                  r < pos.r + p.shape.length &&
                  c >= pos.c &&
                  c < pos.c + p.shape[0].length
                ) {
                  if (p.shape[r - pos.r][c - pos.c] !== 0) {
                    activeColor = p.color;
                  }
                }

                // Check if ghost piece occupies (r, c)
                let isGhost = false;
                if (
                  !activeColor &&
                  r >= ghostRow &&
                  r < ghostRow + p.shape.length &&
                  c >= pos.c &&
                  c < pos.c + p.shape[0].length
                ) {
                  if (p.shape[r - ghostRow][c - pos.c] !== 0) {
                    isGhost = true;
                  }
                }

                return (
                  <div
                    key={`${r}-${c}`}
                    className="relative border border-white/[0.03] transition-colors"
                    style={{
                      backgroundColor: activeColor
                        ? activeColor
                        : cellColor !== 0
                        ? cellColor
                        : isGhost
                        ? `${p.color}25`
                        : "transparent",
                      boxShadow: activeColor
                        ? `inset 0 0 6px rgba(255,255,255,0.4), 0 0 8px ${activeColor}80`
                        : cellColor !== 0
                        ? `inset 0 0 6px rgba(255,255,255,0.3)`
                        : isGhost
                        ? `inset 0 0 4px ${p.color}`
                        : "none",
                    }}
                  />
                );
              })
            )}

            {/* Game Over / Pause Overlay */}
            <AnimatePresence>
              {(!isPlaying || isGameOver) && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center p-3 text-center z-30"
                >
                  {isGameOver ? (
                    <>
                      <span className="text-3xl mb-1">🧱</span>
                      <h3 className="text-lg font-black text-rose-400">Game Over</h3>
                      <p className="text-xs text-slate-300 mt-1 mb-3">
                        Lines Cleared: <strong className="text-cyan-400">{lines}</strong>
                      </p>
                      <button
                        type="button"
                        onClick={handleStartGame}
                        className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-bold text-xs shadow-lg active:scale-95 transition-all cursor-pointer"
                      >
                        Try Again
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="text-3xl mb-1">🎮</span>
                      <h3 className="text-lg font-black text-cyan-400">Tetris</h3>
                      <p className="text-[10px] text-slate-400 mt-1 mb-3">
                        Arrows to Move/Rotate • Space to Drop
                      </p>
                      <button
                        type="button"
                        onClick={handleStartGame}
                        className="px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-bold text-xs shadow-lg active:scale-95 transition-all cursor-pointer flex items-center gap-1.5"
                      >
                        <FiPlay className="w-3.5 h-3.5" />
                        <span>Play</span>
                      </button>
                    </>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Right Side: Next Piece & Score */}
        <div className="flex flex-col gap-2 w-16 sm:w-20 shrink-0">
          <div className="p-2 rounded-2xl bg-slate-900/80 border border-white/10 text-center">
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Next
            </span>
            <div className="w-12 h-12 mx-auto flex items-center justify-center">
              <div
                className="grid gap-0.5"
                style={{
                  gridTemplateColumns: `repeat(${nextPiece.shape[0].length}, 1fr)`,
                }}
              >
                {nextPiece.shape.map((row, r) =>
                  row.map((val, c) => (
                    <div
                      key={`${r}-${c}`}
                      className="w-2.5 h-2.5 rounded-sm"
                      style={{
                        backgroundColor: val ? nextPiece.color : "transparent",
                      }}
                    />
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="p-2 rounded-2xl bg-slate-900/80 border border-white/10 text-center">
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block">Lines</span>
            <span className="text-sm font-black text-emerald-400">{lines}</span>
          </div>

          <div className="p-2 rounded-2xl bg-slate-900/80 border border-white/10 text-center">
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block">Score</span>
            <span className="text-xs font-black text-amber-400">{score}</span>
          </div>
        </div>
      </div>

      {/* On-Screen Ergonomic Mobile Touch Controls */}
      <div className="grid grid-cols-5 gap-1.5 mt-3 sm:hidden w-full max-w-[320px] select-none touch-manipulation">
        <button
          type="button"
          onClick={() => {
            try {
              if (navigator.vibrate) navigator.vibrate(8);
            } catch { /* ignore */ }
            moveHorizontal(-1);
          }}
          className="h-12 rounded-xl bg-white/[0.08] active:bg-cyan-600 text-white flex items-center justify-center border border-white/10 active:scale-95 shadow-sm"
          aria-label="Move Left"
        >
          <FiArrowLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => {
            try {
              if (navigator.vibrate) navigator.vibrate(8);
            } catch { /* ignore */ }
            rotate();
          }}
          className="h-12 rounded-xl bg-white/[0.08] active:bg-cyan-600 text-white flex items-center justify-center border border-white/10 active:scale-95 shadow-sm"
          aria-label="Rotate"
        >
          <FiRotateCw className="w-5 h-5 text-cyan-300" />
        </button>
        <button
          type="button"
          onClick={() => {
            try {
              if (navigator.vibrate) navigator.vibrate(8);
            } catch { /* ignore */ }
            dropOne();
          }}
          className="h-12 rounded-xl bg-white/[0.08] active:bg-cyan-600 text-white flex items-center justify-center border border-white/10 active:scale-95 shadow-sm"
          aria-label="Soft Drop"
        >
          <FiArrowDown className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => {
            try {
              if (navigator.vibrate) navigator.vibrate(12);
            } catch { /* ignore */ }
            hardDrop();
          }}
          className="h-12 rounded-xl bg-cyan-600/40 active:bg-cyan-500 text-white flex items-center justify-center border border-cyan-400/40 active:scale-95 shadow-md shadow-cyan-500/20"
          title="Hard Drop"
          aria-label="Hard Drop"
        >
          <FiDownload className="w-5 h-5 text-cyan-300" />
        </button>
        <button
          type="button"
          onClick={() => {
            try {
              if (navigator.vibrate) navigator.vibrate(8);
            } catch { /* ignore */ }
            moveHorizontal(1);
          }}
          className="h-12 rounded-xl bg-white/[0.08] active:bg-cyan-600 text-white flex items-center justify-center border border-white/10 active:scale-95 shadow-sm"
          aria-label="Move Right"
        >
          <FiArrowRight className="w-5 h-5" />
        </button>
      </div>

      <span className="text-[11px] text-slate-500 mt-2 text-center">
        ⚡ In-memory falling block game — zero database saving
      </span>
    </div>
  );
}
