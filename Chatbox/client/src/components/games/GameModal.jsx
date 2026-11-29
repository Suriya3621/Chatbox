import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FiX, FiZap } from "react-icons/fi";
import TicTacToe from "./TicTacToe";
import ChessGame from "./ChessGame";
import SudokuGame from "./SudokuGame";
import SnakeGame from "./SnakeGame";
import TetrisGame from "./TetrisGame";
import ConnectFour from "./ConnectFour";
import Game2048 from "./Game2048";
import MemoryMatch from "./MemoryMatch";
import BreakoutGame from "./BreakoutGame";
import NeonEcho from "./NeonEcho";

const GAMES = [
  { id: "chess", name: "Chess", icon: "♟️", desc: "Classic Strategy" },
  { id: "tictactoe", name: "Tic-Tac-Toe", icon: "❌⭕", desc: "Quick Match" },
  { id: "sudoku", name: "Sudoku", icon: "🔢", desc: "Mind Puzzle" },
  { id: "snake", name: "Snake", icon: "🐍", desc: "Arcade Reflex" },
  { id: "tetris", name: "Tetris", icon: "🧱", desc: "Block Drop" },
  { id: "connectfour", name: "Connect 4", icon: "🔴", desc: "Vertical Duel" },
  { id: "game2048", name: "2048", icon: "🔥", desc: "Slide & Merge" },
  { id: "memory", name: "Memory", icon: "🧠", desc: "Pair Match" },
  { id: "breakout", name: "Breakout", icon: "🧱", desc: "Brick Smasher" },
  { id: "neonecho", name: "Echo", icon: "🎵", desc: "Pattern Memory" },
];

export default function GameModal({ isOpen, onClose, socket, roomCode, userName, userId }) {
  const [activeGame, setActiveGame] = useState("chess");

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-md">
        {/* Backdrop click to close */}
        <div className="absolute inset-0" onClick={onClose} />

        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 15 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
          className="relative z-10 w-full max-w-2xl 2xl:max-w-4xl bg-slate-900/95 border border-white/15 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[94dvh]"
        >
          {/* Top ambient shimmer */}
          <div className="absolute top-0 inset-x-8 h-[1px] bg-gradient-to-r from-transparent via-violet-400 to-transparent pointer-events-none" />

          {/* Modal Header */}
          <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-white/10 flex items-center justify-between gap-3 bg-white/[0.02]">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-violet-600 via-indigo-600 to-fuchsia-600 flex items-center justify-center text-lg sm:text-xl shadow-lg shadow-violet-600/30 flex-shrink-0">
                🎮
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                    Chatbox Arcade
                  </h2>
                  <span className="hidden xs:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                    <FiZap className="w-2.5 h-2.5 text-emerald-400" />
                    In-Memory (No DB)
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs text-slate-400">
                  Room #{roomCode} • Live multiplayer & solo games
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 sm:p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
              title="Close Arcade"
            >
              <FiX className="w-5 h-5" />
            </button>
          </div>

          {/* Game Selection Tabs */}
          <div className="px-3 sm:px-6 pt-2.5 pb-2 border-b border-white/[0.08] bg-slate-950/40">
            <div className="flex overflow-x-auto scrollbar-hide sm:grid sm:grid-cols-5 gap-1.5 sm:gap-2 pb-0.5">
              {GAMES.map((game) => {
                const isActive = activeGame === game.id;
                return (
                  <button
                    key={game.id}
                    type="button"
                    onClick={() => setActiveGame(game.id)}
                    className={`flex-shrink-0 flex items-center justify-center gap-1.5 sm:gap-2 py-2 sm:py-2.5 px-3 sm:px-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer border ${
                      isActive
                        ? "bg-gradient-to-r from-violet-600 to-indigo-600 border-violet-400/50 text-white shadow-lg shadow-violet-600/30"
                        : "bg-white/[0.04] hover:bg-white/[0.08] border-white/5 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <span className="text-sm sm:text-base">{game.icon}</span>
                    <span className="truncate">{game.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Game Content Viewport */}
          <div className="flex-1 overflow-y-auto px-2 sm:px-4 py-2 sm:py-4">
            {activeGame === "chess" && (
              <ChessGame
                socket={socket}
                roomCode={roomCode}
                userName={userName}
                userId={userId}
              />
            )}
            {activeGame === "tictactoe" && (
              <TicTacToe
                socket={socket}
                roomCode={roomCode}
                userName={userName}
                userId={userId}
              />
            )}
            {activeGame === "sudoku" && (
              <SudokuGame
                socket={socket}
                roomCode={roomCode}
                userName={userName}
                userId={userId}
              />
            )}
            {activeGame === "snake" && (
              <SnakeGame
                socket={socket}
                roomCode={roomCode}
                userName={userName}
                userId={userId}
              />
            )}
            {activeGame === "tetris" && (
              <TetrisGame
                socket={socket}
                roomCode={roomCode}
                userName={userName}
                userId={userId}
              />
            )}
            {activeGame === "connectfour" && (
              <ConnectFour
                socket={socket}
                roomCode={roomCode}
                userName={userName}
                userId={userId}
              />
            )}
            {activeGame === "game2048" && <Game2048 />}
            {activeGame === "memory" && <MemoryMatch />}
            {activeGame === "breakout" && <BreakoutGame />}
            {activeGame === "neonecho" && <NeonEcho />}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
