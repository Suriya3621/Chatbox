import { useState, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FiRefreshCw, FiCpu, FiUsers, FiAward, FiZap } from "react-icons/fi";
import { soundFx } from "../../utils/soundEffects";
import { loadBest, saveBest } from "../../utils/arcadeStorage";

const WINNING_COMBOS = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

function checkWinner(board) {
  for (const [a, b, c] of WINNING_COMBOS) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], combo: [a, b, c] };
    }
  }
  if (board.every((cell) => cell !== null)) {
    return { winner: "Tie", combo: [] };
  }
  return null;
}

// Minimax algorithm for unbeatable optimal play
function minimax(newBoard, player) {
  const availSpots = newBoard
    .map((val, idx) => (val === null ? idx : null))
    .filter((val) => val !== null);
  const result = checkWinner(newBoard);
  if (result?.winner === "X") return { score: -10 };
  if (result?.winner === "O") return { score: 10 };
  if (availSpots.length === 0 || result?.winner === "Tie") return { score: 0 };

  const moves = [];
  for (let i = 0; i < availSpots.length; i++) {
    const move = {};
    move.index = availSpots[i];
    newBoard[availSpots[i]] = player;

    if (player === "O") {
      const g = minimax(newBoard, "X");
      move.score = g.score;
    } else {
      const g = minimax(newBoard, "O");
      move.score = g.score;
    }

    newBoard[availSpots[i]] = null;
    moves.push(move);
  }

  let bestMove;
  if (player === "O") {
    let bestScore = -Infinity;
    for (let i = 0; i < moves.length; i++) {
      if (moves[i].score > bestScore) {
        bestScore = moves[i].score;
        bestMove = i;
      }
    }
  } else {
    let bestScore = Infinity;
    for (let i = 0; i < moves.length; i++) {
      if (moves[i].score < bestScore) {
        bestScore = moves[i].score;
        bestMove = i;
      }
    }
  }
  return moves[bestMove];
}

export const TICTACTOE_LEVELS = {
  1: { level: 1, name: "Toddler", randomRate: 0.9, desc: "90% Random blunders" },
  2: { level: 2, name: "Beginner", randomRate: 0.75, desc: "75% Random" },
  3: { level: 3, name: "Casual", randomRate: 0.6, desc: "60% Random" },
  4: { level: 4, name: "Trainee", randomRate: 0.45, desc: "45% Random" },
  5: { level: 5, name: "Standard", randomRate: 0.3, desc: "30% Random" },
  6: { level: 6, name: "Tactical", randomRate: 0.2, desc: "20% Random" },
  7: { level: 7, name: "Expert", randomRate: 0.12, desc: "12% Random" },
  8: { level: 8, name: "Master", randomRate: 0.06, desc: "6% Random" },
  9: { level: 9, name: "Champion", randomRate: 0.02, desc: "2% Random" },
  10: { level: 10, name: "Unbeatable", randomRate: 0.0, desc: "Perfect Minimax (Impossible to defeat)" },
};

export default function TicTacToe({ socket, roomCode, userName, userId, activeMatch }) {
  const [board, setBoard] = useState(Array(9).fill(null));
  const [turn, setTurn] = useState("X");
  const [level, setLevel] = useState(5); // Default Level 5
  const [mode, setMode] = useState(activeMatch ? "match" : "room"); // "match" | "room" | "ai"
  const [scores, setScores] = useState({ X: 0, O: 0, ties: 0 });
  const [gameResult, setGameResult] = useState(null);
  const [hintCell, setHintCell] = useState(null);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(() => loadBest("ttt_streak", 0));

  // Derive role in challenged match
  const myMatchRole = useMemo(() => {
    if (!activeMatch) return null;
    if (activeMatch.player1?.id === userId) return activeMatch.player1.role;
    if (activeMatch.player2?.id === userId) return activeMatch.player2.role;
    return "spectator";
  }, [activeMatch, userId]);

  useEffect(() => {
    if (activeMatch) {
      setMode("match");
      setBoard(Array(9).fill(null));
      setTurn("X");
      setGameResult(null);
    }
  }, [activeMatch]);

  // Sync state over socket in room/match mode (100% In-Memory)
  useEffect(() => {
    if (!socket || mode === "ai") return;

    socket.emit("get_game_state", { roomCode, gameType: "tictactoe" }, (res) => {
      if (res?.status === "ok" && res?.state) {
        setBoard(res.state.board || Array(9).fill(null));
        setTurn(res.state.turn || "X");
        setScores(res.state.scores || { X: 0, O: 0, ties: 0 });
        setGameResult(res.state.gameResult || null);
      }
    });

    const handleUpdate = (data) => {
      if (data.gameType !== "tictactoe") return;
      if (data.state) {
        setBoard(data.state.board);
        setTurn(data.state.turn);
        if (data.state.scores) setScores(data.state.scores);
        setGameResult(data.state.gameResult);

        if (data.state.gameResult?.winner && data.state.gameResult.winner !== "Tie") {
          soundFx.playWin();
        } else {
          soundFx.playMove();
        }
      }
    };

    const handleReset = (data) => {
      if (data.gameType === "tictactoe") {
        setBoard(Array(9).fill(null));
        setTurn("X");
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

  // AI Move (Solo mode) with Level 1-10 intelligence
  useEffect(() => {
    if (mode !== "ai" || turn !== "O" || gameResult) return;

    const timer = setTimeout(() => {
      const empty = board
        .map((val, idx) => (val === null ? idx : null))
        .filter((val) => val !== null);

      if (empty.length === 0) return;

      const cfg = TICTACTOE_LEVELS[level] || TICTACTOE_LEVELS[5];
      const isRandom = Math.random() < cfg.randomRate;

      if (isRandom) {
        const choice = empty[Math.floor(Math.random() * empty.length)];
        applyMove(choice, "O");
        return;
      }

      // Execute minimax optimal decision
      const best = minimax(board, "O");
      if (best && best.index !== undefined) {
        applyMove(best.index, "O");
      } else {
        const choice = empty[Math.floor(Math.random() * empty.length)];
        applyMove(choice, "O");
      }
    }, 380);

    return () => clearTimeout(timer);
  }, [board, turn, mode, gameResult, level]);

  const applyMove = useCallback(
    (index, symbol) => {
      if (board[index] || gameResult) return;

      const newBoard = [...board];
      newBoard[index] = symbol;

      const result = checkWinner(newBoard);
      const nextTurn = symbol === "X" ? "O" : "X";

      let newScores = { ...scores };
      if (result) {
        if (result.winner === "X") newScores.X += 1;
        else if (result.winner === "O") newScores.O += 1;
        else if (result.winner === "Tie") newScores.ties += 1;
        soundFx.playWin();
      } else {
        soundFx.playMove();
      }

      const newState = {
        board: newBoard,
        turn: nextTurn,
        scores: newScores,
        gameResult: result,
      };

      setBoard(newBoard);
      setTurn(nextTurn);
      setScores(newScores);
      setGameResult(result);

      if (mode !== "ai" && socket) {
        socket.emit("game_action", {
          roomCode,
          gameType: "tictactoe",
          action: "move",
          state: newState,
          userId,
          userName,
        });
      }
    },
    [board, gameResult, scores, mode, socket, roomCode, userId, userName]
  );

  // Turn Permission Check
  const canUserClick = useCallback(() => {
    if (gameResult) return false;
    if (mode === "ai" && turn === "O") return false;
    if (mode === "match" && activeMatch) {
      if (myMatchRole === "spectator") return false;
      if (myMatchRole !== turn) return false;
    }
    return true;
  }, [gameResult, mode, turn, activeMatch, myMatchRole]);

  const handleCellClick = (index) => {
    if (!canUserClick() || board[index]) return;
    applyMove(index, turn);
  };

  const handleReset = () => {
    setBoard(Array(9).fill(null));
    setTurn("X");
    setGameResult(null);

    if (mode !== "ai" && socket) {
      socket.emit("reset_game", {
        roomCode,
        gameType: "tictactoe",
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
              ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-600/30"
              : "text-slate-400 hover:text-white"
          }`}
        >
          <FiUsers className="w-3.5 h-3.5" />
          <span>{activeMatch ? "Challenged Match" : "Room Multiplayer"}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("ai");
            handleReset();
          }}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            mode === "ai"
              ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-600/30"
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
              AI Level {level}: <strong className="text-violet-400">{TICTACTOE_LEVELS[level].name}</strong>
            </span>
            <span className="text-[11px] text-slate-400 font-mono">
              {TICTACTOE_LEVELS[level].desc}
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
                      ? "bg-gradient-to-t from-violet-600 to-indigo-500 text-white border-violet-400 shadow-md shadow-violet-600/30 scale-105"
                      : "bg-white/[0.04] text-slate-400 hover:text-white border-white/5 hover:bg-white/[0.08]"
                  }`}
                  title={TICTACTOE_LEVELS[lvl].desc}
                >
                  {lvl}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Players & Turn Status Cards */}
      <div className="grid grid-cols-3 gap-2 w-full mb-3 text-center">
        <div
          className={`p-2.5 rounded-2xl border transition-all ${
            turn === "X" && !gameResult
              ? "bg-cyan-500/15 border-cyan-400 text-cyan-300 ring-2 ring-cyan-400/40 shadow-lg shadow-cyan-500/20"
              : "bg-slate-900/60 border-white/10 text-slate-300"
          }`}
        >
          <span className="text-[10px] font-bold uppercase tracking-wider block">
            {activeMatch ? activeMatch.player1.name : "Player X"}
          </span>
          <span className="text-xl font-black text-cyan-400">{scores.X}</span>
        </div>

        <div className="p-2.5 rounded-2xl bg-slate-900/60 border border-white/10 text-slate-400 flex flex-col justify-center">
          <span className="text-[10px] font-bold uppercase tracking-wider block">Ties</span>
          <span className="text-xl font-black text-slate-200">{scores.ties}</span>
        </div>

        <div
          className={`p-2.5 rounded-2xl border transition-all ${
            turn === "O" && !gameResult
              ? "bg-fuchsia-500/15 border-fuchsia-400 text-fuchsia-300 ring-2 ring-fuchsia-400/40 shadow-lg shadow-fuchsia-500/20"
              : "bg-slate-900/60 border-white/10 text-slate-300"
          }`}
        >
          <span className="text-[10px] font-bold uppercase tracking-wider block">
            {mode === "ai"
              ? "Computer (O)"
              : activeMatch
              ? activeMatch.player2.name
              : "Player O"}
          </span>
          <span className="text-xl font-black text-fuchsia-400">{scores.O}</span>
        </div>
      </div>

      {/* FIXED 3x3 NEON GLASS GRID */}
      <div className="relative p-3 rounded-3xl bg-slate-900/90 border-2 border-white/15 shadow-[0_16px_48px_0_rgba(0,0,0,0.6)] flex items-center justify-center select-none touch-manipulation">
        <div
          className="grid grid-cols-3 grid-rows-3 gap-2.5 sm:gap-3"
          style={{
            width: "clamp(250px, min(80vw, 45dvh), 360px)",
            height: "clamp(250px, min(80vw, 45dvh), 360px)",
          }}
        >
          {board.map((cell, idx) => {
            const isWinningCell = gameResult?.combo?.includes(idx);
            return (
              <motion.button
                key={idx}
                type="button"
                whileHover={{ scale: cell || gameResult ? 1 : 1.05 }}
                whileTap={{ scale: cell || gameResult ? 1 : 0.94 }}
                onClick={() => handleCellClick(idx)}
                disabled={Boolean(cell || gameResult || !canUserClick())}
                className={`relative flex items-center justify-center rounded-2xl font-black text-4xl sm:text-5xl transition-all cursor-pointer aspect-square ${
                  isWinningCell
                    ? "bg-amber-500/30 border-2 border-amber-400 text-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.5)] animate-pulse"
                    : cell === "X"
                    ? "bg-cyan-500/15 border border-cyan-400/40 text-cyan-400 shadow-[0_0_16px_rgba(6,182,212,0.3)]"
                    : cell === "O"
                    ? "bg-fuchsia-500/15 border border-fuchsia-400/40 text-fuchsia-400 shadow-[0_0_16px_rgba(236,72,153,0.3)]"
                    : "bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 active:border-violet-400"
                } ${hintCell === idx ? "ring-4 ring-cyan-400 animate-pulse" : ""}`}
              >
                <AnimatePresence>
                  {cell && (
                    <motion.span
                      initial={{ scale: 0, rotate: -45 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: "spring", stiffness: 400, damping: 22 }}
                    >
                      {cell}
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Result / Status Bar */}
      <div className="mt-3 text-center">
        {gameResult ? (
          <div className="flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-xs sm:text-sm font-bold shadow-md shadow-amber-500/20">
            <FiAward className="w-4 h-4" />
            {gameResult.winner === "Tie" ? (
              <span>Match Ended in a Tie!</span>
            ) : (
              <span>
                Player {gameResult.winner} Won the Duel! 🎉
              </span>
            )}
          </div>
        ) : (
          <span className="text-xs text-slate-400 font-medium">
            Turn:{" "}
            <strong className={turn === "X" ? "text-cyan-400 font-bold" : "text-fuchsia-400 font-bold"}>
              {turn}
            </strong>
            {mode === "match" && (
              <span className="ml-2 text-violet-300">
                {turn === myMatchRole ? "(Your Turn!)" : "(Opponent's Turn)"}
              </span>
            )}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2 mt-3">
        <button
          type="button"
          onClick={() => {
            if (gameResult) return;
            const res = minimax([...board], turn);
            if (res && res.index !== undefined) {
              setHintCell(res.index);
              soundFx.playPop();
            }
          }}
          disabled={Boolean(gameResult)}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-40 text-cyan-300 transition-all cursor-pointer border border-cyan-400/30"
          title="Best Move Hint"
        >
          <FiZap className="w-3.5 h-3.5" />
          <span>Hint</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setHintCell(null);
            if (gameResult?.winner === "X") {
              const next = streak + 1;
              setStreak(next);
              if (next > bestStreak) {
                setBestStreak(next);
                saveBest("ttt_streak", next);
              }
            } else if (gameResult?.winner === "O") {
              setStreak(0);
            }
            handleReset();
          }}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-white/[0.08] hover:bg-white/15 active:scale-95 text-slate-200 transition-all cursor-pointer border border-white/10"
        >
          <FiRefreshCw className="w-3.5 h-3.5" />
          <span>New Round</span>
        </button>

        {bestStreak > 0 && (
          <span className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-300 text-xs font-bold">
            🔥 {bestStreak} Best Streak
          </span>
        )}
      </div>
    </div>
  );
}
