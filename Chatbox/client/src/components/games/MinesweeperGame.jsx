import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import confetti from "canvas-confetti";
import {
  FiRefreshCw,
  FiFlag,
  FiClock,
  FiZap,
  FiSliders,
  FiHelpCircle,
} from "react-icons/fi";
import { soundFx } from "../../utils/soundEffects";
import { loadBest, saveBest } from "../../utils/arcadeStorage";

// Level 1-10 Configuration for Minesweeper with Classic Benchmarks
export const MINESWEEPER_LEVELS = {
  1: { level: 1, name: "Novice", rows: 8, cols: 8, mines: 6, desc: "Gentle 8x8 with 6 mines" },
  2: { level: 2, name: "Beginner", rows: 9, cols: 9, mines: 10, desc: "Classic Beginner 9x9 with 10 mines (Standard)" },
  3: { level: 3, name: "Scout", rows: 10, cols: 10, mines: 14, desc: "10x10 with 14 mines" },
  4: { level: 4, name: "Tactician", rows: 11, cols: 11, mines: 19, desc: "11x11 with 19 mines" },
  5: { level: 5, name: "Intermediate", rows: 12, cols: 12, mines: 25, desc: "Standard 12x12 with 25 mines" },
  6: { level: 6, name: "Specialist", rows: 13, cols: 13, mines: 32, desc: "Challenging 13x13 with 32 mines" },
  7: { level: 7, name: "Expert", rows: 14, cols: 14, mines: 40, desc: "Dense 14x14 with 40 mines" },
  8: { level: 8, name: "Demolitionist", rows: 15, cols: 15, mines: 50, desc: "Hazardous 15x15 with 50 mines" },
  9: { level: 9, name: "Mastermind", rows: 16, cols: 16, mines: 62, desc: "Extreme 16x16 with 62 mines" },
  10: { level: 10, name: "Hellfire", rows: 16, cols: 16, mines: 75, desc: "Insane 16x16 with 75 mines (30% density)" },
};

// 8 Neighbor offsets
const DIRECTIONS = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1],           [0, 1],
  [1, -1],  [1, 0],  [1, 1],
];

// Classic authentic high-visibility color palette
const NUMBER_COLORS = {
  1: "text-blue-400",
  2: "text-emerald-400",
  3: "text-rose-400",
  4: "text-indigo-400",
  5: "text-amber-500",
  6: "text-cyan-300",
  7: "text-fuchsia-400",
  8: "text-slate-300",
};

export default function MinesweeperGame({ socket, roomCode, userName, userId, activeMatch }) {
  const [level, setLevel] = useState(2); // Default Level 2 (Classic Beginner 9x9)
  const currentConfig = MINESWEEPER_LEVELS[level] || MINESWEEPER_LEVELS[2];
  const { rows, cols, mines: totalMines } = currentConfig;

  // Board matrix: each cell = { r, c, isMine, isRevealed, isFlagged, count, hitMine, falseFlag }
  const [board, setBoard] = useState([]);
  const [isGenerated, setIsGenerated] = useState(false);
  const [gameState, setGameState] = useState("idle"); // "idle" | "playing" | "won" | "lost"
  const [flagsCount, setFlagsCount] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [mode, setMode] = useState(activeMatch ? "match" : "solo");
  const [isFlagMode, setIsFlagMode] = useState(false); // Mobile tap to flag toggle
  const [opponentProgress, setOpponentProgress] = useState(0);
  const [isPressing, setIsPressing] = useState(false); // Mouse/touch down on tile (😮 face)
  const [showHowToPlay, setShowHowToPlay] = useState(false); // Interactive Guide Modal
  const [hintCell, setHintCell] = useState(null); // { r, c, type: "safe" | "mine", message: string }
  const [bestTime, setBestTime] = useState(() => loadBest("minesweeper_2", 0));

  const timerRef = useRef(null);
  const touchTimerRef = useRef(null);
  const touchMovedRef = useRef(false);
  const longPressedRef = useRef(false);

  // Initialize fresh empty grid
  const initializeGrid = useCallback((rCount, cCount) => {
    const grid = [];
    for (let r = 0; r < rCount; r++) {
      const row = [];
      for (let c = 0; c < cCount; c++) {
        row.push({
          r,
          c,
          isMine: false,
          isRevealed: false,
          isFlagged: false,
          count: 0,
          hitMine: false,
          falseFlag: false,
        });
      }
      grid.push(row);
    }
    return grid;
  }, []);

  // Reset / Start Game
  const resetGame = useCallback((targetLevel = level) => {
    if (timerRef.current) clearInterval(timerRef.current);
    const cfg = MINESWEEPER_LEVELS[targetLevel] || MINESWEEPER_LEVELS[2];
    setBoard(initializeGrid(cfg.rows, cfg.cols));
    setIsGenerated(false);
    setGameState("idle");
    setFlagsCount(0);
    setElapsedSeconds(0);
    setIsPressing(false);
    setHintCell(null);
  }, [level, initializeGrid]);

  useEffect(() => {
    resetGame(level);
  }, [level, resetGame]);

  // Timer runner
  useEffect(() => {
    if (gameState === "playing") {
      timerRef.current = setInterval(() => {
        setElapsedSeconds((s) => Math.min(999, s + 1));
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [gameState]);

  // Socket sync for multiplayer duel
  useEffect(() => {
    if (!socket || mode === "solo" || !roomCode) return;

    const handleUpdate = (data) => {
      if (data.gameType !== "minesweeper") return;
      const progress = data.payload?.progress !== undefined ? data.payload.progress : data.state?.progress;
      if (data.userId !== userId && progress !== undefined) {
        setOpponentProgress(progress);
      }
    };

    socket.on("game_update", handleUpdate);
    return () => socket.off("game_update", handleUpdate);
  }, [socket, roomCode, mode, userId]);

  // Generate mines with GUARANTEED FIRST-CLICK OPENING (3x3 Safe Pocket)
  const generateMines = (initialR, initialC, currentBoard, rCount, cCount, mineCount) => {
    const newBoard = currentBoard.map((row) => row.map((cell) => ({ ...cell })));

    // Create safe zone around first click (3x3 area)
    const safeSet = new Set();
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const nr = initialR + dr;
        const nc = initialC + dc;
        if (nr >= 0 && nr < rCount && nc >= 0 && nc < cCount) {
          safeSet.add(`${nr},${nc}`);
        }
      }
    }

    // Place mines randomly outside safe zone
    let placed = 0;
    const maxAttempts = rCount * cCount * 20;
    let attempts = 0;
    while (placed < mineCount && attempts < maxAttempts) {
      attempts++;
      const rr = Math.floor(Math.random() * rCount);
      const cc = Math.floor(Math.random() * cCount);
      const key = `${rr},${cc}`;

      if (!safeSet.has(key) && !newBoard[rr][cc].isMine) {
        newBoard[rr][cc].isMine = true;
        placed++;
      }
    }

    // Fallback if field is extremely dense and safeSet needed to shrink
    if (placed < mineCount) {
      for (let r = 0; r < rCount && placed < mineCount; r++) {
        for (let c = 0; c < cCount && placed < mineCount; c++) {
          if (r === initialR && c === initialC) continue;
          if (!newBoard[r][c].isMine) {
            newBoard[r][c].isMine = true;
            placed++;
          }
        }
      }
    }

    // Calculate neighbor counts
    for (let r = 0; r < rCount; r++) {
      for (let c = 0; c < cCount; c++) {
        if (newBoard[r][c].isMine) continue;
        let count = 0;
        for (const [dr, dc] of DIRECTIONS) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < rCount && nc >= 0 && nc < cCount && newBoard[nr][nc].isMine) {
            count++;
          }
        }
        newBoard[r][c].count = count;
      }
    }

    return newBoard;
  };

  // Broadcast duel progress helper
  const broadcastProgress = useCallback((revealedCount, nonMineCount) => {
    const progressPct = Math.round((revealedCount / nonMineCount) * 100);
    if (socket && mode === "match" && roomCode) {
      socket.emit("game_action", {
        roomCode,
        gameType: "minesweeper",
        action: "progress",
        state: { progress: progressPct },
        payload: { progress: progressPct },
        move: { progress: progressPct },
        userId,
        userName,
      });
    }
  }, [socket, mode, roomCode, userId, userName]);

  // Handle player defeat: reveal true mines, false flags, and highlight detonated mine
  const handleDefeat = (hitR, hitC, activeBoard) => {
    try {
      soundFx.playGameOver?.();
    } catch { /* ignore */ }

    const revealedLosingBoard = activeBoard.map((row) =>
      row.map((cl) => {
        // Mine that was detonated by player
        if (cl.r === hitR && cl.c === hitC) {
          return { ...cl, isRevealed: true, hitMine: true };
        }
        // Correctly flagged mine stays flagged
        if (cl.isMine && cl.isFlagged) {
          return cl;
        }
        // Unflagged mine gets revealed
        if (cl.isMine && !cl.isFlagged) {
          return { ...cl, isRevealed: true };
        }
        // False flag (player placed flag on a safe cell)
        if (!cl.isMine && cl.isFlagged) {
          return { ...cl, isRevealed: true, falseFlag: true };
        }
        return cl;
      })
    );
    setBoard(revealedLosingBoard);
    setGameState("lost");
    setIsPressing(false);
    setHintCell(null);
  };

  // Handle player victory: flag all mines and celebrate
  const handleVictory = (activeBoard) => {
    try {
      soundFx.playWin?.();
    } catch { /* ignore */ }

    confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
    const winningBoard = activeBoard.map((row) =>
      row.map((cl) => {
        if (cl.isMine) return { ...cl, isFlagged: true };
        return cl;
      })
    );
    setBoard(winningBoard);
    setGameState("won");
    setFlagsCount(totalMines);
    setIsPressing(false);
    setHintCell(null);
    if (elapsedSeconds > 0 && (!bestTime || elapsedSeconds < bestTime)) {
      setBestTime(elapsedSeconds);
      saveBest(`minesweeper_${level}`, elapsedSeconds);
    }
  };

  // Reveal cell and recursive flood-fill
  const revealCell = (r, c) => {
    if (gameState === "won" || gameState === "lost") return;
    if (hintCell) setHintCell(null);

    let activeBoard = board;
    const isFirst = !isGenerated;

    if (isFirst) {
      activeBoard = generateMines(r, c, board, rows, cols, totalMines);
      setIsGenerated(true);
      setGameState("playing");
    }

    const cell = activeBoard[r][c];
    if (cell.isRevealed || cell.isFlagged) return;

    // Hit a mine!
    if (cell.isMine) {
      handleDefeat(r, c, activeBoard);
      return;
    }

    // Flood-fill reveal
    const newBoard = activeBoard.map((row) => row.map((cl) => ({ ...cl })));
    const queue = [[r, c]];
    newBoard[r][c].isRevealed = true;
    try {
      soundFx.playTap?.();
    } catch { /* ignore */ }

    while (queue.length > 0) {
      const [currR, currC] = queue.shift();
      const currCell = newBoard[currR][currC];

      if (currCell.count === 0 && !currCell.isMine) {
        for (const [dr, dc] of DIRECTIONS) {
          const nr = currR + dr;
          const nc = currC + dc;
          if (
            nr >= 0 &&
            nr < rows &&
            nc >= 0 &&
            nc < cols &&
            !newBoard[nr][nc].isRevealed &&
            !newBoard[nr][nc].isFlagged &&
            !newBoard[nr][nc].isMine
          ) {
            newBoard[nr][nc].isRevealed = true;
            queue.push([nr, nc]);
          }
        }
      }
    }

    // Check Win Condition: All non-mine cells are revealed
    const nonMineCount = rows * cols - totalMines;
    let revealedCount = 0;
    for (let rowIdx = 0; rowIdx < rows; rowIdx++) {
      for (let colIdx = 0; colIdx < cols; colIdx++) {
        if (newBoard[rowIdx][colIdx].isRevealed && !newBoard[rowIdx][colIdx].isMine) {
          revealedCount++;
        }
      }
    }

    broadcastProgress(revealedCount, nonMineCount);

    if (revealedCount === nonMineCount) {
      handleVictory(newBoard);
    } else {
      setBoard(newBoard);
    }
  };

  // CHORDING: When clicking an already revealed numbered cell whose surrounding flag count equals its number,
  // reveal all remaining unflagged neighbors!
  const handleChord = (r, c) => {
    if (gameState !== "playing") return;
    if (hintCell) setHintCell(null);
    const cell = board[r][c];
    if (!cell.isRevealed || cell.count === 0) return;

    // Count surrounding flags
    let flagCount = 0;
    for (const [dr, dc] of DIRECTIONS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
        if (board[nr][nc].isFlagged) flagCount++;
      }
    }

    // Only chord if flags match the exact clue number
    if (flagCount !== cell.count) return;

    let hitMine = false;
    let mineR = -1;
    let mineC = -1;
    const toReveal = [];

    for (const [dr, dc] of DIRECTIONS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
        const neighbor = board[nr][nc];
        if (!neighbor.isRevealed && !neighbor.isFlagged) {
          if (neighbor.isMine) {
            hitMine = true;
            mineR = nr;
            mineC = nc;
          } else {
            toReveal.push([nr, nc]);
          }
        }
      }
    }

    // Detonated by bad chord
    if (hitMine) {
      handleDefeat(mineR, mineC, board);
      return;
    }

    if (toReveal.length === 0) return;

    // Reveal unflagged neighbors and flood-fill any with count 0
    const newBoard = board.map((row) => row.map((cl) => ({ ...cl })));
    try {
      soundFx.playTap?.();
    } catch { /* ignore */ }

    const queue = [...toReveal];
    for (const [tr, tc] of toReveal) {
      newBoard[tr][tc].isRevealed = true;
    }

    while (queue.length > 0) {
      const [currR, currC] = queue.shift();
      const currCell = newBoard[currR][currC];

      if (currCell.count === 0 && !currCell.isMine) {
        for (const [dr, dc] of DIRECTIONS) {
          const nr = currR + dr;
          const nc = currC + dc;
          if (
            nr >= 0 &&
            nr < rows &&
            nc >= 0 &&
            nc < cols &&
            !newBoard[nr][nc].isRevealed &&
            !newBoard[nr][nc].isFlagged &&
            !newBoard[nr][nc].isMine
          ) {
            newBoard[nr][nc].isRevealed = true;
            queue.push([nr, nc]);
          }
        }
      }
    }

    // Check Win Condition
    const nonMineCount = rows * cols - totalMines;
    let revealedCount = 0;
    for (let rowIdx = 0; rowIdx < rows; rowIdx++) {
      for (let colIdx = 0; colIdx < cols; colIdx++) {
        if (newBoard[rowIdx][colIdx].isRevealed && !newBoard[rowIdx][colIdx].isMine) {
          revealedCount++;
        }
      }
    }

    broadcastProgress(revealedCount, nonMineCount);

    if (revealedCount === nonMineCount) {
      handleVictory(newBoard);
    } else {
      setBoard(newBoard);
    }
  };

  // Toggle Flag on Cell
  const toggleFlag = (e, r, c) => {
    if (e && e.preventDefault) e.preventDefault();
    if (gameState === "won" || gameState === "lost") return;
    if (hintCell) setHintCell(null);

    const cell = board[r][c];
    if (cell.isRevealed) return;

    try {
      soundFx.playPop?.();
    } catch { /* ignore */ }

    const newBoard = board.map((row) => row.map((cl) => ({ ...cl })));
    const nextFlagged = !cell.isFlagged;
    newBoard[r][c].isFlagged = nextFlagged;
    setBoard(newBoard);
    setFlagsCount((cnt) => (nextFlagged ? cnt + 1 : Math.max(0, cnt - 1)));
  };

  // Unified cell click handler: supports Dig, Flag Mode, and Quick Chording
  const handleCellClick = (r, c) => {
    if (longPressedRef.current) {
      longPressedRef.current = false;
      return;
    }

    const cell = board[r][c];
    if (isFlagMode) {
      toggleFlag(null, r, c);
      return;
    }

    if (cell.isRevealed) {
      if (cell.count > 0) {
        handleChord(r, c);
      }
      return;
    }

    revealCell(r, c);
  };

  // Touch handlers for mobile long-press to flag
  const handleTouchStart = (r, c) => {
    touchMovedRef.current = false;
    longPressedRef.current = false;
    setIsPressing(true);

    touchTimerRef.current = setTimeout(() => {
      if (!touchMovedRef.current && (gameState === "idle" || gameState === "playing")) {
        longPressedRef.current = true;
        try {
          if (navigator.vibrate) navigator.vibrate(30);
        } catch { /* ignore */ }
        toggleFlag(null, r, c);
      }
    }, 320);
  };

  const handleTouchMove = () => {
    touchMovedRef.current = true;
    if (touchTimerRef.current) {
      clearTimeout(touchTimerRef.current);
      touchTimerRef.current = null;
    }
  };

  const handleTouchEnd = () => {
    setIsPressing(false);
    if (touchTimerRef.current) {
      clearTimeout(touchTimerRef.current);
      touchTimerRef.current = null;
    }
  };

  // Hint logic: finds guaranteed safe tiles or mines to help beginners understand the logic
  const giveHint = () => {
    if (gameState === "won" || gameState === "lost") return;

    // If game has not started, suggest center
    if (!isGenerated) {
      const centerR = Math.floor(rows / 2);
      const centerC = Math.floor(cols / 2);
      setHintCell({
        r: centerR,
        c: centerC,
        type: "safe",
        message: "Start here! First click is 100% safe and opens up space.",
      });
      return;
    }

    // Check for logical deductions
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = board[r][c];
        if (!cell.isRevealed || cell.count === 0) continue;

        const unrevealedNeighbors = [];
        let flagCount = 0;

        for (const [dr, dc] of DIRECTIONS) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
            const nb = board[nr][nc];
            if (nb.isFlagged) {
              flagCount++;
            } else if (!nb.isRevealed) {
              unrevealedNeighbors.push({ r: nr, c: nc });
            }
          }
        }

        if (unrevealedNeighbors.length === 0) continue;

        // Deduction 1: Flags match count -> all other unrevealed neighbors are SAFE!
        if (flagCount === cell.count) {
          const target = unrevealedNeighbors[0];
          setHintCell({
            r: target.r,
            c: target.c,
            type: "safe",
            message: `Click here! The '${cell.count}' already has its bomb(s) flagged, so this is safe!`,
          });
          return;
        }

        // Deduction 2: Unrevealed neighbors + flags === count -> all unrevealed MUST BE BOMBS!
        if (unrevealedNeighbors.length + flagCount === cell.count) {
          const target = unrevealedNeighbors[0];
          setHintCell({
            r: target.r,
            c: target.c,
            type: "mine",
            message: `Bomb here! The '${cell.count}' touches only this unopened box. Flag it with 🚩!`,
          });
          return;
        }
      }
    }

    // Fallback: Pick any safe unrevealed cell
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!board[r][c].isRevealed && !board[r][c].isFlagged && !board[r][c].isMine) {
          setHintCell({
            r,
            c,
            type: "safe",
            message: "Guaranteed safe box to open!",
          });
          return;
        }
      }
    }
  };

  // Status face indicator with classic Minesweeper emotional states
  const statusEmoji = useMemo(() => {
    if (gameState === "won") return "😎";
    if (gameState === "lost") return "😵";
    if (isPressing) return "😮";
    if (gameState === "playing") return "🙂";
    return "😊";
  }, [gameState, isPressing]);

  return (
    <div className="flex flex-col items-center w-full max-w-lg select-none">
      {/* 1. Header Toolbar: Mode Switcher, How to Play & Quick Reset */}
      <div className="w-full flex flex-col gap-2 mb-2 px-1">
        <div className="flex items-center justify-between w-full">
          <div className="flex items-center gap-1.5 p-1 bg-slate-900/90 rounded-2xl border border-white/10 backdrop-blur">
            <button
              type="button"
              onClick={() => setMode("solo")}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                mode === "solo"
                  ? "bg-amber-500 text-slate-950 font-black shadow-md shadow-amber-500/30"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Solo Field
            </button>
            <button
              type="button"
              onClick={() => setMode("match")}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                mode === "match"
                  ? "bg-amber-500 text-slate-950 font-black shadow-md shadow-amber-500/30"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Duel Race
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {/* How to Play Guide Button */}
            <button
              type="button"
              onClick={() => setShowHowToPlay(true)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-400/40 text-xs font-bold transition-all cursor-pointer shadow-sm active:scale-95"
              title="Learn how to play Minesweeper"
            >
              <FiHelpCircle className="w-3.5 h-3.5 text-amber-400" />
              <span>Rules</span>
            </button>

            {/* Quick Reset */}
            <button
              type="button"
              onClick={() => resetGame(level)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-300 hover:text-white border border-white/10 text-xs font-semibold transition-all cursor-pointer"
              title="Reset Field"
            >
              <FiRefreshCw className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden xs:inline">New Game</span>
            </button>
          </div>
        </div>

        {/* Level 1-10 Selector Bar with Standard Benchmarks */}
        <div className="w-full p-2.5 rounded-2xl bg-slate-900/80 border border-white/10 backdrop-blur-md flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
              <FiSliders className="w-3.5 h-3.5 text-amber-400" />
              <span>Level {level}:</span>
              <span className="text-amber-300 font-extrabold">{currentConfig.name}</span>
            </div>
            <span className="text-[11px] text-slate-400 font-mono">
              {rows}x{cols} • {totalMines} Mines ({Math.round((totalMines / (rows * cols)) * 100)}% Density)
            </span>
          </div>

          {/* 1 to 10 Quick Select Buttons */}
          <div className="grid grid-cols-10 gap-1 w-full pt-1">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((lvl) => {
              const isActive = level === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setLevel(lvl)}
                  className={`py-1 rounded-lg text-[11px] font-black transition-all cursor-pointer border ${
                    isActive
                      ? "bg-gradient-to-t from-amber-500 to-yellow-400 text-slate-950 border-amber-300 shadow-md shadow-amber-500/30 scale-105"
                      : "bg-white/[0.04] text-slate-400 hover:text-white border-white/5 hover:bg-white/[0.08]"
                  }`}
                  title={MINESWEEPER_LEVELS[lvl].desc}
                >
                  {lvl}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 2. Top Stats HUD: Digital Mine Counter, Smiley Button, Hint Button, Mobile Flag Toggle, Digital Timer */}
      <div className="w-full flex items-center justify-between px-3 py-2 mb-2 bg-slate-900/90 rounded-2xl border border-white/10 shadow-lg">
        {/* Remaining Mines LED Counter */}
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-black/60 border border-white/10 text-rose-400 font-mono font-black text-sm tracking-widest shadow-inner">
          <span className="text-xs">💣</span>
          <span>{String(totalMines - flagsCount).padStart(3, " ")}</span>
        </div>

        {/* Interactive Smiley Button */}
        <button
          type="button"
          onClick={() => resetGame(level)}
          className="text-2xl hover:scale-115 active:scale-95 transition-transform cursor-pointer p-1.5 rounded-2xl hover:bg-white/10 active:bg-white/20 border border-white/5"
          title="Restart field with same level"
        >
          {statusEmoji}
        </button>

        {/* Action Controls: Hint, Flag Toggle & Digital Timer */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Hint Button */}
          <button
            type="button"
            onClick={giveHint}
            className="flex items-center gap-1 px-2 py-1 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-300 text-xs font-bold transition-all cursor-pointer shadow-sm active:scale-95"
            title="Get a hint for the next move"
          >
            <FiZap className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden xs:inline">Hint</span>
          </button>

          {/* Flag Mode Toggle */}
          <button
            type="button"
            onClick={() => setIsFlagMode((f) => !f)}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
              isFlagMode
                ? "bg-amber-500/25 border-amber-400 text-amber-300 ring-2 ring-amber-400/40"
                : "bg-white/[0.06] border-white/10 text-slate-300 hover:text-white"
            }`}
            title="Toggle Flagging Mode (Useful for Mobile Tap)"
          >
            <FiFlag className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-[10px] uppercase font-mono">{isFlagMode ? "Flag" : "Dig"}</span>
          </button>

          {/* Digital Timer */}
          <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-black/60 border border-white/10 text-cyan-400 font-mono font-black text-sm tracking-widest shadow-inner">
            <FiClock className="w-3 h-3 text-cyan-400/80" />
            <span>{String(Math.min(999, elapsedSeconds)).padStart(3, "0")}</span>
          </div>
        </div>
      </div>

      {/* Duel progress bar if in match mode */}
      {mode === "match" && (
        <div className="w-full mb-2 px-3 py-1.5 bg-slate-900/80 rounded-2xl border border-violet-500/30">
          <div className="flex justify-between text-[11px] font-bold text-slate-300 mb-1">
            <span>Room Duel vs Opponent</span>
            <span>Opponent Progress: {opponentProgress}%</span>
          </div>
          <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="bg-gradient-to-r from-amber-400 to-rose-500 h-full transition-all duration-300"
              style={{ width: `${opponentProgress}%` }}
            />
          </div>
        </div>
      )}

      {/* Active Hint Alert Banner */}
      <AnimatePresence>
        {hintCell && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className={`w-full p-2.5 mb-2 rounded-2xl text-xs font-bold flex items-center justify-between shadow-lg border backdrop-blur ${
              hintCell.type === "safe"
                ? "bg-emerald-950/90 border-emerald-500/60 text-emerald-300"
                : "bg-amber-950/90 border-amber-500/60 text-amber-300"
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="text-lg">{hintCell.type === "safe" ? "💡" : "⚠️"}</span>
              <span>{hintCell.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setHintCell(null)}
              className="text-slate-400 hover:text-white px-2 py-0.5 rounded-lg hover:bg-white/10 text-xs"
            >
              ✕
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Victory / Defeat Non-Intrusive Banner (Board remains 100% visible!) */}
      <AnimatePresence>
        {gameState === "won" && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            className="w-full p-2.5 mb-2 rounded-2xl bg-emerald-950/80 border-2 border-emerald-400/60 text-emerald-200 flex items-center justify-between text-xs font-bold shadow-xl backdrop-blur"
          >
            <div className="flex items-center gap-2">
              <span className="text-xl">🏆</span>
              <div>
                <span className="block text-emerald-300 font-black">Field Cleared! Level {level} Won</span>
                <span className="text-[10px] text-emerald-400/80 font-mono">Cleared {rows * cols - totalMines} safe cells in {elapsedSeconds}s</span>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => resetGame(level)}
                className="px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition-all cursor-pointer shadow-sm active:scale-95"
              >
                Replay 🔄
              </button>
              {level < 10 && (
                <button
                  type="button"
                  onClick={() => setLevel((l) => Math.min(10, l + 1))}
                  className="px-3 py-1 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black transition-all cursor-pointer shadow-sm active:scale-95"
                >
                  Lvl {level + 1} ▶
                </button>
              )}
            </div>
          </motion.div>
        )}
        {gameState === "lost" && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            className="w-full p-2.5 mb-2 rounded-2xl bg-rose-950/80 border-2 border-rose-500/60 text-rose-200 flex items-center justify-between text-xs font-bold shadow-xl backdrop-blur"
          >
            <div className="flex items-center gap-2">
              <span className="text-xl">💥</span>
              <div>
                <span className="block text-rose-300 font-black">Detonation! Mine Exploded</span>
                <span className="text-[10px] text-rose-400/80">True mines & false flags revealed below</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => resetGame(level)}
              className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold transition-all cursor-pointer shadow-sm active:scale-95"
            >
              Try Again 🔄
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3. TACTILE 3D MINESWEEPER MATRIX */}
      <div
        className="relative p-2 sm:p-2.5 rounded-3xl bg-slate-950 border-2 border-white/15 shadow-[0_16px_48px_0_rgba(0,0,0,0.6)] flex items-center justify-center select-none touch-manipulation"
        onMouseDown={() => setIsPressing(true)}
        onMouseUp={() => setIsPressing(false)}
        onMouseLeave={() => setIsPressing(false)}
      >
        <div
          className="grid gap-1 rounded-2xl overflow-hidden p-1.5 bg-slate-900/90 border border-white/10 shadow-inner"
          style={{
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
            width: "clamp(280px, min(90vw, 56vh), 460px)",
            height: "clamp(280px, min(90vw, 56vh), 460px)",
            aspectRatio: `${cols} / ${rows}`,
          }}
        >
          {board.map((row) =>
            row.map((cell) => {
              const { r, c, isMine, isRevealed, isFlagged, count, hitMine, falseFlag } = cell;
              const isTargetedByHint = hintCell && hintCell.r === r && hintCell.c === c;

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => handleCellClick(r, c)}
                  onContextMenu={(e) => toggleFlag(e, r, c)}
                  onTouchStart={() => handleTouchStart(r, c)}
                  onTouchMove={handleTouchMove}
                  onTouchEnd={handleTouchEnd}
                  className={`relative flex items-center justify-center font-black transition-all aspect-square select-none ${
                    isRevealed
                      ? hitMine
                        ? "bg-rose-600 border-2 border-rose-300 text-white shadow-lg animate-pulse rounded-lg"
                        : falseFlag
                        ? "bg-rose-950/70 border border-rose-500/70 text-rose-300 rounded-lg shadow-inner"
                        : isMine
                        ? "bg-slate-950 border border-rose-500/40 text-rose-400 rounded-lg shadow-inner"
                        : count > 0
                        ? "bg-slate-900/90 border border-slate-800/80 shadow-[inset_0_2px_4px_rgba(0,0,0,0.4)] rounded-lg cursor-pointer hover:bg-slate-800/60"
                        : "bg-slate-950/80 border border-slate-800/60 shadow-[inset_0_2px_4px_rgba(0,0,0,0.6)] rounded-lg cursor-default"
                      : "bg-slate-700/90 hover:bg-slate-600/90 active:scale-95 border-t-slate-500/70 border-l-slate-500/70 border-b-slate-950/90 border-r-slate-950/90 border-2 rounded-lg shadow-sm cursor-pointer"
                  } ${
                    isTargetedByHint
                      ? hintCell.type === "safe"
                        ? "ring-4 ring-emerald-400 ring-offset-2 ring-offset-slate-950 animate-bounce z-20"
                        : "ring-4 ring-amber-400 ring-offset-2 ring-offset-slate-950 animate-bounce z-20"
                      : ""
                  }`}
                  style={{
                    fontSize: "clamp(10px, 2.8vw, 16px)",
                  }}
                  aria-label={`Cell ${r + 1}, ${c + 1}`}
                >
                  {isRevealed ? (
                    hitMine ? (
                      <span className="scale-110">💥</span>
                    ) : falseFlag ? (
                      <span className="text-rose-400 font-black">❌</span>
                    ) : isMine ? (
                      <span>💣</span>
                    ) : count > 0 ? (
                      <span className={`font-black ${NUMBER_COLORS[count] || "text-white"}`}>
                        {count}
                      </span>
                    ) : null
                  ) : isFlagged ? (
                    <span className="text-amber-400 drop-shadow-sm scale-105">🚩</span>
                  ) : null}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Bottom Controls Legend & Quick Guide */}
      <div className="w-full flex flex-col gap-1 text-[11px] text-slate-400 px-2 mt-2.5">
        <div className="flex items-center justify-between">
          <span>💡 Tap to Dig • Right-click / Hold to Flag 🚩</span>
          <span className="text-[10px] text-emerald-400 font-semibold">100% First-Click Safe</span>
        </div>
        <div className="text-[10px] text-slate-500">
          ⚡ <strong>Chording:</strong> Tap a revealed number with its bombs flagged to sweep neighbors. Tap <strong>Rules</strong> or <strong>Hint</strong> anytime!
        </div>
      </div>

      {/* Interactive Visual How-to-Play Modal */}
      <AnimatePresence>
        {showHowToPlay && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 select-none"
            onClick={() => setShowHowToPlay(false)}
          >
            <motion.div
              initial={{ scale: 0.92, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.92, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-slate-900 border-2 border-amber-400/40 rounded-3xl p-5 shadow-2xl text-slate-200 flex flex-col gap-3.5 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">💣</span>
                  <h3 className="text-lg font-black text-white">How to Play Minesweeper</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowHowToPlay(false)}
                  className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white flex items-center justify-center font-bold text-sm cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {/* The Goal */}
              <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs">
                <strong className="text-amber-300 block text-sm mb-1">🎯 The Goal</strong>
                Open all the safe boxes without clicking on any hidden bombs!
              </div>

              {/* Visual 3x3 Example */}
              <div className="flex flex-col gap-1.5 p-3 rounded-2xl bg-slate-950 border border-white/10">
                <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider text-center">
                  What do the numbers mean?
                </span>
                <div className="grid grid-cols-3 gap-1.5 w-36 mx-auto my-1.5 font-mono font-black text-sm">
                  <div className="h-10 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-500 text-xs">Safe</div>
                  <div className="h-10 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-500 text-xs">Safe</div>
                  <div className="h-10 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-500 text-xs">Safe</div>

                  <div className="h-10 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-500 text-xs">Safe</div>
                  <div className="h-10 rounded-lg bg-slate-900 border border-blue-500/40 text-blue-400 flex items-center justify-center text-base shadow-sm">1</div>
                  <div className="h-10 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-500 text-xs">Safe</div>

                  <div className="h-10 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-500 text-xs">Safe</div>
                  <div className="h-10 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-500 text-xs">Safe</div>
                  <div className="h-10 rounded-lg bg-slate-700 border-2 border-amber-400 text-amber-300 flex items-center justify-center text-base shadow-md animate-pulse">🚩</div>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed text-center">
                  The blue <strong className="text-blue-400">1</strong> means: <em>"There is 1 bomb touching me."</em> Since 7 boxes are already safe, the 1 remaining unopened box <strong>must be the bomb</strong>, so we flag it with <strong className="text-amber-400">🚩</strong>!
                </p>
              </div>

              {/* 3 Simple Steps */}
              <div className="flex flex-col gap-2 text-xs">
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-cyan-500/20 text-cyan-400 font-bold flex items-center justify-center shrink-0 text-[11px]">1</span>
                  <p><strong>Click anywhere to start</strong> — Your first click is 100% safe and opens an open pocket.</p>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-400 font-bold flex items-center justify-center shrink-0 text-[11px]">2</span>
                  <p><strong>Flag the bombs</strong> — Right-click (or hold your finger on mobile) to mark suspected bombs with 🚩.</p>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 font-bold flex items-center justify-center shrink-0 text-[11px]">3</span>
                  <p><strong>Click safe boxes</strong> — Left-click (or tap) boxes that you deduce are safe.</p>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-violet-500/20 text-violet-400 font-bold flex items-center justify-center shrink-0 text-[11px]">💡</span>
                  <p><strong>Use the Hint button!</strong> Tap <strong>Hint</strong> anytime if you are stuck, and it will highlight the next move for you!</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowHowToPlay(false)}
                className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black text-xs sm:text-sm shadow-lg shadow-amber-500/20 cursor-pointer active:scale-95 transition-all mt-1"
              >
                Got It! Let's Play 🎮
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
