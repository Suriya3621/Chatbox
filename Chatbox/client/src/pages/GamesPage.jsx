import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  FiArrowLeft,
  FiZap,
  FiMaximize,
  FiMinimize,
  FiPlay,
  FiInfo,
  FiVolume2,
  FiVolumeX,
  FiSmartphone,
  FiMonitor,
  FiClock,
  FiUsers,
  FiAward,
  FiCheckCircle,
  FiShield,
} from "react-icons/fi";
import ChessGame from "../components/games/ChessGame";
import TicTacToe from "../components/games/TicTacToe";
import SudokuGame from "../components/games/SudokuGame";
import SnakeGame from "../components/games/SnakeGame";
import TetrisGame from "../components/games/TetrisGame";
import ConnectFour from "../components/games/ConnectFour";
import MinesweeperGame from "../components/games/MinesweeperGame";
import Game2048 from "../components/games/Game2048";
import MemoryMatch from "../components/games/MemoryMatch";
import BreakoutGame from "../components/games/BreakoutGame";
import NeonEcho from "../components/games/NeonEcho";
import ChallengeManager from "../components/games/ChallengeManager";
import { GameIcon } from "../components/games/GameIcons";
import { useChat } from "../context/ChatContext";

// Comprehensive Game Information Directory
export const GAME_DIRECTORY = {
  chess: {
    id: "chess",
    name: "Chess",
    icon: <GameIcon id="chess" />,
    iconColor: "text-amber-400",
    category: "Grandmaster Strategy",
    tagline: "Turn-based tactical warfare on an 8x8 battlefield",
    difficulty: "Mastery",
    players: "1 Player vs AI / 2P Room Duel",
    avgTime: "10 - 25 min",
    badgeColor: "bg-amber-500/15 border-amber-500/30 text-amber-300",
    gradientBorder: "border-amber-500/40",
    description:
      "Engage in centuries-old strategic combat. Outthink your opponent, capture high-value officers, and orchestrate inescapable checkmates using vector piece dynamics.",
    objective: "Put the opposing King under checkmate so that no legal move can escape capture.",
    rules: [
      "White always opens the match; turns alternate strictly between players.",
      "Pawns march forward 1 square (or 2 on opening move) and capture diagonally.",
      "Castling is supported when the King and Rook have never moved and the corridor is unattacked.",
      "En passant pawn strikes and promotion upon reaching the 8th rank are fully operational.",
      "Checkmate instantly claims victory; stalemate or insufficient material records a draw.",
    ],
    controls: {
      mobile: "Tap any piece of your color to reveal legal landing squares. Tap an amber target dot to execute your move.",
      desktop: "Click piece with mouse to select, then click target tile. Rotate button flips view anytime.",
    },
    proTip: "Seize control of the 4 center tiles (d4, d5, e4, e5) early to dominate board movement lines.",
  },
  tictactoe: {
    id: "tictactoe",
    name: "Tic-Tac-Toe",
    icon: <GameIcon id="tictactoe" />,
    iconColor: "text-rose-400",
    category: "Rapid Grid Duel",
    tagline: "The timeless 3x3 lightning-fast clash of wits",
    difficulty: "Easy & Fast",
    players: "1 Player vs AI / 2P Room Duel",
    avgTime: "30s - 1 min",
    badgeColor: "bg-rose-500/15 border-rose-500/30 text-rose-300",
    gradientBorder: "border-rose-500/40",
    description:
      "A classic speed-strategy faceoff. Place your glyphs deliberately to construct an unbroken line before your adversary blocks or counters.",
    objective: "Be the first player to form a 3-in-a-row chain horizontally, vertically, or diagonally.",
    rules: [
      "Player X takes the opening move, followed alternately by Player O.",
      "Marks are placed into any unoccupied cell on the 3x3 grid.",
      "Creating 3 aligned symbols wins the round immediately.",
      "If all 9 cells are claimed with no line formed, the round concludes in a Tie.",
      "Round scores persist in-memory across multiple rematches.",
    ],
    controls: {
      mobile: "Touch any empty slot on the grid to drop your marker. Large touch targets prevent miss-clicks.",
      desktop: "Left-click any open square. Space or Rematch button starts the next round.",
    },
    proTip: "Taking the center square gives you 4 possible winning avenues; taking corners grants 3.",
  },
  sudoku: {
    id: "sudoku",
    name: "Sudoku",
    icon: <GameIcon id="sudoku" />,
    iconColor: "text-violet-400",
    category: "Mind & Logic Puzzle",
    tagline: "Pure deductive number reasoning on a 9x9 grid",
    difficulty: "Logic Focused",
    players: "Solo Practice / Live Speed Duel",
    avgTime: "5 - 15 min",
    badgeColor: "bg-violet-500/15 border-violet-500/30 text-violet-300",
    gradientBorder: "border-violet-500/40",
    description:
      "Exercise high-level deductive logic with authentic puzzle configurations. Solve solo with pencil candidate notes or race live against another room member.",
    objective: "Fill every cell so every row, column, and 3x3 box contains digits 1 to 9 with zero repeats.",
    rules: [
      "Every row must contain numbers 1 through 9 without duplication.",
      "Every column must contain numbers 1 through 9 without duplication.",
      "Each of the nine 3x3 subgrids must also contain 1 through 9 without duplication.",
      "Toggle 'Notes' mode to jot candidate numbers directly into unsettled cells.",
      "Conflict detection immediately highlights duplicate numbers in crimson alert.",
    ],
    controls: {
      mobile: "Tap a square on the board, then tap a number from the bottom palette. Tap Notes to toggle pencil mode.",
      desktop: "Select cell with mouse and type 1-9 on keyboard. Backspace or Del clears the cell.",
    },
    proTip: "Identify 'naked singles' — cells whose row, column, and box rule out all numbers except one.",
  },
  snake: {
    id: "snake",
    name: "Snake",
    icon: <GameIcon id="snake" />,
    iconColor: "text-emerald-400",
    category: "Arcade Reflex",
    tagline: "High-speed cyber serpent survival & score pursuit",
    difficulty: "Reflex Action",
    players: "Solo Arcade / Live Score Battle",
    avgTime: "2 - 5 min",
    badgeColor: "bg-emerald-500/15 border-emerald-500/30 text-emerald-300",
    gradientBorder: "border-emerald-500/40",
    description:
      "Classic retro arcade re-imagined for the modern browser. Guide your snake to devour glowing energy pellets, lengthen your trail, and challenge room high scores.",
    objective: "Eat as much fruit as possible to grow and maximize your score. Walls wrap around to the opposite side!",
    rules: [
      "Each standard food pellet adds +10 to your score and grows the snake by one link.",
      "Periodic golden bonus orbs spawn for limited windows awarding high bonus points.",
      "Speed incrementally climbs as your score mounts, testing high-velocity agility.",
      "Walls are wrap-around portals: moving through any outer boundary emerges instantly on the opposite side.",
      "In multiplayer mode, your live score broadcasts in real time to the room duel leaderboard.",
    ],
    controls: {
      mobile: "Ergonomic on-screen 4-way thumb D-Pad with center pause toggle and tactile button feedback.",
      desktop: "Use Arrow keys or W, A, S, D to steer. Spacebar pauses and resumes.",
    },
    proTip: "Glide closely along outer perimeter borders as your body lengthens to preserve open central room.",
  },
  tetris: {
    id: "tetris",
    name: "Tetris",
    icon: <GameIcon id="tetris" />,
    iconColor: "text-cyan-400",
    category: "Falling Block Arcade",
    tagline: "Geometric stacking, precision rotations & line clearing",
    difficulty: "Fast Spatial",
    players: "Solo Sprint / Live Line Duel",
    avgTime: "3 - 8 min",
    badgeColor: "bg-cyan-500/15 border-cyan-500/30 text-cyan-300",
    gradientBorder: "border-cyan-500/40",
    description:
      "The definitive falling-block puzzle experience. Control tumbling polyomino pieces, slot them into horizontal lines, and clear the matrix before it stacks to the ceiling.",
    objective: "Construct complete horizontal rows to clear lines, boost score multiplier, and survive increasing drop velocities.",
    rules: [
      "7 unique tetromino shapes (I, J, L, O, S, T, Z) spawn in randomized bags.",
      "Clearing 4 lines simultaneously triggers a high-scoring 'TETRIS' bonus.",
      "The landing Ghost preview projects exactly where your falling piece will settle.",
      "Use the Hold box to stash a tricky piece and retrieve it when strategically required.",
      "Blocks reaching the 20th row ceiling ends the game session.",
    ],
    controls: {
      mobile: "Dedicated bottom thumb bar: ◀ ▶ shift, ↻ rotate, ▼ soft drop, ⤓ instant hard drop.",
      desktop: "Arrow keys (Left/Right to slide, Up to rotate, Down to soft drop), Space for Hard Drop, C to Hold.",
    },
    proTip: "Stack cleanly with a 1-column gap on the far right, holding out for the Cyan 'I' bar to score 4-line clears.",
  },
  connectfour: {
    id: "connectfour",
    name: "Connect 4",
    icon: <GameIcon id="connectfour" />,
    iconColor: "text-blue-400",
    category: "Vertical Duel",
    tagline: "Gravity-fed vertical tactical alignment in a 7x6 matrix",
    difficulty: "Tactical Depth",
    players: "1 Player vs AI / 2P Room Duel",
    avgTime: "2 - 5 min",
    badgeColor: "bg-blue-500/15 border-blue-500/30 text-blue-300",
    gradientBorder: "border-blue-500/40",
    description:
      "A beloved game of vertical strategy. Drop your chips into columns, let gravity position them, and craft ingenious horizontal, vertical, or diagonal connections.",
    objective: "Connect four of your colored discs in a straight row (horizontal, vertical, or diagonal) before your opponent.",
    rules: [
      "Players alternate turns dropping one colored token (Red vs Yellow) per turn.",
      "Tokens drop down by gravity to the lowest unoccupied slot in chosen column.",
      "A column that contains 6 chips is full and cannot accept more tokens.",
      "Connecting 4 discs triggers an animated winning beam and ends the match.",
      "If all 42 slots are filled without any 4-in-a-row, the game ends in a draw.",
    ],
    controls: {
      mobile: "Touch any column on the board or tap the downward arrow indicator directly above it.",
      desktop: "Hover and click any column to drop your chip. Reset button clears the grid for rematches.",
    },
    proTip: "Center column (column 4) connects with the most potential 4-in-a-row sequences — prioritize it early.",
  },
  minesweeper: {
    id: "minesweeper",
    name: "Minesweeper",
    icon: <GameIcon id="minesweeper" />,
    iconColor: "text-amber-400",
    category: "Deductive Grid Sweeper",
    tagline: "Uncover safe zones, calculate probabilities & sweep minefields across Levels 1-10",
    difficulty: "Levels 1 to 10",
    players: "Solo Field / 2P Duel Race",
    avgTime: "1 - 8 min",
    badgeColor: "bg-amber-500/15 border-amber-500/30 text-amber-300",
    gradientBorder: "border-amber-500/40",
    description:
      "The definitive tactical puzzle of deduction and risk management. Sweep hazardous sectors, plant strategic warning flags, and clear grids with guaranteed first-click safety.",
    objective: "Reveal all hidden non-mine cells on the field without triggering any explosive mines.",
    rules: [
      "Every cell contains either a hidden explosive mine, an empty safe zone, or a clue number.",
      "Clue numbers tell exactly how many mines are touching that cell across all 8 neighbor tiles.",
      "Your very first click is 100% guaranteed safe — an opening safe pocket is automatically carved.",
      "Chording enabled: click any revealed number whose surrounding flags match its clue to instant-reveal adjacent safe tiles.",
      "Flagging suspected mines helps isolate dangers; uncover every non-mine cell to claim victory.",
    ],
    controls: {
      mobile: "Tap to uncover a cell. Long-press or toggle the 'Flag' button to mark suspected mines.",
      desktop: "Left-click to reveal; Right-click to plant or remove flags; Click revealed numbers to chord. Smiley resets board.",
    },
    proTip: "Use chording on confirmed numbers to quickly sweep open sectors and cut your clear time in half!",
  },
  game2048: {
    id: "game2048",
    name: "2048",
    icon: <GameIcon id="game2048" />,
    iconColor: "text-orange-400",
    category: "Slide & Merge",
    tagline: "Merge matching tiles and chase the legendary 2048 tile",
    difficulty: "Easy to learn",
    players: "Solo (best score saved)",
    avgTime: "3 - 15 min",
    badgeColor: "bg-orange-500/15 border-orange-500/30 text-orange-300",
    gradientBorder: "border-orange-500/40",
    description:
      "Slide every tile at once. When two equal numbers collide they fuse into one. Pick a 4x4, 5x5 or 6x6 board, undo mistakes, and keep going past 2048.",
    objective: "Create a 2048 tile — then see how far you can push the score.",
    rules: [
      "Every move slides all tiles as far as they can go in that direction.",
      "Two tiles with the same number merge into their sum when they collide.",
      "A new 2 or 4 appears after each successful move.",
      "The game ends when the board is full and no merges remain.",
      "Undo (up to 20 steps) lets you recover from a slip.",
    ],
    controls: {
      mobile: "Swipe anywhere on the board in the direction you want tiles to slide.",
      desktop: "Arrow keys or W A S D to slide. Press Z to undo.",
    },
    proTip: "Keep your biggest tile parked in a corner and build a descending chain along one edge.",
  },
  memory: {
    id: "memory",
    name: "Memory Match",
    icon: <GameIcon id="memory" />,
    iconColor: "text-pink-400",
    category: "Memory Training",
    tagline: "Flip, remember and clear the board in as few moves as possible",
    difficulty: "Levels 1 to 10",
    players: "Solo (fewest moves saved)",
    avgTime: "1 - 5 min",
    badgeColor: "bg-pink-500/15 border-pink-500/30 text-pink-300",
    gradientBorder: "border-pink-500/40",
    description:
      "Find every matching pair of emoji. Higher levels add more cards and hide mismatches faster. Your lowest move count is saved for each level.",
    objective: "Match all pairs using as few moves as you can.",
    rules: [
      "Tap two cards per turn to flip them face up.",
      "Matching cards stay revealed and turn green.",
      "Mismatched cards flip back after a short peek that shrinks at higher levels.",
      "Level 1 has 3 pairs; Level 10 has 20 pairs.",
      "Your best (lowest) move count is saved per level.",
    ],
    controls: {
      mobile: "Tap a card to flip it. Use the slider to change level.",
      desktop: "Click cards with the mouse. Drag the level slider any time.",
    },
    proTip: "Work through the board in a fixed order (row by row) so you build a mental map instead of guessing.",
  },
  breakout: {
    id: "breakout",
    name: "Breakout",
    icon: <GameIcon id="breakout" />,
    iconColor: "text-sky-400",
    category: "Arcade Reflex",
    tagline: "Bounce the ball, smash the neon bricks, keep it alive",
    difficulty: "Levels 1 to 10",
    players: "Solo (best score saved)",
    avgTime: "2 - 6 min",
    badgeColor: "bg-sky-500/15 border-sky-500/30 text-sky-300",
    gradientBorder: "border-sky-500/40",
    description:
      "A neon take on the arcade classic. The paddle gets smaller and the ball gets faster as you climb levels, with more brick rows to clear.",
    objective: "Destroy every brick without losing all 3 lives.",
    rules: [
      "Launch the ball, then steer the paddle to keep it in play.",
      "Where the ball hits the paddle decides its bounce angle — edges send it sideways.",
      "Higher rows are worth more points.",
      "Missing the ball costs a life; lose 3 and the game ends.",
      "Ball speed creeps up while a rally continues.",
    ],
    controls: {
      mobile: "Drag your finger across the playfield to move the paddle. Tap to launch.",
      desktop: "Move the mouse or use the left and right arrow keys. Space launches and pauses.",
    },
    proTip: "Hit the ball with the edge of the paddle to carve a channel up the side of the wall.",
  },
  neonecho: {
    id: "neonecho",
    name: "Neon Echo",
    icon: <GameIcon id="neonecho" />,
    iconColor: "text-fuchsia-400",
    category: "Pattern Memory",
    tagline: "Watch the glowing pattern, then echo it back note for note",
    difficulty: "Levels 1 to 10",
    players: "Solo (best round saved)",
    avgTime: "2 - 8 min",
    badgeColor: "bg-fuchsia-500/15 border-fuchsia-500/30 text-fuchsia-300",
    gradientBorder: "border-fuchsia-500/40",
    description:
      "A modern Simon game with synthesized tones. Every round adds one more step to the sequence; higher levels play it back faster.",
    objective: "Repeat the growing light-and-sound sequence without a single mistake.",
    rules: [
      "Watch the pads light up and listen to their notes.",
      "Repeat the same order by tapping the pads.",
      "Each completed round adds one new step.",
      "One wrong pad ends the run.",
      "Level controls how fast the pattern plays.",
    ],
    controls: {
      mobile: "Tap the four glowing pads in the same order.",
      desktop: "Click the pads or press Q, W, A, S on the keyboard.",
    },
    proTip: "Hum the notes or group them into chunks of three — melodies are easier to remember than colours.",
  },
};

const GAMES_LIST = Object.values(GAME_DIRECTORY);

export default function GamesPage() {
  const { roomCode, gameId } = useParams();
  const navigate = useNavigate();
  const { socket, userName, userId, activeUsers, isMuted, toggleMute } = useChat();

  const [activeMatch, setActiveMatch] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const arenaContainerRef = useRef(null);

  // Normalize selected game id
  const selectedGameId = gameId && GAME_DIRECTORY[gameId] ? gameId : "chess";
  const gameInfo = GAME_DIRECTORY[selectedGameId];

  // Sync active match from socket
  useEffect(() => {
    if (!socket || !roomCode) return;
    socket.emit("get_active_match", { roomCode, gameType: selectedGameId }, (res) => {
      if (res?.status === "ok" && res.match) {
        setActiveMatch(res.match);
        // Automatically launch arena if already part of an active match
        setIsPlaying(true);
      }
    });
  }, [socket, roomCode, selectedGameId]);

  // Sync HTML5 Fullscreen state with browser events
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isFs = Boolean(
        document.fullscreenElement ||
          document.webkitFullscreenElement ||
          document.mozFullScreenElement ||
          document.msFullscreenElement
      );
      setIsFullscreen(isFs);
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
    document.addEventListener("mozfullscreenchange", handleFullscreenChange);
    document.addEventListener("MSFullscreenChange", handleFullscreenChange);

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", handleFullscreenChange);
      document.removeEventListener("mozfullscreenchange", handleFullscreenChange);
      document.removeEventListener("MSFullscreenChange", handleFullscreenChange);
    };
  }, []);

  // Request or exit HTML5 Fullscreen
  const toggleFullscreen = useCallback(async () => {
    try {
      if (
        document.fullscreenElement ||
        document.webkitFullscreenElement ||
        document.mozFullScreenElement
      ) {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (document.webkitExitFullscreen) {
          await document.webkitExitFullscreen();
        }
        setIsFullscreen(false);
      } else {
        const target = arenaContainerRef.current || document.documentElement;
        if (target.requestFullscreen) {
          await target.requestFullscreen();
        } else if (target.webkitRequestFullscreen) {
          await target.webkitRequestFullscreen();
        } else if (target.mozRequestFullScreen) {
          await target.mozRequestFullScreen();
        }
        setIsFullscreen(true);
      }
    } catch (err) {
      // Fallback to in-app immersive viewport if browser blocks native fullscreen
      console.warn("Fullscreen toggle fallback:", err);
      setIsFullscreen((prev) => !prev);
    }
  }, []);

  const handleSelectGame = (id) => {
    setIsPlaying(false); // Reset to info overview when switching game
    if (roomCode) {
      navigate(`/room/${roomCode}/games/${id}`);
    } else {
      navigate(`/games/${id}`);
    }
  };

  const handleBackToChat = () => {
    if (isFullscreen) {
      if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
    if (roomCode) {
      navigate(`/room/${roomCode}`);
    } else {
      navigate("/join");
    }
  };

  const handleStartPlaying = (withFullscreen = false) => {
    setIsPlaying(true);
    if (withFullscreen) {
      setTimeout(() => {
        toggleFullscreen();
      }, 50);
    }
  };

  const handleMatchStarted = (match) => {
    setActiveMatch(match);
    setIsPlaying(true);
    if (match.gameType && match.gameType !== selectedGameId) {
      handleSelectGame(match.gameType);
    }
  };

  return (
    <div
      ref={arenaContainerRef}
      className={`flex-1 flex flex-col min-h-0 w-full overflow-hidden bg-slate-950 text-slate-100 ${
        isFullscreen
          ? "fixed inset-0 z-50 w-screen h-[100dvh] bg-slate-950 overflow-hidden touch-manipulation select-none"
          : "relative"
      }`}
      style={{
        paddingTop: isFullscreen ? "env(safe-area-inset-top, 0px)" : undefined,
        paddingBottom: isFullscreen ? "env(safe-area-inset-bottom, 0px)" : undefined,
      }}
    >
      {/* ========================================================================= */}
      {/* 1. TOP ARCADE / GAME HUD NAVIGATION BAR                                  */}
      {/* ========================================================================= */}
      <header className="w-full px-3 sm:px-6 py-2.5 sm:py-3 bg-slate-900/90 backdrop-blur-xl border-b border-white/[0.08] flex items-center justify-between gap-2 sm:gap-3 flex-shrink-0 z-20">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={handleBackToChat}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/15 active:scale-95 text-slate-300 hover:text-white text-xs sm:text-sm font-semibold transition-all cursor-pointer border border-white/10 flex-shrink-0"
            title={roomCode ? `Return to Room #${roomCode}` : "Return to Rooms"}
          >
            <FiArrowLeft className="w-4 h-4" />
            <span className="hidden xs:inline">{roomCode ? `Room #${roomCode}` : "Back"}</span>
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <span className={`w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center flex-shrink-0 ${gameInfo.iconColor || "text-violet-400"}`}>
              <GameIcon id={gameInfo.id} className="w-full h-full" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold text-white tracking-tight truncate">
                  {gameInfo.name}
                </h1>
                <span
                  className={`hidden sm:inline-block text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider border ${gameInfo.badgeColor}`}
                >
                  {gameInfo.category}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate hidden md:block">
                {isPlaying ? "Game Active in Arena" : gameInfo.tagline}
              </p>
            </div>
          </div>
        </div>

        {/* Action Controls: Fullscreen Switcher, Info Mode, Mute */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
          {isPlaying && (
            <button
              type="button"
              onClick={() => setIsPlaying(false)}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/15 active:scale-95 text-slate-300 hover:text-white text-xs font-semibold transition-all cursor-pointer border border-white/10"
              title="View Rules and Info"
            >
              <FiInfo className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden sm:inline">Info & Rules</span>
            </button>
          )}

          {/* Sound FX Toggle */}
          <button
            type="button"
            onClick={toggleMute}
            className={`p-2 rounded-xl transition-all cursor-pointer border ${
              isMuted
                ? "bg-rose-500/10 border-rose-500/25 text-rose-400 hover:bg-rose-500/20"
                : "bg-white/[0.06] border-white/10 text-slate-300 hover:text-white hover:bg-white/10"
            }`}
            title={isMuted ? "Unmute SFX" : "Mute SFX"}
          >
            {isMuted ? <FiVolumeX className="w-4 h-4" /> : <FiVolume2 className="w-4 h-4" />}
          </button>

          {/* Fullscreen Switcher Button */}
          <button
            type="button"
            onClick={toggleFullscreen}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer border shadow-sm active:scale-95 ${
              isFullscreen
                ? "bg-amber-500/20 border-amber-400 text-amber-300 hover:bg-amber-500/30 ring-1 ring-amber-400/40"
                : "bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 border-violet-400/50 text-white shadow-violet-600/25"
            }`}
            title={isFullscreen ? "Exit Fullscreen (Esc)" : "Switch to Fullscreen"}
          >
            {isFullscreen ? (
              <>
                <FiMinimize className="w-4 h-4 text-amber-300" />
                <span className="hidden xs:inline">Exit Full</span>
              </>
            ) : (
              <>
                <FiMaximize className="w-4 h-4" />
                <span className="hidden xs:inline">Full Screen</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* ========================================================================= */}
      {/* 2. GAME SELECTOR TABS (Hidden in Fullscreen Active Play for Max Viewport) */}
      {/* ========================================================================= */}
      {(!isPlaying || !isFullscreen) && (
        <nav aria-label="Arcade Games" className="w-full px-2 sm:px-6 py-2 border-b border-white/[0.06] bg-slate-950/70 flex-shrink-0">
          <div className="max-w-4xl 2xl:max-w-6xl mx-auto w-full grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-11 gap-1.5 sm:gap-2">
            {GAMES_LIST.map((game) => {
              const isActive = selectedGameId === game.id;
              return (
                <button
                  key={game.id}
                  type="button"
                  onClick={() => handleSelectGame(game.id)}
                  className={`flex items-center justify-center gap-1.5 sm:gap-2 py-2 px-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer border ${
                    isActive
                      ? "bg-gradient-to-r from-violet-600 to-indigo-600 border-violet-400/50 text-white shadow-md shadow-violet-600/30"
                      : "bg-white/[0.04] hover:bg-white/[0.08] border-white/5 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <span className={`w-4 h-4 flex-shrink-0 flex items-center justify-center ${isActive ? "text-white" : game.iconColor || "text-slate-400"}`}>
                    <GameIcon id={game.id} className="w-full h-full" />
                  </span>
                  <span className="truncate">{game.name}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* ========================================================================= */}
      {/* 3. MAIN CONTENT: GAME INFO HUB vs ACTIVE GAME ARENA                      */}
      {/* ========================================================================= */}
      <main className="flex-1 overflow-y-auto px-2 sm:px-4 py-3 sm:py-5 flex flex-col items-center min-h-0">
        <AnimatePresence mode="wait">
          {!isPlaying ? (
            /* =================================================================== */
            /* VIEW A: DEDICATED GAME INFORMATION ROUTE OVERVIEW                   */
            /* =================================================================== */
            <motion.div
              key={`info-${selectedGameId}`}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.2 }}
              className="w-full max-w-3xl flex flex-col gap-4 sm:gap-5 pb-8"
            >
              {/* Hero Banner Card */}
              <div
                className={`relative overflow-hidden rounded-3xl p-5 sm:p-7 bg-gradient-to-br from-slate-900/90 to-slate-950/90 border ${gameInfo.gradientBorder} shadow-2xl backdrop-blur-xl`}
              >
                {/* Background glow decoration */}
                <div className="absolute -top-16 -right-16 w-56 h-56 bg-violet-600/15 rounded-full blur-3xl pointer-events-none" />

                <div className="relative z-10 flex flex-col gap-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white/[0.07] border border-white/10 flex items-center justify-center shadow-inner flex-shrink-0 ${gameInfo.iconColor || "text-violet-400"}`}>
                        <GameIcon id={gameInfo.id} className="w-8 h-8 sm:w-10 sm:h-10" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                            {gameInfo.name}
                          </h2>
                          <span
                            className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider border ${gameInfo.badgeColor}`}
                          >
                            {gameInfo.category}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl">
                          {gameInfo.tagline}
                        </p>
                      </div>
                    </div>

                    {/* Zero-DB Badge */}
                    <div className="self-start sm:self-center flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                      <FiZap className="w-3.5 h-3.5 text-emerald-400" />
                      <span>In-Memory (0-DB)</span>
                    </div>
                  </div>

                  {/* Summary Paragraph */}
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {gameInfo.description}
                  </p>

                  {/* Quick Specs Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-white/[0.08]">
                    <div className="p-2.5 rounded-2xl bg-white/[0.04] border border-white/5">
                      <div className="flex items-center gap-1.5 text-slate-400 text-[11px] mb-0.5">
                        <FiUsers className="w-3.5 h-3.5 text-violet-400" />
                        <span>Players</span>
                      </div>
                      <span className="text-xs font-bold text-white block truncate">
                        {gameInfo.players}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-2xl bg-white/[0.04] border border-white/5">
                      <div className="flex items-center gap-1.5 text-slate-400 text-[11px] mb-0.5">
                        <FiClock className="w-3.5 h-3.5 text-cyan-400" />
                        <span>Est. Time</span>
                      </div>
                      <span className="text-xs font-bold text-white block">
                        {gameInfo.avgTime}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-2xl bg-white/[0.04] border border-white/5">
                      <div className="flex items-center gap-1.5 text-slate-400 text-[11px] mb-0.5">
                        <FiAward className="w-3.5 h-3.5 text-amber-400" />
                        <span>Difficulty</span>
                      </div>
                      <span className="text-xs font-bold text-white block">
                        {gameInfo.difficulty}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-2xl bg-white/[0.04] border border-white/5">
                      <div className="flex items-center gap-1.5 text-slate-400 text-[11px] mb-0.5">
                        <FiShield className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Platform</span>
                      </div>
                      <span className="text-xs font-bold text-white block">
                        Mobile & Desktop
                      </span>
                    </div>
                  </div>

                  {/* Primary CTA Play Buttons */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-3">
                    <button
                      type="button"
                      onClick={() => handleStartPlaying(false)}
                      className="flex-1 py-3 px-6 rounded-2xl bg-gradient-to-r from-violet-600 via-indigo-600 to-purple-600 hover:from-violet-500 hover:to-indigo-500 text-white font-bold text-sm sm:text-base shadow-xl shadow-violet-600/30 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-2 border border-violet-400/40"
                    >
                      <FiPlay className="w-5 h-5 fill-current" />
                      <span>Start Playing</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleStartPlaying(true)}
                      className="py-3 px-5 rounded-2xl bg-white/[0.08] hover:bg-white/15 text-white font-bold text-sm sm:text-base border border-white/15 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-2"
                      title="Launch directly into fullscreen mode"
                    >
                      <FiMaximize className="w-4 h-4 text-cyan-300" />
                      <span>Play Fullscreen</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* In-Room Challenge Manager (Visible when inside a room) */}
              {roomCode && (
                <div className="w-full">
                  <ChallengeManager
                    socket={socket}
                    roomCode={roomCode}
                    userName={userName}
                    userId={userId}
                    activeUsers={activeUsers}
                    currentGameType={selectedGameId}
                    onMatchStarted={handleMatchStarted}
                  />
                </div>
              )}

              {/* 2-Column Information Layout: Rules & How to Win + Ergonomic Controls */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Card 1: Objective & Rules */}
                <div className="p-5 rounded-3xl bg-slate-900/80 border border-white/10 backdrop-blur-md flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                    <span className="p-2 rounded-xl bg-violet-500/15 text-violet-400">📜</span>
                    <h3 className="text-base font-bold text-white">Objective & Rules</h3>
                  </div>

                  <div className="p-3 rounded-2xl bg-violet-950/30 border border-violet-500/20 text-xs sm:text-sm font-medium text-violet-200">
                    <strong>Objective:</strong> {gameInfo.objective}
                  </div>

                  <ul className="space-y-2 mt-1">
                    {gameInfo.rules.map((rule, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-slate-300">
                        <FiCheckCircle className="w-4 h-4 text-emerald-400 mt-0.5 flex-shrink-0" />
                        <span>{rule}</span>
                      </li>
                    ))}
                  </ul>

                  {gameInfo.proTip && (
                    <div className="mt-2 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300">
                      <strong>💡 Pro Tip:</strong> {gameInfo.proTip}
                    </div>
                  )}
                </div>

                {/* Card 2: Controls & Mobile Ergonomics */}
                <div className="p-5 rounded-3xl bg-slate-900/80 border border-white/10 backdrop-blur-md flex flex-col gap-4">
                  <div className="flex items-center gap-2">
                    <span className="p-2 rounded-xl bg-cyan-500/15 text-cyan-400">🎮</span>
                    <h3 className="text-base font-bold text-white">Ergonomic Controls</h3>
                  </div>

                  {/* Mobile Controls Spec */}
                  <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/5 flex flex-col gap-1.5">
                    <div className="flex items-center gap-2 text-cyan-300 text-xs font-bold">
                      <FiSmartphone className="w-4 h-4" />
                      <span>Mobile Touch Environment</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {gameInfo.controls.mobile}
                    </p>
                    <span className="text-[10px] text-emerald-400/90 font-medium mt-1">
                      ✓ Touch-action manipulation prevents accidental scroll / pinch-zoom
                    </span>
                  </div>

                  {/* Desktop Controls Spec */}
                  <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/5 flex flex-col gap-1.5">
                    <div className="flex items-center gap-2 text-purple-300 text-xs font-bold">
                      <FiMonitor className="w-4 h-4" />
                      <span>Desktop & Keyboard Shortcuts</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {gameInfo.controls.desktop}
                    </p>
                    <span className="text-[10px] text-purple-400/90 font-medium mt-1">
                      ✓ Instant keyboard listener + hover previews enabled
                    </span>
                  </div>

                  {/* Fullscreen Benefits */}
                  <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/5 text-[11px] text-slate-400">
                    📱 <strong>Mobile Comfort Tip:</strong> Tap <strong>Full Screen</strong> at any time to hide browser bars and enjoy an immersive edge-to-edge game arena!
                  </div>
                </div>
              </div>
            </motion.div>
          ) : (
            /* =================================================================== */
            /* VIEW B: INTERACTIVE GAME ARENA (RESPONSIVE & FULLSCREEN CAPABLE)     */
            /* =================================================================== */
            <motion.div
              key={`arena-${selectedGameId}`}
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              className={`w-full flex flex-col items-center justify-center ${
                isFullscreen
                  ? "flex-1 max-w-full justify-center overflow-y-auto py-2"
                  : "max-w-2xl 2xl:max-w-4xl"
              }`}
            >
              {/* In-Room Challenge Hub & Match Notifications (Standard View) */}
              {!isFullscreen && roomCode && (
                <div className="w-full mb-3">
                  <ChallengeManager
                    socket={socket}
                    roomCode={roomCode}
                    userName={userName}
                    userId={userId}
                    activeUsers={activeUsers}
                    currentGameType={selectedGameId}
                    onMatchStarted={handleMatchStarted}
                  />
                </div>
              )}

              {/* Floating Fullscreen Exit Bar on Mobile Fullscreen Mode */}
              {isFullscreen && (
                <div className="fixed top-2 right-3 z-50 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={toggleFullscreen}
                    className="p-2 sm:px-3 sm:py-1.5 rounded-full bg-slate-900/90 hover:bg-slate-800 text-slate-300 hover:text-white border border-white/20 shadow-xl backdrop-blur-md text-xs font-semibold flex items-center gap-1.5 active:scale-95 cursor-pointer"
                    title="Exit Fullscreen"
                  >
                    <FiMinimize className="w-4 h-4 text-amber-300" />
                    <span className="hidden sm:inline">Exit Fullscreen</span>
                  </button>
                </div>
              )}

              {/* Render Selected Game Component */}
              <div className="w-full flex justify-center items-center">
                {selectedGameId === "chess" && (
                  <ChessGame
                    socket={socket}
                    roomCode={roomCode || "arcade"}
                    userName={userName}
                    userId={userId}
                    activeMatch={activeMatch?.gameType === "chess" ? activeMatch : null}
                  />
                )}
                {selectedGameId === "tictactoe" && (
                  <TicTacToe
                    socket={socket}
                    roomCode={roomCode || "arcade"}
                    userName={userName}
                    userId={userId}
                    activeMatch={activeMatch?.gameType === "tictactoe" ? activeMatch : null}
                  />
                )}
                {selectedGameId === "sudoku" && (
                  <SudokuGame
                    socket={socket}
                    roomCode={roomCode || "arcade"}
                    userName={userName}
                    userId={userId}
                    activeMatch={activeMatch?.gameType === "sudoku" ? activeMatch : null}
                  />
                )}
                {selectedGameId === "snake" && (
                  <SnakeGame
                    socket={socket}
                    roomCode={roomCode || "arcade"}
                    userName={userName}
                    userId={userId}
                    activeMatch={activeMatch?.gameType === "snake" ? activeMatch : null}
                  />
                )}
                {selectedGameId === "tetris" && (
                  <TetrisGame
                    socket={socket}
                    roomCode={roomCode || "arcade"}
                    userName={userName}
                    userId={userId}
                    activeMatch={activeMatch?.gameType === "tetris" ? activeMatch : null}
                  />
                )}
                {selectedGameId === "connectfour" && (
                  <ConnectFour
                    socket={socket}
                    roomCode={roomCode || "arcade"}
                    userName={userName}
                    userId={userId}
                    activeMatch={activeMatch?.gameType === "connectfour" ? activeMatch : null}
                  />
                )}
                {selectedGameId === "minesweeper" && (
                  <MinesweeperGame
                    socket={socket}
                    roomCode={roomCode || "arcade"}
                    userName={userName}
                    userId={userId}
                    activeMatch={activeMatch?.gameType === "minesweeper" ? activeMatch : null}
                  />
                )}
                {selectedGameId === "game2048" && <Game2048 />}
                {selectedGameId === "memory" && <MemoryMatch />}
                {selectedGameId === "breakout" && <BreakoutGame />}
                {selectedGameId === "neonecho" && <NeonEcho />}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
