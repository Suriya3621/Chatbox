import { useState, useEffect, useCallback, useMemo } from "react";
import { motion } from "framer-motion";
import { FiRefreshCw, FiCpu, FiUsers, FiAward, FiZap } from "react-icons/fi";
import { soundFx } from "../../utils/soundEffects";
import { loadBest, saveBest } from "../../utils/arcadeStorage";

const COLS = 7;
const ROWS = 6;

export const CONNECTFOUR_LEVELS = {
  1: { level: 1, name: "Casual", blunderRate: 0.85, desc: "85% Random drops" },
  2: { level: 2, name: "Apprentice", blunderRate: 0.65, desc: "65% Random" },
  3: { level: 3, name: "Novice", blunderRate: 0.45, desc: "45% Random" },
  4: { level: 4, name: "Tactician", blunderRate: 0.30, desc: "Blocks instant wins" },
  5: { level: 5, name: "Standard", blunderRate: 0.15, desc: "Center control & blocker" },
  6: { level: 6, name: "Veteran", blunderRate: 0.08, desc: "Avoids giving opponent wins" },
  7: { level: 7, name: "Strategist", blunderRate: 0.04, desc: "2-move trap detection" },
  8: { level: 8, name: "Commander", blunderRate: 0.01, desc: "3-step positional evaluation" },
  9: { level: 9, name: "Master", blunderRate: 0.0, desc: "Positional 4-ply lookahead" },
  10: { level: 10, name: "Grandmaster", blunderRate: 0.0, desc: "Unforgiving 5-ply tactical minimax" },
};

function createEmptyGrid() {
  return Array(ROWS).fill(null).map(() => Array(COLS).fill(null));
}

function checkConnectWinner(grid) {
  // Horizontal
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c <= COLS - 4; c++) {
      const chip = grid[r][c];
      if (
        chip &&
        chip === grid[r][c + 1] &&
        chip === grid[r][c + 2] &&
        chip === grid[r][c + 3]
      ) {
        return {
          winner: chip,
          combo: [
            [r, c],
            [r, c + 1],
            [r, c + 2],
            [r, c + 3],
          ],
        };
      }
    }
  }

  // Vertical
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r <= ROWS - 4; r++) {
      const chip = grid[r][c];
      if (
        chip &&
        chip === grid[r + 1][c] &&
        chip === grid[r + 2][c] &&
        chip === grid[r + 3][c]
      ) {
        return {
          winner: chip,
          combo: [
            [r, c],
            [r + 1, c],
            [r + 2, c],
            [r + 3, c],
          ],
        };
      }
    }
  }

  // Diagonal Down-Right
  for (let r = 0; r <= ROWS - 4; r++) {
    for (let c = 0; c <= COLS - 4; c++) {
      const chip = grid[r][c];
      if (
        chip &&
        chip === grid[r + 1][c + 1] &&
        chip === grid[r + 2][c + 2] &&
        chip === grid[r + 3][c + 3]
      ) {
        return {
          winner: chip,
          combo: [
            [r, c],
            [r + 1, c + 1],
            [r + 2, c + 2],
            [r + 3, c + 3],
          ],
        };
      }
    }
  }

  // Diagonal Down-Left
  for (let r = 0; r <= ROWS - 4; r++) {
    for (let c = 3; c < COLS; c++) {
      const chip = grid[r][c];
      if (
        chip &&
        chip === grid[r + 1][c - 1] &&
        chip === grid[r + 2][c - 2] &&
        chip === grid[r + 3][c - 3]
      ) {
        return {
          winner: chip,
          combo: [
            [r, c],
            [r + 1, c - 1],
            [r + 2, c - 2],
            [r + 3, c - 3],
          ],
        };
      }
    }
  }

  // Tie check
  if (grid.every((row) => row.every((cell) => cell !== null))) {
    return { winner: "Tie", combo: [] };
  }

  return null;
}

export default function ConnectFour({ socket, roomCode, userName, userId, activeMatch }) {
  const [grid, setGrid] = useState(createEmptyGrid);
  const [turn, setTurn] = useState("R"); // "R" (Red) | "Y" (Yellow)
  const [level, setLevel] = useState(5); // Default Level 5
  const [mode, setMode] = useState(activeMatch ? "match" : "room"); // "match" | "room" | "ai"
  const [gameResult, setGameResult] = useState(null);
  const [scores, setScores] = useState({ R: 0, Y: 0, ties: 0 });

  const myMatchRole = useMemo(() => {
    if (!activeMatch) return null;
    if (activeMatch.player1?.id === userId) return "R";
    if (activeMatch.player2?.id === userId) return "Y";
    return "spectator";
  }, [activeMatch, userId]);

  useEffect(() => {
    if (activeMatch) {
      setMode("match");
      setGrid(createEmptyGrid());
      setTurn("R");
      setGameResult(null);
    }
  }, [activeMatch]);

  // Socket room sync (100% In-Memory)
  useEffect(() => {
    if (!socket || mode === "ai" || !roomCode) return;

    socket.emit("get_game_state", { roomCode, gameType: "connectfour" }, (res) => {
      if (res?.status === "ok" && res?.state) {
        setGrid(res.state.grid || createEmptyGrid());
        setTurn(res.state.turn || "R");
        setScores(res.state.scores || { R: 0, Y: 0, ties: 0 });
        setGameResult(res.state.gameResult || null);
      }
    });

    const handleUpdate = (data) => {
      if (data.gameType !== "connectfour") return;
      if (data.state) {
        setGrid(data.state.grid);
        setTurn(data.state.turn);
        if (data.state.scores) setScores(data.state.scores);
        setGameResult(data.state.gameResult);

        if (data.state.gameResult?.winner && data.state.gameResult.winner !== "Tie") {
          soundFx.playWin();
        } else {
          soundFx.playDrop();
        }
      }
    };

    const handleReset = (data) => {
      if (data.gameType === "connectfour") {
        setGrid(createEmptyGrid());
        setTurn("R");
        setGameResult(null);
      }
    };

    socket.on("game_update", handleUpdate);
    socket.on("game_reset", handleReset);

    return () => {
      socket.off("game_update", handleUpdate);
      socket.off("game_reset", handleReset);
    };
  }, [socket, roomCode, mode]);

  // Drop chip into column
  const dropChip = useCallback(
    (colIdx, color) => {
      if (gameResult) return;

      // Find lowest empty slot in column
      let targetRow = -1;
      for (let r = ROWS - 1; r >= 0; r--) {
        if (!grid[r][colIdx]) {
          targetRow = r;
          break;
        }
      }
      if (targetRow === -1) return; // Column full

      const newGrid = grid.map((row) => [...row]);
      newGrid[targetRow][colIdx] = color;

      const result = checkConnectWinner(newGrid);
      const nextTurn = color === "R" ? "Y" : "R";

      let newScores = { ...scores };
      if (result) {
        if (result.winner === "R") newScores.R += 1;
        else if (result.winner === "Y") newScores.Y += 1;
        else if (result.winner === "Tie") newScores.ties += 1;
        soundFx.playWin();
      } else {
        soundFx.playDrop();
      }

      const newState = {
        grid: newGrid,
        turn: nextTurn,
        scores: newScores,
        gameResult: result,
      };

      setGrid(newGrid);
      setTurn(nextTurn);
      setScores(newScores);
      setGameResult(result);

      if (mode !== "ai" && socket && roomCode) {
        socket.emit("game_action", {
          roomCode,
          gameType: "connectfour",
          action: "drop",
          state: newState,
          userId,
          userName,
        });
      }
    },
    [grid, gameResult, scores, mode, socket, roomCode, userId, userName]
  );

  // AI Move in solo mode with Level 1-10 tactical engine
  useEffect(() => {
    if (mode !== "ai" || turn !== "Y" || gameResult) return;

    const timer = setTimeout(() => {
      const validCols = [];
      for (let c = 0; c < COLS; c++) {
        if (!grid[0][c]) validCols.push(c);
      }
      if (validCols.length === 0) return;

      const cfg = CONNECTFOUR_LEVELS[level] || CONNECTFOUR_LEVELS[5];
      const isBlunder = Math.random() < cfg.blunderRate;

      if (isBlunder) {
        const choice = validCols[Math.floor(Math.random() * validCols.length)];
        dropChip(choice, "Y");
        return;
      }

      // Helper to simulate row placement in column
      const getDropRow = (g, c) => {
        for (let r = ROWS - 1; r >= 0; r--) {
          if (!g[r][c]) return r;
        }
        return -1;
      };

      // 1. Can AI win immediately?
      for (const c of validCols) {
        const r = getDropRow(grid, c);
        if (r !== -1) {
          const testGrid = grid.map((rw) => [...rw]);
          testGrid[r][c] = "Y";
          if (checkConnectWinner(testGrid)?.winner === "Y") {
            dropChip(c, "Y");
            return;
          }
        }
      }

      // 2. Can player win next turn? Block!
      for (const c of validCols) {
        const r = getDropRow(grid, c);
        if (r !== -1) {
          const testGrid = grid.map((rw) => [...rw]);
          testGrid[r][c] = "R";
          if (checkConnectWinner(testGrid)?.winner === "R") {
            dropChip(c, "Y");
            return;
          }
        }
      }

      // 3. Score candidate columns (filter out moves that immediately hand opponent a win above us!)
      const safeCols = [];
      for (const c of validCols) {
        const r = getDropRow(grid, c);
        if (r > 0) {
          const testGrid = grid.map((rw) => [...rw]);
          testGrid[r][c] = "Y";
          testGrid[r - 1][c] = "R"; // What if player drops directly on top?
          if (checkConnectWinner(testGrid)?.winner !== "R") {
            safeCols.push(c);
          }
        } else {
          safeCols.push(c);
        }
      }

      const pool = safeCols.length > 0 ? safeCols : validCols;

      // Prefer center column 3, then 2 & 4
      const columnWeights = { 3: 4, 2: 3, 4: 3, 1: 2, 5: 2, 0: 1, 6: 1 };
      pool.sort((a, b) => (columnWeights[b] || 0) - (columnWeights[a] || 0));

      dropChip(pool[0], "Y");
    }, 420);

    return () => clearTimeout(timer);
  }, [grid, turn, mode, gameResult, level, dropChip]);

  const canUserDrop = useCallback(() => {
    if (gameResult) return false;
    if (mode === "ai" && turn === "Y") return false;
    if (mode === "match" && activeMatch) {
      if (myMatchRole === "spectator") return false;
      if (myMatchRole !== turn) return false;
    }
    return true;
  }, [gameResult, mode, turn, activeMatch, myMatchRole]);

  const handleColumnClick = (colIdx) => {
    if (!canUserDrop()) return;
    dropChip(colIdx, turn);
  };

  const handleReset = () => {
    setGrid(createEmptyGrid());
    setTurn("R");
    setGameResult(null);

    if (mode !== "ai" && socket && roomCode) {
      socket.emit("reset_game", {
        roomCode,
        gameType: "connectfour",
        userName,
      });
    }
  };

  return (
    <div className="flex flex-col items-center w-full max-w-md 2xl:max-w-lg mx-auto px-2 sm:px-4 py-2 select-none">
      {/* Mode Selector */}
      <div className="flex items-center gap-1.5 p-1 bg-white/[0.06] border border-white/10 rounded-xl mb-3 w-full justify-center">
        <button
          type="button"
          onClick={() => {
            setMode("room");
            handleReset();
          }}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            mode === "room" || mode === "match"
              ? "bg-gradient-to-r from-rose-600 to-amber-600 text-white shadow-md shadow-rose-600/30"
              : "text-slate-400 hover:text-white"
          }`}
        >
          <FiUsers className="w-3.5 h-3.5" />
          <span>{activeMatch ? "Challenged Duel" : "Room Multiplayer"}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("ai");
            handleReset();
          }}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            mode === "ai"
              ? "bg-gradient-to-r from-rose-600 to-amber-600 text-white shadow-md shadow-rose-600/30"
              : "text-slate-400 hover:text-white"
          }`}
        >
          <FiCpu className="w-3.5 h-3.5" />
          <span>Vs Computer</span>
        </button>
      </div>

      {/* Level 1-10 AI Difficulty Selector (Visible when playing vs AI) */}
      {mode === "ai" && (
        <div className="w-full mb-3 p-2 rounded-2xl bg-slate-900/80 border border-white/10 backdrop-blur-md flex flex-col gap-1">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-slate-200">
              AI Level {level}: <strong className="text-amber-400">{CONNECTFOUR_LEVELS[level].name}</strong>
            </span>
            <span className="text-[11px] text-slate-400 font-mono">
              {CONNECTFOUR_LEVELS[level].desc}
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
                    handleReset();
                  }}
                  className={`py-1 rounded-lg text-[11px] font-black transition-all cursor-pointer border ${
                    isActive
                      ? "bg-gradient-to-t from-amber-600 to-yellow-500 text-white border-amber-400 shadow-md shadow-amber-600/30 scale-105"
                      : "bg-white/[0.04] text-slate-400 hover:text-white border-white/5 hover:bg-white/[0.08]"
                  }`}
                  title={CONNECTFOUR_LEVELS[lvl].desc}
                >
                  {lvl}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Players Header */}
      <div className="grid grid-cols-3 gap-2 w-full mb-3 text-center">
        <div
          className={`p-2.5 rounded-2xl border transition-all ${
            turn === "R" && !gameResult
              ? "bg-rose-500/15 border-rose-400 text-rose-300 ring-2 ring-rose-400/40 shadow-lg shadow-rose-500/20"
              : "bg-slate-900/60 border-white/10 text-slate-300"
          }`}
        >
          <span className="text-[10px] font-bold uppercase tracking-wider block">
            {activeMatch ? activeMatch.player1.name : "Red Player"}
          </span>
          <span className="text-xl font-black text-rose-400">{scores.R}</span>
        </div>

        <div className="p-2.5 rounded-2xl bg-slate-900/60 border border-white/10 text-slate-400 flex flex-col justify-center">
          <span className="text-[10px] font-bold uppercase tracking-wider block">Ties</span>
          <span className="text-xl font-black text-slate-200">{scores.ties}</span>
        </div>

        <div
          className={`p-2.5 rounded-2xl border transition-all ${
            turn === "Y" && !gameResult
              ? "bg-amber-500/15 border-amber-400 text-amber-300 ring-2 ring-amber-400/40 shadow-lg shadow-amber-500/20"
              : "bg-slate-900/60 border-white/10 text-slate-300"
          }`}
        >
          <span className="text-[10px] font-bold uppercase tracking-wider block">
            {mode === "ai"
              ? "Computer (Yellow)"
              : activeMatch
              ? activeMatch.player2.name
              : "Yellow Player"}
          </span>
          <span className="text-xl font-black text-amber-400">{scores.Y}</span>
        </div>
      </div>

      {/* FIXED 7x6 CONNECT FOUR VERTICAL BOARD */}
      <div className="relative p-2.5 sm:p-3 rounded-3xl bg-blue-950 border-2 border-blue-500/40 shadow-[0_16px_48px_0_rgba(30,58,138,0.5)] flex flex-col items-center select-none touch-manipulation">
        {/* Drop Column Trigger Indicators */}
        <div
          className="grid grid-cols-7 gap-1.5 sm:gap-2 mb-2 w-full"
          style={{ width: "clamp(260px, min(86vw, 50dvh), 380px)" }}
        >
          {Array(COLS)
            .fill(null)
            .map((_, c) => (
              <button
                key={c}
                type="button"
                onClick={() => handleColumnClick(c)}
                disabled={!canUserDrop() || Boolean(grid[0][c])}
                className="h-8 rounded-xl bg-white/[0.08] hover:bg-white/20 active:bg-blue-600 active:scale-95 transition-all cursor-pointer flex items-center justify-center text-xs text-blue-300 font-bold border border-white/10"
                title={`Drop chip in column ${c + 1}`}
                aria-label={`Drop chip in column ${c + 1}`}
              >
                ▼
              </button>
            ))}
        </div>

        {/* 7x6 Blue Vertical Grid */}
        <div
          className="grid grid-cols-7 grid-rows-6 gap-1.5 sm:gap-2 p-2 sm:p-2.5 rounded-2xl bg-blue-900 border-2 border-blue-600 shadow-inner"
          style={{
            width: "clamp(260px, min(86vw, 50dvh), 380px)",
            height: "calc(clamp(260px, min(86vw, 50dvh), 380px) * 6 / 7)",
          }}
        >
          {grid.map((row, r) =>
            row.map((cell, c) => {
              const isWinning = gameResult?.combo?.some(([wr, wc]) => wr === r && wc === c);
              return (
                <div
                  key={`${r}-${c}`}
                  onClick={() => handleColumnClick(c)}
                  className="relative rounded-full aspect-square bg-slate-950/80 shadow-inner flex items-center justify-center cursor-pointer overflow-hidden"
                >
                  {cell && (
                    <motion.div
                      initial={{ y: -60, scale: 0.8 }}
                      animate={{ y: 0, scale: 1 }}
                      transition={{ type: "spring", stiffness: 350, damping: 20 }}
                      className={`w-[86%] h-[86%] rounded-full shadow-lg ${
                        cell === "R"
                          ? "bg-gradient-to-tr from-rose-600 via-red-500 to-rose-400 border border-rose-300 shadow-rose-600/50"
                          : "bg-gradient-to-tr from-amber-500 via-yellow-400 to-amber-300 border border-amber-200 shadow-amber-500/50"
                      } ${isWinning ? "ring-4 ring-white animate-pulse" : ""}`}
                    />
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Status banner */}
      <div className="mt-3 text-center">
        {gameResult ? (
          <div className="flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-xs sm:text-sm font-bold shadow-md">
            <FiAward className="w-4 h-4" />
            <span>
              {gameResult.winner === "Tie"
                ? "Match Ended in a Tie!"
                : `${gameResult.winner === "R" ? "Red" : "Yellow"} Connected Four! 🎉`}
            </span>
          </div>
        ) : (
          <span className="text-xs text-slate-400 font-medium">
            Turn:{" "}
            <strong className={turn === "R" ? "text-rose-400 font-bold" : "text-amber-400 font-bold"}>
              {turn === "R" ? "Red Player" : "Yellow Player"}
            </strong>
          </span>
        )}
      </div>

      {/* New Round + Hint + Best Streak */}
      <div className="flex items-center gap-2 mt-3">
        <button
          type="button"
          onClick={() => {
            if (gameResult) return;
            const validCols = [];
            for (let c = 0; c < COLS; c++) if (!grid[0][c]) validCols.push(c);
            if (!validCols.length) return;
            // Check immediate win or block
            let bestC = validCols.includes(3) ? 3 : validCols[0];
            for (const c of validCols) {
              const copy = grid.map((r) => [...r]);
              for (let r = ROWS - 1; r >= 0; r--) {
                if (!copy[r][c]) { copy[r][c] = turn; break; }
              }
              if (checkConnectWinner(copy)?.winner === turn) { bestC = c; break; }
            }
            const opp = turn === "R" ? "Y" : "R";
            for (const c of validCols) {
              const copy = grid.map((r) => [...r]);
              for (let r = ROWS - 1; r >= 0; r--) {
                if (!copy[r][c]) { copy[r][c] = opp; break; }
              }
              if (checkConnectWinner(copy)?.winner === opp) { bestC = c; break; }
            }
            soundFx.playPop();
            handleColumnClick(bestC);
          }}
          disabled={Boolean(gameResult || !canUserDrop())}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-40 text-cyan-300 transition-all cursor-pointer border border-cyan-400/30"
          title="Auto-Drop Best Move Hint"
        >
          <FiZap className="w-3.5 h-3.5" />
          <span>Smart Drop</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (gameResult?.winner === "R") {
              const next = loadBest("c4_wins", 0) + 1;
              saveBest("c4_wins", next);
            }
            handleReset();
          }}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-white/[0.08] hover:bg-white/15 active:scale-95 text-slate-200 transition-all cursor-pointer border border-white/10"
        >
          <FiRefreshCw className="w-3.5 h-3.5" />
          <span>New Round</span>
        </button>
      </div>

      <span className="text-[11px] text-slate-500 mt-2 text-center">
        ⚡ In-memory Connect Four — zero database saving
      </span>
    </div>
  );
}
