import {
  GiChessKnight,
  GiTicTacToe,
  GiSnake,
  GiLandMine,
  GiBrain,
  GiSoundWaves,
  GiCrossedSwords,
} from "react-icons/gi";
import { IoGameController } from "react-icons/io5";

// High-Definition Vector SVG for Sudoku 9-Grid with Digits
export function SudokuIcon({ className = "w-5 h-5", ...props }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      {...props}
    >
      <rect
        x="2"
        y="2"
        width="20"
        height="20"
        rx="3"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <line x1="8.6" y1="2" x2="8.6" y2="22" stroke="currentColor" strokeWidth="1.2" opacity="0.6" />
      <line x1="15.3" y1="2" x2="15.3" y2="22" stroke="currentColor" strokeWidth="1.2" opacity="0.6" />
      <line x1="2" y1="8.6" x2="22" y2="8.6" stroke="currentColor" strokeWidth="1.2" opacity="0.6" />
      <line x1="2" y1="15.3" x2="22" y2="15.3" stroke="currentColor" strokeWidth="1.2" opacity="0.6" />
      <text x="5.3" y="7" fontSize="5" fontWeight="900" textAnchor="middle" fill="currentColor" fontFamily="monospace">
        3
      </text>
      <text x="12" y="13.7" fontSize="5" fontWeight="900" textAnchor="middle" fill="currentColor" fontFamily="monospace">
        9
      </text>
      <text x="18.7" y="20.3" fontSize="5" fontWeight="900" textAnchor="middle" fill="currentColor" fontFamily="monospace">
        7
      </text>
    </svg>
  );
}

// High-Definition Vector SVG for Tetris Multi-Block Falling Tetromino
export function TetrisIcon({ className = "w-5 h-5", ...props }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      {...props}
    >
      {/* T-tetromino top row */}
      <rect x="2.5" y="4" width="5.5" height="5.5" rx="1.2" />
      <rect x="9.25" y="4" width="5.5" height="5.5" rx="1.2" />
      <rect x="16" y="4" width="5.5" height="5.5" rx="1.2" />
      {/* Center stems */}
      <rect x="9.25" y="10.75" width="5.5" height="5.5" rx="1.2" />
      <rect x="9.25" y="17.5" width="5.5" height="5.5" rx="1.2" opacity="0.4" />
    </svg>
  );
}

// High-Definition Vector SVG for Connect 4 Matrix with Alignment Discs
export function ConnectFourIcon({ className = "w-5 h-5", ...props }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      {...props}
    >
      <rect
        x="2"
        y="2"
        width="20"
        height="20"
        rx="3.5"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      {/* 4 Diagonal Winning Discs */}
      <circle cx="6" cy="6" r="2.2" fill="currentColor" />
      <circle cx="10" cy="10" r="2.2" fill="currentColor" />
      <circle cx="14" cy="14" r="2.2" fill="currentColor" />
      <circle cx="18" cy="18" r="2.2" fill="currentColor" />
      {/* Counter chips */}
      <circle cx="18" cy="6" r="1.8" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="6" cy="18" r="1.8" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="14" cy="6" r="1.5" stroke="currentColor" strokeWidth="1" opacity="0.5" />
      <circle cx="6" cy="14" r="1.5" stroke="currentColor" strokeWidth="1" opacity="0.5" />
    </svg>
  );
}

// High-Definition Vector SVG for 2048 Tile Matrix
export function Game2048Icon({ className = "w-5 h-5", ...props }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      {...props}
    >
      <rect
        x="2"
        y="2"
        width="20"
        height="20"
        rx="3.5"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <rect x="4" y="4" width="7" height="7" rx="1.5" fill="currentColor" opacity="0.85" />
      <rect x="13" y="4" width="7" height="7" rx="1.5" fill="currentColor" opacity="0.5" />
      <rect x="4" y="13" width="7" height="7" rx="1.5" fill="currentColor" opacity="0.5" />
      <rect x="13" y="13" width="7" height="7" rx="1.5" fill="currentColor" />
      <text
        x="16.5"
        y="18.2"
        fontSize="4.2"
        fontWeight="900"
        textAnchor="middle"
        fill="#0f172a"
        fontFamily="sans-serif"
      >
        2K
      </text>
    </svg>
  );
}

// High-Definition Vector SVG for Breakout Bricks, Paddle & Ball
export function BreakoutIcon({ className = "w-5 h-5", ...props }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      {...props}
    >
      {/* Bricks Row 1 */}
      <rect x="2.5" y="3" width="5.5" height="2.5" rx="0.8" fill="currentColor" />
      <rect x="9.25" y="3" width="5.5" height="2.5" rx="0.8" fill="currentColor" opacity="0.75" />
      <rect x="16" y="3" width="5.5" height="2.5" rx="0.8" fill="currentColor" />
      {/* Bricks Row 2 */}
      <rect x="2.5" y="7" width="5.5" height="2.5" rx="0.8" fill="currentColor" opacity="0.6" />
      <rect x="9.25" y="7" width="5.5" height="2.5" rx="0.8" fill="currentColor" />
      <rect x="16" y="7" width="5.5" height="2.5" rx="0.8" fill="currentColor" opacity="0.6" />
      {/* Bouncing Ball */}
      <circle cx="12" cy="13.5" r="1.8" fill="currentColor" />
      {/* Paddle */}
      <rect x="6.5" y="18.5" width="11" height="2.5" rx="1.2" fill="currentColor" />
    </svg>
  );
}

// Main GameIcon Dispatcher
export function GameIcon({ id, className = "w-5 h-5", ...props }) {
  switch (id) {
    case "chess":
      return <GiChessKnight className={className} {...props} />;
    case "tictactoe":
      return <GiTicTacToe className={className} {...props} />;
    case "sudoku":
      return <SudokuIcon className={className} {...props} />;
    case "snake":
      return <GiSnake className={className} {...props} />;
    case "tetris":
      return <TetrisIcon className={className} {...props} />;
    case "connectfour":
      return <ConnectFourIcon className={className} {...props} />;
    case "minesweeper":
      return <GiLandMine className={className} {...props} />;
    case "game2048":
      return <Game2048Icon className={className} {...props} />;
    case "memory":
      return <GiBrain className={className} {...props} />;
    case "breakout":
      return <BreakoutIcon className={className} {...props} />;
    case "neonecho":
      return <GiSoundWaves className={className} {...props} />;
    case "arcade":
      return <IoGameController className={className} {...props} />;
    case "challenge":
    case "duel":
      return <GiCrossedSwords className={className} {...props} />;
    default:
      return <IoGameController className={className} {...props} />;
  }
}

export {
  GiChessKnight as ChessIcon,
  GiTicTacToe as TicTacToeIcon,
  GiSnake as SnakeIcon,
  GiLandMine as MinesweeperIcon,
  GiBrain as MemoryMatchIcon,
  GiSoundWaves as NeonEchoIcon,
  GiCrossedSwords as DuelSwordsIcon,
  IoGameController as ArcadeGamepadIcon,
};
