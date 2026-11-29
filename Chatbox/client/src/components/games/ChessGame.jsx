import { useState, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Chess } from "chess.js";
import confetti from "canvas-confetti";
import {
  FiRefreshCw,
  FiRepeat,
  FiCpu,
  FiUsers,
  FiFlag,
  FiAward,
  FiRotateCcw,
  FiZap,
  FiClock,
  FiList,
} from "react-icons/fi";
import { soundFx } from "../../utils/soundEffects";
import { loadBest, saveBest } from "../../utils/arcadeStorage";

// High-Definition Vector Chess Pieces
function ChessPieceIcon({ type, color, className = "w-full h-full" }) {
  const isWhite = color === "w";
  const fill = isWhite ? "#ffffff" : "#1e293b";
  const stroke = isWhite ? "#334155" : "#cbd5e1";

  switch (type) {
    case "k":
      return (
        <svg viewBox="0 0 45 45" className={className} filter="drop-shadow(0 2px 3px rgba(0,0,0,0.5))">
          <g fill={fill} stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22.5 11.63V6M20 8h5" />
            <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" />
            <path d="M11.5 37c5.5 3.5 16.5 3.5 22 0l-.5-6c-4.5 1.5-16.5 1.5-21 0l-.5 6" />
            <path d="M12 30.5c3.5 1 17.5 1 21 0" />
            <circle cx="22.5" cy="20" r="2.5" />
          </g>
        </svg>
      );
    case "q":
      return (
        <svg viewBox="0 0 45 45" className={className} filter="drop-shadow(0 2px 3px rgba(0,0,0,0.5))">
          <g fill={fill} stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="6" cy="12" r="2" />
            <circle cx="14" cy="9" r="2" />
            <circle cx="22.5" cy="8" r="2" />
            <circle cx="31" cy="9" r="2" />
            <circle cx="39" cy="12" r="2" />
            <path d="M9 26c8.5-1.5 18.5-1.5 27 0l2-12-7 11-8-14-8 14-7-11 2 12" />
            <path d="M11.5 30c3.5-1 18.5-1 22 0m-21 3.5c4-1 14-1 18 0m-19 3.5c5.5 2 13.5 2 19 0l.5-3.5c-4 1-16 1-20 0l.5 3.5" />
          </g>
        </svg>
      );
    case "r":
      return (
        <svg viewBox="0 0 45 45" className={className} filter="drop-shadow(0 2px 3px rgba(0,0,0,0.5))">
          <g fill={fill} stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 39h27v-3H9v3zm3-3v-4.5h21V36H12zm2-4.5V20h17v11.5H14zM11 14V9h4v2h5V9h5v2h5V9h4v5l-3 4H14l-3-4z" />
          </g>
        </svg>
      );
    case "b":
      return (
        <svg viewBox="0 0 45 45" className={className} filter="drop-shadow(0 2px 3px rgba(0,0,0,0.5))">
          <g fill={fill} stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.46 3-2 3-2zM15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2zM25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z" />
            <path d="M17.5 26h10M22.5 21v10" />
          </g>
        </svg>
      );
    case "n":
      return (
        <svg viewBox="0 0 45 45" className={className} filter="drop-shadow(0 2px 3px rgba(0,0,0,0.5))">
          <g fill={fill} stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 10c-3 0-5 2-6 5s-1 6-2 7c-2 2-4 3-4 6 0 3 2 5 5 5 1 0 2-.5 3-1 2 2 5 3 8 3 4 0 7-3 8-7 1-5 0-10-3-14-3-4-6-4-9-4z" />
            <circle cx="15.5" cy="18.5" r="1.5" />
            <path d="M9.5 25.5c2 0 4-1 5-2m20.5 13.5c-3-2-9-2-12 0l-1-2c3-2 9-2 12 0l1 2z" />
          </g>
        </svg>
      );
    case "p":
    default:
      return (
        <svg viewBox="0 0 45 45" className={className} filter="drop-shadow(0 2px 3px rgba(0,0,0,0.5))">
          <g fill={fill} stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-2.78-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" />
          </g>
        </svg>
      );
  }
}

function rcToSquare(r, c) {
  return `${String.fromCharCode(97 + c)}${8 - r}`;
}

const PIECE_VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };

// Piece-Square Tables (White perspective; mirrored vertically for Black)
const PST = {
  p: [
    [0,0,0,0,0,0,0,0],
    [50,50,50,50,50,50,50,50],
    [10,10,20,30,30,20,10,10],
    [5,5,10,25,25,10,5,5],
    [0,0,0,22,22,0,0,0],
    [5,-5,-10,0,0,-10,-5,5],
    [5,10,10,-20,-20,10,10,5],
    [0,0,0,0,0,0,0,0],
  ],
  n: [
    [-50,-40,-30,-30,-30,-30,-40,-50],
    [-40,-20,0,0,0,0,-20,-40],
    [-30,0,10,15,15,10,0,-30],
    [-30,5,15,20,20,15,5,-30],
    [-30,0,15,20,20,15,0,-30],
    [-30,5,10,15,15,10,5,-30],
    [-40,-20,0,5,5,0,-20,-40],
    [-50,-40,-30,-30,-30,-30,-40,-50],
  ],
  b: [
    [-20,-10,-10,-10,-10,-10,-10,-20],
    [-10,0,0,0,0,0,0,-10],
    [-10,0,5,10,10,5,0,-10],
    [-10,5,5,10,10,5,5,-10],
    [-10,0,10,10,10,10,0,-10],
    [-10,10,10,10,10,10,10,-10],
    [-10,5,0,0,0,0,5,-10],
    [-20,-10,-10,-10,-10,-10,-10,-20],
  ],
  r: [
    [0,0,0,0,0,0,0,0],
    [5,10,10,10,10,10,10,5],
    [-5,0,0,0,0,0,0,-5],
    [-5,0,0,0,0,0,0,-5],
    [-5,0,0,0,0,0,0,-5],
    [-5,0,0,0,0,0,0,-5],
    [-5,0,0,0,0,0,0,-5],
    [0,0,0,5,5,0,0,0],
  ],
  q: [
    [-20,-10,-10,-5,-5,-10,-10,-20],
    [-10,0,0,0,0,0,0,-10],
    [-10,0,5,5,5,5,0,-10],
    [-5,0,5,5,5,5,0,-5],
    [0,0,5,5,5,5,0,-5],
    [-10,5,5,5,5,5,0,-10],
    [-10,0,5,0,0,0,0,-10],
    [-20,-10,-10,-5,-5,-10,-10,-20],
  ],
  k: [
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-20,-30,-30,-40,-40,-30,-30,-20],
    [-10,-20,-20,-20,-20,-20,-20,-10],
    [20,20,0,0,0,0,20,20],
    [20,30,10,0,0,10,30,20],
  ],
};

// Static evaluation from White's perspective (+ = White ahead, - = Black ahead)
function evaluateBoard(chess) {
  if (chess.isCheckmate()) {
    return chess.turn() === "w" ? -99999 : 99999;
  }
  if (chess.isDraw() || chess.isStalemate()) return 0;

  const board = chess.board();
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const base = PIECE_VALUES[p.type] || 0;
      const pstRow = p.color === "w" ? r : 7 - r;
      const pos = PST[p.type]?.[pstRow]?.[c] || 0;
      const val = base + pos;
      score += p.color === "w" ? val : -val;
    }
  }
  return score;
}

function orderMoves(moves) {
  return moves.sort((a, b) => {
    const scoreA = (a.captured ? PIECE_VALUES[a.captured] * 10 : 0) + (a.promotion ? 900 : 0);
    const scoreB = (b.captured ? PIECE_VALUES[b.captured] * 10 : 0) + (b.promotion ? 900 : 0);
    return scoreB - scoreA;
  });
}

function alphaBeta(chess, depth, alpha, beta, maximizingWhite) {
  if (depth === 0 || chess.isGameOver()) {
    return evaluateBoard(chess);
  }
  const moves = orderMoves(chess.moves({ verbose: true }));
  if (maximizingWhite) {
    let maxEval = -Infinity;
    for (const m of moves) {
      chess.move(m);
      const ev = alphaBeta(chess, depth - 1, alpha, beta, false);
      chess.undo();
      if (ev > maxEval) maxEval = ev;
      if (ev > alpha) alpha = ev;
      if (beta <= alpha) break;
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const m of moves) {
      chess.move(m);
      const ev = alphaBeta(chess, depth - 1, alpha, beta, true);
      chess.undo();
      if (ev < minEval) minEval = ev;
      if (ev < beta) beta = ev;
      if (beta <= alpha) break;
    }
    return minEval;
  }
}

function findBestMove(chess, depth, maximizingWhite) {
  const moves = orderMoves(chess.moves({ verbose: true }));
  if (moves.length === 0) return null;
  let best = moves[0];
  let bestScore = maximizingWhite ? -Infinity : Infinity;
  for (const m of moves) {
    chess.move(m);
    const score = alphaBeta(chess, Math.max(0, depth - 1), -Infinity, Infinity, !maximizingWhite) + (Math.random() * 4 - 2);
    chess.undo();
    if (maximizingWhite ? score > bestScore : score < bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

export const CHESS_LEVELS = {
  1: { level: 1, name: "Novice", blunderRate: 0.85, depth: 1, desc: "85% Random blunders" },
  2: { level: 2, name: "Beginner", blunderRate: 0.65, depth: 1, desc: "65% Random" },
  3: { level: 3, name: "Casual", blunderRate: 0.45, depth: 1, desc: "45% Random" },
  4: { level: 4, name: "Club Novice", blunderRate: 0.25, depth: 1, desc: "Basic captures & center" },
  5: { level: 5, name: "Intermediate", blunderRate: 0.12, depth: 2, desc: "2-ply Alpha-Beta" },
  6: { level: 6, name: "Club Player", blunderRate: 0.05, depth: 2, desc: "Positional 2-ply" },
  7: { level: 7, name: "Expert", blunderRate: 0.02, depth: 3, desc: "3-ply Tactical" },
  8: { level: 8, name: "Candidate Master", blunderRate: 0.0, depth: 3, desc: "3-ply Alpha-Beta + PST" },
  9: { level: 9, name: "Master", blunderRate: 0.0, depth: 3, desc: "Deep Master Play" },
  10: { level: 10, name: "Grandmaster", blunderRate: 0.0, depth: 4, desc: "4-ply Alpha-Beta Engine" },
};

const BOARD_THEMES = {
  emerald: { name: "Emerald", light: "#ebecd0", dark: "#2e6f40", lastLight: "#f5f682", lastDark: "#52843f", coordLight: "#556b2f", coordDark: "#a7d7a7" },
  walnut: { name: "Walnut", light: "#f0d9b5", dark: "#b58863", lastLight: "#cdd26a", lastDark: "#aaa23a", coordLight: "#8c6239", coordDark: "#f0d9b5" },
  slate: { name: "Midnight", light: "#cbd5e1", dark: "#334155", lastLight: "#93c5fd", lastDark: "#3b82f6", coordLight: "#475569", coordDark: "#94a3b8" },
  cyber: { name: "Cyber", light: "#e9d5ff", dark: "#5b21b6", lastLight: "#f0abfc", lastDark: "#9333ea", coordLight: "#6b21a8", coordDark: "#d8b4fe" },
  gold: { name: "Obsidian", light: "#fef3c7", dark: "#451a03", lastLight: "#fde047", lastDark: "#a16207", coordLight: "#78350f", coordDark: "#fde68a" },
};

const TIME_CONTROLS = [
  { id: "none", label: "Untimed", seconds: 0 },
  { id: "3m", label: "3m Blitz", seconds: 180 },
  { id: "5m", label: "5m Rapid", seconds: 300 },
  { id: "10m", label: "10m", seconds: 600 },
];

const fmtClock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export default function ChessGame({ socket, roomCode, userName, userId, activeMatch }) {
  const [game, setGame] = useState(() => new Chess());
  const [, setFen] = useState(() => game.fen());

  const [selectedSquare, setSelectedSquare] = useState(null);
  const [legalMoves, setLegalMoves] = useState([]);
  const [lastMove, setLastMove] = useState(null);
  const [hintMove, setHintMove] = useState(null);
  const [pendingPromotion, setPendingPromotion] = useState(null); // { from, to }
  const [isFlipped, setIsFlipped] = useState(false);
  const [level, setLevel] = useState(5);
  const [mode, setMode] = useState(activeMatch ? "match" : "room");
  const [moveHistory, setMoveHistory] = useState([]);
  const [capturedWhite, setCapturedWhite] = useState([]);
  const [capturedBlack, setCapturedBlack] = useState([]);
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [showMovesDrawer, setShowMovesDrawer] = useState(false);
  const [resignedWinner, setResignedWinner] = useState(null); // "White" | "Black" | null
  const [aiWins, setAiWins] = useState(() => loadBest("chess_wins", 0));

  const [boardTheme, setBoardTheme] = useState(() => {
    try {
      const saved = localStorage.getItem("chatbox_chess_theme");
      return BOARD_THEMES[saved] ? saved : "emerald";
    } catch {
      return "emerald";
    }
  });

  // Chess Clock
  const [timeControl, setTimeControl] = useState("none");
  const [whiteTime, setWhiteTime] = useState(0);
  const [blackTime, setBlackTime] = useState(0);
  const [clockWinner, setClockWinner] = useState(null);

  const selectTheme = (key) => {
    setBoardTheme(key);
    try {
      localStorage.setItem("chatbox_chess_theme", key);
    } catch {
      // ignore
    }
  };

  const myMatchRole = useMemo(() => {
    if (!activeMatch) return null;
    if (activeMatch.player1?.id === userId) return activeMatch.player1.role;
    if (activeMatch.player2?.id === userId) return activeMatch.player2.role;
    return "spectator";
  }, [activeMatch, userId]);

  useEffect(() => {
    setIsFlipped(myMatchRole === "b");
  }, [myMatchRole]);

  // Clock ticking
  useEffect(() => {
    if (timeControl === "none" || game.isGameOver() || resignedWinner || clockWinner || moveHistory.length === 0) {
      return;
    }
    const timer = setInterval(() => {
      if (game.turn() === "w") {
        setWhiteTime((t) => {
          if (t <= 1) {
            setClockWinner("Black");
            soundFx.playGameOver();
            return 0;
          }
          return t - 1;
        });
      } else {
        setBlackTime((t) => {
          if (t <= 1) {
            setClockWinner("White");
            soundFx.playSuccess();
            return 0;
          }
          return t - 1;
        });
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [timeControl, game, resignedWinner, clockWinner, moveHistory.length]);

  // Sync state over socket in room/match mode
  useEffect(() => {
    if (!socket || mode === "ai") return;

    socket.emit("get_game_state", { roomCode, gameType: "chess" }, (res) => {
      const state = res?.state?.fen ? res.state : res?.state?.payload?.fen ? res.state.payload : null;
      if (res?.status === "ok" && state?.fen) {
        try {
          const newGame = new Chess(state.fen);
          setGame(newGame);
          setFen(newGame.fen());
          setLastMove(state.lastMove || null);
          setMoveHistory(state.history || []);
          setCapturedWhite(state.capturedWhite || []);
          setCapturedBlack(state.capturedBlack || []);
          setResignedWinner(state.resignedWinner || null);
        } catch (e) {
          console.warn("Error restoring chess state:", e);
        }
      }
    });

    const handleGameUpdate = (data) => {
      if (data.gameType !== "chess") return;
      const chessState = data.state?.fen
        ? data.state
        : data.payload?.fen
        ? data.payload
        : data.move?.fen
        ? data.move
        : null;

      if (data.userId !== userId && chessState?.fen) {
        try {
          const updated = new Chess(chessState.fen);
          setGame(updated);
          setFen(updated.fen());
          setLastMove(chessState.lastMove || null);
          setMoveHistory(chessState.history || []);
          setCapturedWhite(chessState.capturedWhite || []);
          setCapturedBlack(chessState.capturedBlack || []);
          setResignedWinner(chessState.resignedWinner || null);
          setHintMove(null);

          if (updated.isCheckmate()) {
            soundFx.playSuccess();
            confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
          } else if (updated.isCheck()) {
            soundFx.playAlert();
          } else {
            soundFx.playTap();
          }
        } catch (e) {
          console.warn("Error updating chess FEN:", e);
        }
      }
    };

    const handleReset = (data) => {
      if (data.gameType === "chess") {
        const newGame = new Chess();
        setGame(newGame);
        setFen(newGame.fen());
        setSelectedSquare(null);
        setLegalMoves([]);
        setLastMove(null);
        setHintMove(null);
        setMoveHistory([]);
        setCapturedWhite([]);
        setCapturedBlack([]);
        setResignedWinner(null);
        setClockWinner(null);
      }
    };

    socket.on("game_update", handleGameUpdate);
    socket.on("game_reset", handleReset);
    return () => {
      socket.off("game_update", handleGameUpdate);
      socket.off("game_reset", handleReset);
    };
  }, [socket, roomCode, mode, userId]);

  const canUserMove = useCallback(() => {
    if (game.isGameOver() || resignedWinner || clockWinner) return false;
    if (mode === "ai") {
      return game.turn() === "w" && !isAiThinking;
    }
    if (mode === "match" && myMatchRole) {
      if (myMatchRole === "spectator") return false;
      return game.turn() === myMatchRole;
    }
    return true;
  }, [game, mode, myMatchRole, isAiThinking, resignedWinner, clockWinner]);

  const makeMove = useCallback(
    (fromSquare, toSquare, promotionPiece = "q") => {
      try {
        const newGame = new Chess(game.fen());
        const moveResult = newGame.move({
          from: fromSquare,
          to: toSquare,
          promotion: promotionPiece,
        });

        if (!moveResult) return false;

        setGame(newGame);
        setFen(newGame.fen());
        setSelectedSquare(null);
        setLegalMoves([]);
        setHintMove(null);
        setPendingPromotion(null);
        const moveRecord = { from: fromSquare, to: toSquare, san: moveResult.san };
        setLastMove(moveRecord);

        let newWhiteCaps = [...capturedWhite];
        let newBlackCaps = [...capturedBlack];
        if (moveResult.captured) {
          if (moveResult.color === "w") {
            newBlackCaps.push(moveResult.captured);
          } else {
            newWhiteCaps.push(moveResult.captured);
          }
          setCapturedWhite(newWhiteCaps);
          setCapturedBlack(newBlackCaps);
          soundFx.playPop();
        } else {
          soundFx.playTap();
        }

        const newHistory = [...moveHistory, moveResult.san];
        setMoveHistory(newHistory);

        if (newGame.isCheckmate()) {
          soundFx.playSuccess();
          confetti({ particleCount: 100, spread: 80, origin: { y: 0.6 } });
          if (mode === "ai" && moveResult.color === "w") {
            const nextWins = aiWins + 1;
            setAiWins(nextWins);
            saveBest("chess_wins", nextWins);
          }
        } else if (newGame.isCheck()) {
          soundFx.playAlert();
        }

        if (socket && mode !== "ai" && roomCode) {
          const chessState = {
            fen: newGame.fen(),
            lastMove: moveRecord,
            history: newHistory,
            capturedWhite: newWhiteCaps,
            capturedBlack: newBlackCaps,
            resignedWinner: null,
          };
          socket.emit("game_action", {
            roomCode,
            gameType: "chess",
            action: "move",
            state: chessState,
            payload: chessState,
            move: chessState,
            userId,
            userName,
          });
        }

        return true;
      } catch (err) {
        console.warn("Invalid move attempt:", err);
        return false;
      }
    },
    [game, capturedWhite, capturedBlack, moveHistory, socket, mode, roomCode, userId, userName, aiWins]
  );

  // AI Opponent Move Generator (Alpha-Beta + PST)
  useEffect(() => {
    if (mode !== "ai" || game.turn() !== "b" || game.isGameOver() || resignedWinner || clockWinner) return;

    setIsAiThinking(true);
    const aiTimer = setTimeout(() => {
      try {
        const moves = game.moves({ verbose: true });
        if (moves.length === 0) {
          setIsAiThinking(false);
          return;
        }

        const cfg = CHESS_LEVELS[level] || CHESS_LEVELS[5];
        if (Math.random() < cfg.blunderRate) {
          const choice = moves[Math.floor(Math.random() * moves.length)];
          makeMove(choice.from, choice.to, choice.promotion || "q");
          return;
        }

        const clone = new Chess(game.fen());
        const best = findBestMove(clone, cfg.depth, false);
        if (best) {
          makeMove(best.from, best.to, best.promotion || "q");
        }
      } catch (e) {
        console.warn("AI move execution error:", e);
      } finally {
        setIsAiThinking(false);
      }
    }, 320);

    return () => clearTimeout(aiTimer);
  }, [mode, game, level, makeMove, resignedWinner, clockWinner]);

  const handleSquareClick = (r, c) => {
    if (!canUserMove()) return;

    const sq = rcToSquare(r, c);
    const piece = game.get(sq);

    if (selectedSquare && legalMoves.includes(sq)) {
      const movingPiece = game.get(selectedSquare);
      const isPromotion =
        movingPiece?.type === "p" &&
        ((movingPiece.color === "w" && sq[1] === "8") || (movingPiece.color === "b" && sq[1] === "1"));

      if (isPromotion) {
        setPendingPromotion({ from: selectedSquare, to: sq, color: movingPiece.color });
        return;
      }
      makeMove(selectedSquare, sq);
      return;
    }

    if (piece && piece.color === game.turn()) {
      setSelectedSquare(sq);
      const moves = game.moves({ square: sq, verbose: true });
      setLegalMoves(moves.map((m) => m.to));
      soundFx.playTap();
    } else {
      setSelectedSquare(null);
      setLegalMoves([]);
    }
  };

  const handleResetGame = (tcId = timeControl) => {
    const newGame = new Chess();
    setGame(newGame);
    setFen(newGame.fen());
    setSelectedSquare(null);
    setLegalMoves([]);
    setLastMove(null);
    setHintMove(null);
    setPendingPromotion(null);
    setMoveHistory([]);
    setCapturedWhite([]);
    setCapturedBlack([]);
    setResignedWinner(null);
    setClockWinner(null);

    const tc = TIME_CONTROLS.find((t) => t.id === tcId) || TIME_CONTROLS[0];
    setWhiteTime(tc.seconds);
    setBlackTime(tc.seconds);

    if (socket && mode !== "ai" && roomCode) {
      const resetState = {
        fen: newGame.fen(),
        lastMove: null,
        history: [],
        capturedWhite: [],
        capturedBlack: [],
        resignedWinner: null,
      };
      socket.emit("reset_game", { roomCode, gameType: "chess", userName });
      socket.emit("game_action", {
        roomCode,
        gameType: "chess",
        action: "reset",
        state: resetState,
        payload: resetState,
        move: resetState,
        userId,
        userName,
      });
    }
    soundFx.playPop();
  };

  const handleUndoAi = () => {
    if (mode !== "ai" || isAiThinking || moveHistory.length < 2) return;
    const clone = new Chess();
    const trimmed = moveHistory.slice(0, -2);
    const wCaps = [];
    const bCaps = [];
    for (const san of trimmed) {
      const res = clone.move(san);
      if (res?.captured) {
        if (res.color === "w") bCaps.push(res.captured);
        else wCaps.push(res.captured);
      }
    }
    setGame(clone);
    setFen(clone.fen());
    setMoveHistory(trimmed);
    setCapturedWhite(wCaps);
    setCapturedBlack(bCaps);
    setSelectedSquare(null);
    setLegalMoves([]);
    setHintMove(null);
    setLastMove(null);
    soundFx.playTap();
  };

  const handleShowHint = () => {
    if (!canUserMove()) return;
    const clone = new Chess(game.fen());
    const best = findBestMove(clone, 2, game.turn() === "w");
    if (best) {
      setHintMove({ from: best.from, to: best.to });
      soundFx.playPop();
    }
  };

  const handleResign = () => {
    if (game.isGameOver() || resignedWinner || clockWinner) return;
    const winner = game.turn() === "w" ? "Black" : "White";
    setResignedWinner(winner);
    soundFx.playGameOver();
  };

  const rankIndices = useMemo(() => (isFlipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7]), [isFlipped]);
  const fileIndices = useMemo(() => (isFlipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7]), [isFlipped]);

  const isCheck = game.isCheck();
  const isCheckmate = game.isCheckmate();
  const isDraw = game.isDraw();
  const isStalemate = game.isStalemate();
  const turn = game.turn();
  const isGameOver = isCheckmate || isDraw || Boolean(resignedWinner) || Boolean(clockWinner);

  const whiteScore = capturedBlack.reduce((acc, p) => acc + (PIECE_VALUES[p] || 0) / 100, 0);
  const blackScore = capturedWhite.reduce((acc, p) => acc + (PIECE_VALUES[p] || 0) / 100, 0);

  // Advantage bar (-1000..1000 centipawns -> 5%..95%)
  const evalCp = useMemo(() => evaluateBoard(game), [game]);
  const whiteBarPct = Math.max(5, Math.min(95, 50 + (evalCp / 1000) * 45));

  const theme = BOARD_THEMES[boardTheme] || BOARD_THEMES.emerald;

  return (
    <div className="flex flex-col items-center w-full max-w-xl select-none">
      {/* Mode Switcher & Board Tools */}
      <div className="flex flex-wrap items-center justify-between gap-2 w-full mb-2 px-1">
        <div className="flex items-center gap-1 p-1 bg-slate-900/90 rounded-2xl border border-white/10 backdrop-blur">
          <button
            type="button"
            onClick={() => setMode("ai")}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              mode === "ai"
                ? "bg-violet-600 text-white shadow-md shadow-violet-600/30"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <FiCpu className="w-3.5 h-3.5" />
            <span>vs AI</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("room")}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              mode === "room"
                ? "bg-violet-600 text-white shadow-md shadow-violet-600/30"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <FiUsers className="w-3.5 h-3.5" />
            <span>Room Duel</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {mode === "ai" && (
            <button
              type="button"
              onClick={handleUndoAi}
              disabled={moveHistory.length < 2 || isAiThinking}
              className="p-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 disabled:opacity-40 text-slate-300 hover:text-white border border-white/10 text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer"
              title="Undo Move"
            >
              <FiRotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={handleShowHint}
            disabled={!canUserMove()}
            className="p-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 disabled:opacity-40 text-cyan-300 hover:text-cyan-200 border border-white/10 text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer"
            title="Show Best Move Hint"
          >
            <FiZap className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowMovesDrawer((v) => !v)}
            className={`p-2 rounded-xl border text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer ${
              showMovesDrawer
                ? "bg-violet-600/30 border-violet-400 text-white"
                : "bg-slate-900/90 hover:bg-slate-800 text-slate-300 border-white/10"
            }`}
            title="Move History"
          >
            <FiList className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setIsFlipped((f) => !f)}
            className="p-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-300 hover:text-white border border-white/10 text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer"
            title="Flip Board"
          >
            <FiRepeat className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleResign}
            disabled={isGameOver}
            className="p-2 rounded-xl bg-slate-900/90 hover:bg-red-500/20 disabled:opacity-40 text-slate-300 hover:text-red-300 border border-white/10 text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer"
            title="Resign"
          >
            <FiFlag className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleResetGame()}
            className="p-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-300 hover:text-white border border-white/10 text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer"
            title="New Game"
          >
            <FiRefreshCw className="w-3.5 h-3.5 text-cyan-400" />
          </button>
        </div>
      </div>

      {/* Board Theme & Time Control Bar */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 mb-2 px-1">
        <div className="flex items-center gap-1">
          {Object.entries(BOARD_THEMES).map(([k, t]) => (
            <button
              key={k}
              type="button"
              onClick={() => selectTheme(k)}
              className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                boardTheme === k
                  ? "bg-white/15 border-amber-400/60 text-white"
                  : "bg-slate-900/60 border-white/10 text-slate-400 hover:text-white"
              }`}
            >
              {t.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <FiClock className="w-3 h-3 text-slate-400" />
          {TIME_CONTROLS.map((tc) => (
            <button
              key={tc.id}
              type="button"
              onClick={() => {
                setTimeControl(tc.id);
                handleResetGame(tc.id);
              }}
              className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                timeControl === tc.id
                  ? "bg-cyan-500/20 border-cyan-400/50 text-cyan-200"
                  : "bg-slate-900/60 border-white/10 text-slate-400 hover:text-white"
              }`}
            >
              {tc.label}
            </button>
          ))}
        </div>
      </div>

      {/* Level 1-10 AI Difficulty Selector */}
      {mode === "ai" && (
        <div className="w-full mb-2 p-2 rounded-2xl bg-slate-900/80 border border-white/10 backdrop-blur-md flex flex-col gap-1">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-slate-200">
              AI Level {level}: <strong className="text-amber-400">{CHESS_LEVELS[level].name}</strong>
            </span>
            <span className="flex items-center gap-2 text-[11px] text-slate-400 font-mono">
              <span className="text-emerald-400 flex items-center gap-1">
                <FiAward className="w-3 h-3" /> {aiWins} Wins
              </span>
              <span>• {CHESS_LEVELS[level].desc}</span>
            </span>
          </div>
          <div className="grid grid-cols-10 gap-1 w-full pt-0.5">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => {
                  setLevel(lvl);
                  handleResetGame();
                }}
                className={`py-1 rounded-lg text-[11px] font-black transition-all cursor-pointer border ${
                  level === lvl
                    ? "bg-gradient-to-t from-amber-600 to-yellow-500 text-white border-amber-400 shadow-md shadow-amber-600/30 scale-105"
                    : "bg-white/[0.04] text-slate-400 hover:text-white border-white/5 hover:bg-white/[0.08]"
                }`}
                title={CHESS_LEVELS[lvl].desc}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Top Player Strip (Opponent) */}
      <div className="w-full flex items-center justify-between px-3 py-1.5 mb-1.5 bg-slate-900/80 rounded-2xl border border-white/10">
        <div className="flex items-center gap-2">
          <div className={`w-3.5 h-3.5 rounded-full border border-white/30 ${isFlipped ? "bg-white" : "bg-slate-900"}`} />
          <span className="text-xs font-bold text-slate-200">
            {isFlipped
              ? "White"
              : mode === "ai"
              ? `Grandmaster AI (Lv ${level})`
              : activeMatch
              ? activeMatch.player2?.name
              : "Black Player"}
          </span>
          {turn === (isFlipped ? "w" : "b") && !isGameOver && (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-violet-500/20 text-violet-300 font-bold border border-violet-500/30 animate-pulse">
              {isAiThinking ? "Thinking..." : "Turn"}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-300">
          {(isFlipped ? capturedBlack : capturedWhite).slice(-6).map((p, i) => (
            <span key={i} className="text-sm">
              {p === "p" ? "♟" : p === "n" ? "♞" : p === "b" ? "♝" : p === "r" ? "♜" : "♛"}
            </span>
          ))}
          {isFlipped
            ? blackScore > whiteScore && <span className="font-bold text-emerald-400">+{blackScore - whiteScore}</span>
            : whiteScore > blackScore && <span className="font-bold text-emerald-400">+{whiteScore - blackScore}</span>}
          {timeControl !== "none" && (
            <span className="px-2 py-0.5 rounded-lg bg-black/50 font-mono text-xs font-bold text-amber-300 border border-white/10">
              {fmtClock(isFlipped ? whiteTime : blackTime)}
            </span>
          )}
        </div>
      </div>

      {/* Live Evaluation Advantage Bar */}
      <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden mb-1.5 border border-white/10 flex">
        <div
          className="h-full bg-gradient-to-r from-white to-slate-200 transition-all duration-300"
          style={{ width: `${whiteBarPct}%` }}
          title={`White Eval: ${(evalCp / 100).toFixed(1)}`}
        />
      </div>

      {/* Chessboard + Optional Move History */}
      <div className="relative p-2 sm:p-2.5 rounded-3xl bg-slate-900/95 border-2 border-white/20 shadow-[0_16px_48px_0_rgba(0,0,0,0.6)] flex items-center justify-center select-none touch-manipulation">
        <div
          className="grid grid-cols-8 grid-rows-8 rounded-2xl overflow-hidden border-2 border-[#1e293b] shadow-inner"
          style={{
            width: "clamp(270px, min(88vw, 52dvh), 440px)",
            height: "clamp(270px, min(88vw, 52dvh), 440px)",
          }}
        >
          {rankIndices.map((r) =>
            fileIndices.map((c) => {
              const sq = rcToSquare(r, c);
              const piece = game.get(sq);
              const isDark = (r + c) % 2 === 1;
              const isSelected = selectedSquare === sq;
              const isTargetMove = legalMoves.includes(sq);
              const isLastMoveSquare = lastMove && (lastMove.from === sq || lastMove.to === sq);
              const isHintSquare = hintMove && (hintMove.from === sq || hintMove.to === sq);
              const isCheckKing = piece && piece.type === "k" && piece.color === turn && isCheck;

              const baseBg = isDark ? theme.dark : theme.light;
              const lastMoveBg = isDark ? theme.lastDark : theme.lastLight;

              return (
                <div
                  key={sq}
                  onClick={() => handleSquareClick(r, c)}
                  style={{ backgroundColor: isLastMoveSquare ? lastMoveBg : baseBg }}
                  className={`relative flex items-center justify-center cursor-pointer select-none transition-colors ${
                    isSelected ? "ring-4 ring-amber-400 z-20" : ""
                  } ${isHintSquare ? "ring-4 ring-cyan-400 animate-pulse z-20" : ""}`}
                >
                  {c === (isFlipped ? 7 : 0) && (
                    <span
                      style={{ color: isDark ? theme.coordDark : theme.coordLight }}
                      className="absolute top-0.5 left-1 text-[8px] font-mono font-bold pointer-events-none"
                    >
                      {8 - r}
                    </span>
                  )}
                  {r === (isFlipped ? 0 : 7) && (
                    <span
                      style={{ color: isDark ? theme.coordDark : theme.coordLight }}
                      className="absolute bottom-0.5 right-1 text-[8px] font-mono font-bold pointer-events-none"
                    >
                      {String.fromCharCode(97 + c)}
                    </span>
                  )}

                  {isTargetMove && (
                    <div
                      className={`absolute rounded-full pointer-events-none z-10 ${
                        piece
                          ? "inset-1 border-4 border-amber-400 bg-amber-400/20"
                          : "w-3.5 h-3.5 bg-black/35 shadow-sm"
                      }`}
                    />
                  )}

                  {isCheckKing && (
                    <div className="absolute inset-0 bg-red-500/40 animate-pulse border-2 border-red-500 rounded-sm pointer-events-none" />
                  )}

                  {piece && (
                    <motion.div
                      initial={{ scale: 0.85 }}
                      animate={{ scale: 1 }}
                      className="w-[84%] h-[84%] flex items-center justify-center pointer-events-none z-10"
                    >
                      <ChessPieceIcon type={piece.type} color={piece.color} />
                    </motion.div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Interactive Pawn Promotion Picker */}
        <AnimatePresence>
          {pendingPromotion && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/80 backdrop-blur-md rounded-3xl flex flex-col items-center justify-center p-4 z-30"
            >
              <h4 className="text-sm font-bold text-white mb-3">Choose Promotion Piece</h4>
              <div className="flex items-center gap-2.5">
                {[
                  { type: "q", label: "Queen" },
                  { type: "r", label: "Rook" },
                  { type: "b", label: "Bishop" },
                  { type: "n", label: "Knight" },
                ].map((opt) => (
                  <button
                    key={opt.type}
                    type="button"
                    onClick={() => makeMove(pendingPromotion.from, pendingPromotion.to, opt.type)}
                    className="flex flex-col items-center gap-1 p-3 rounded-2xl bg-slate-800 hover:bg-violet-600/40 border border-white/20 hover:border-violet-400 transition-all cursor-pointer"
                  >
                    <div className="w-10 h-10">
                      <ChessPieceIcon type={opt.type} color={pendingPromotion.color} />
                    </div>
                    <span className="text-[11px] font-bold text-slate-200">{opt.label}</span>
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Outcome Banner */}
        <AnimatePresence>
          {isGameOver && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/85 backdrop-blur-md rounded-3xl flex flex-col items-center justify-center p-4 text-center z-30"
            >
              <div className="text-4xl mb-2">{isDraw ? "🤝" : "🏆"}</div>
              <h3 className="text-xl font-black text-white tracking-tight">
                {resignedWinner
                  ? `${resignedWinner} Wins by Resignation!`
                  : clockWinner
                  ? `${clockWinner} Wins on Time!`
                  : isCheckmate
                  ? `Checkmate! ${turn === "w" ? "Black" : "White"} Wins!`
                  : isStalemate
                  ? "Stalemate — Draw!"
                  : "Draw Game"}
              </h3>
              <p className="text-xs text-slate-300 mt-1 mb-4">
                {moveHistory.length} moves played • FIDE Standard Rules
              </p>
              <button
                type="button"
                onClick={() => handleResetGame()}
                className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white font-bold text-xs sm:text-sm shadow-lg shadow-violet-600/30 active:scale-95 transition-all cursor-pointer"
              >
                Play Rematch 🔄
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Collapsible Algebraic Move History */}
      <AnimatePresence>
        {showMovesDrawer && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="w-full overflow-hidden mt-2"
          >
            <div className="p-2.5 rounded-2xl bg-slate-900/90 border border-white/10 max-h-28 overflow-y-auto flex flex-wrap gap-1.5 text-xs font-mono">
              {moveHistory.length === 0 ? (
                <span className="text-slate-500 text-[11px]">No moves played yet.</span>
              ) : (
                moveHistory.map((san, idx) => (
                  <span key={idx} className="px-1.5 py-0.5 rounded bg-white/[0.05] text-slate-200">
                    {idx % 2 === 0 ? `${Math.floor(idx / 2) + 1}. ` : ""}
                    {san}
                  </span>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Player Strip (You) */}
      <div className="w-full flex items-center justify-between px-3 py-1.5 mt-1.5 bg-slate-900/80 rounded-2xl border border-white/10">
        <div className="flex items-center gap-2">
          <div className={`w-3.5 h-3.5 rounded-full border border-white/30 ${isFlipped ? "bg-slate-900" : "bg-white"}`} />
          <span className="text-xs font-bold text-slate-200">
            {isFlipped ? "Black" : "White"} (You{userName ? `: ${userName}` : ""})
          </span>
          {turn === (isFlipped ? "b" : "w") && !isGameOver && (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30 animate-pulse">
              Your Turn
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-300">
          {(isFlipped ? capturedWhite : capturedBlack).slice(-6).map((p, i) => (
            <span key={i} className="text-sm">
              {p === "p" ? "♟" : p === "n" ? "♞" : p === "b" ? "♝" : p === "r" ? "♜" : "♛"}
            </span>
          ))}
          {isFlipped
            ? whiteScore > blackScore && <span className="font-bold text-emerald-400">+{whiteScore - blackScore}</span>
            : blackScore > whiteScore && <span className="font-bold text-emerald-400">+{blackScore - whiteScore}</span>}
          {timeControl !== "none" && (
            <span className="px-2 py-0.5 rounded-lg bg-black/50 font-mono text-xs font-bold text-emerald-300 border border-white/10">
              {fmtClock(isFlipped ? blackTime : whiteTime)}
            </span>
          )}
        </div>
      </div>

      {/* Status Bar */}
      <div className="w-full flex items-center justify-between text-[11px] text-slate-400 px-2 mt-1.5">
        <span className="flex items-center gap-1">
          {isCheck && !isCheckmate ? (
            <span className="text-red-400 font-bold flex items-center gap-1 animate-pulse">
              ⚠️ King in Check!
            </span>
          ) : (
            <span>Last Move: {lastMove ? `${lastMove.from} → ${lastMove.to} (${lastMove.san})` : "None"}</span>
          )}
        </span>
        <span className="text-[10px] font-semibold text-slate-500">
          Eval: {(evalCp / 100) >= 0 ? "+" : ""}{(evalCp / 100).toFixed(1)}
        </span>
      </div>
    </div>
  );
}
