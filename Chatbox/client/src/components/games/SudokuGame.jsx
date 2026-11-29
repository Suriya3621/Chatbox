import { useState, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FiRefreshCw,
  FiEdit3,
  FiTrash2,
  FiHelpCircle,
  FiUsers,
  FiUser,
} from "react-icons/fi";
import { soundFx } from "../../utils/soundEffects";
import { loadBest, saveBest } from "../../utils/arcadeStorage";

// Level 1-10 Configuration for Sudoku
export const SUDOKU_LEVELS = {
  1: { level: 1, name: "Novice", clues: 52, desc: "52 Given clues (Gentle)" },
  2: { level: 2, name: "Beginner", clues: 48, desc: "48 Given clues" },
  3: { level: 3, name: "Easy", clues: 44, desc: "44 Given clues" },
  4: { level: 4, name: "Casual", clues: 40, desc: "40 Given clues" },
  5: { level: 5, name: "Medium", clues: 36, desc: "36 Given clues (Standard)" },
  6: { level: 6, name: "Tricky", clues: 33, desc: "33 Given clues" },
  7: { level: 7, name: "Hard", clues: 30, desc: "30 Given clues" },
  8: { level: 8, name: "Expert", clues: 27, desc: "27 Given clues" },
  9: { level: 9, name: "Master", clues: 24, desc: "24 Given clues" },
  10: { level: 10, name: "Diabolical", clues: 22, desc: "22 Given clues (Extreme Logic)" },
};

const MASTER_SOLUTIONS = [
  [
    [5, 3, 4, 6, 7, 8, 9, 1, 2],
    [6, 7, 2, 1, 9, 5, 3, 4, 8],
    [1, 9, 8, 3, 4, 2, 5, 6, 7],
    [8, 5, 9, 7, 6, 1, 4, 2, 3],
    [4, 2, 6, 8, 5, 3, 7, 9, 1],
    [7, 1, 3, 9, 2, 4, 8, 5, 6],
    [9, 6, 1, 5, 3, 7, 2, 8, 4],
    [2, 8, 7, 4, 1, 9, 6, 3, 5],
    [3, 4, 5, 2, 8, 6, 1, 7, 9],
  ],
  [
    [5, 8, 1, 6, 7, 2, 4, 3, 9],
    [7, 9, 2, 8, 4, 3, 6, 5, 1],
    [3, 6, 4, 5, 9, 1, 7, 8, 2],
    [4, 3, 8, 9, 5, 7, 2, 1, 6],
    [2, 5, 6, 1, 8, 4, 9, 7, 3],
    [1, 7, 9, 3, 2, 6, 8, 4, 5],
    [8, 4, 5, 2, 1, 9, 3, 6, 7],
    [9, 1, 3, 7, 6, 8, 5, 2, 4],
    [6, 2, 7, 4, 3, 5, 1, 9, 8],
  ],
  [
    [8, 1, 2, 7, 5, 3, 6, 4, 9],
    [9, 4, 3, 6, 8, 2, 1, 7, 5],
    [6, 7, 5, 4, 9, 1, 2, 8, 3],
    [1, 5, 4, 2, 3, 7, 8, 9, 6],
    [3, 6, 9, 8, 4, 5, 7, 2, 1],
    [2, 8, 7, 1, 6, 9, 5, 3, 4],
    [5, 2, 1, 9, 7, 4, 3, 6, 8],
    [4, 3, 8, 5, 2, 6, 9, 1, 7],
    [7, 9, 6, 3, 1, 8, 4, 5, 2],
  ],
];

function generateSudokuLevel(levelNum) {
  const cfg = SUDOKU_LEVELS[levelNum] || SUDOKU_LEVELS[5];
  const solBase = MASTER_SOLUTIONS[Math.floor(Math.random() * MASTER_SOLUTIONS.length)];

  // Clone solution
  const solution = solBase.map((r) => [...r]);
  const puzzle = solBase.map((r) => [...r]);

  // Remove 81 - clues cells
  const cellsToRemove = 81 - cfg.clues;
  const positions = [];
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      positions.push([r, c]);
    }
  }

  // Shuffle positions
  for (let i = positions.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [positions[i], positions[j]] = [positions[j], positions[i]];
  }

  for (let i = 0; i < cellsToRemove; i++) {
    const [r, c] = positions[i];
    puzzle[r][c] = 0;
  }

  return { puzzle, solution };
}

export default function SudokuGame({ socket, roomCode, userName, userId, activeMatch }) {
  const [level, setLevel] = useState(3);
  const [mode, setMode] = useState(activeMatch ? "match" : "solo"); // "solo" | "room" | "match"
  const [seconds, setSeconds] = useState(0);
  const [bestTime, setBestTime] = useState(() => loadBest("sudoku_time_3", 0));

  const [initialData] = useState(() => generateSudokuLevel(3));
  const [initialBoard, setInitialBoard] = useState(() => initialData.puzzle.map((row) => [...row]));
  const [currentBoard, setCurrentBoard] = useState(() => initialData.puzzle.map((row) => [...row]));
  const [solution, setSolution] = useState(() => initialData.solution.map((row) => [...row]));
  const [notes, setNotes] = useState(() =>
    Array(9).fill(null).map(() => Array(9).fill(null).map(() => new Set()))
  );
  const [selectedCell, setSelectedCell] = useState(null); // { r, c }
  const [isNotesMode, setIsNotesMode] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [isSolved, setIsSolved] = useState(false);
  const [opponentProgress, setOpponentProgress] = useState(0);

  // Sync state over socket in room/match mode (100% In-Memory)
  useEffect(() => {
    if (!socket || mode === "solo") return;

    socket.emit("get_game_state", { roomCode, gameType: "sudoku" }, (res) => {
      if (res?.status === "ok" && res?.state) {
        if (res.state.initialBoard) setInitialBoard(res.state.initialBoard);
        if (res.state.currentBoard && mode !== "match") setCurrentBoard(res.state.currentBoard);
        if (res.state.solution) setSolution(res.state.solution);
      }
    });

    const handleUpdate = (data) => {
      if (data.gameType !== "sudoku") return;
      if (mode === "match" && data.userId !== userId) {
        // Track opponent's progress in duel
        if (data.payload?.progress !== undefined) {
          setOpponentProgress(data.payload.progress);
        }
      } else if (mode === "room") {
        // Co-op mode: boards sync together
        if (data.state?.currentBoard) setCurrentBoard(data.state.currentBoard);
        if (data.state?.mistakes !== undefined) setMistakes(data.state.mistakes);
        if (data.state?.isSolved !== undefined) setIsSolved(data.state.isSolved);
      }
    };

    socket.on("game_update", handleUpdate);
    return () => socket.off("game_update", handleUpdate);
  }, [socket, roomCode, mode, userId]);

  // Live timer
  useEffect(() => {
    if (isSolved) return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [isSolved]);

  const loadPuzzle = useCallback(
    (targetLevel) => {
      const lvlNum = Number(targetLevel) || 3;
      const generated = generateSudokuLevel(lvlNum);

      const freshInitial = generated.puzzle.map((r) => [...r]);
      const freshCurrent = generated.puzzle.map((r) => [...r]);
      const freshSolution = generated.solution.map((r) => [...r]);
      const freshNotes = Array(9).fill(null).map(() => Array(9).fill(null).map(() => new Set()));

      setLevel(lvlNum);
      setInitialBoard(freshInitial);
      setCurrentBoard(freshCurrent);
      setSolution(freshSolution);
      setNotes(freshNotes);
      setSelectedCell(null);
      setMistakes(0);
      setIsSolved(false);
      setSeconds(0);
      setBestTime(loadBest(`sudoku_time_${lvlNum}`, 0));

      if (mode !== "solo" && socket) {
        socket.emit("game_action", {
          roomCode,
          gameType: "sudoku",
          action: "new_game",
          state: {
            initialBoard: freshInitial,
            currentBoard: freshCurrent,
            solution: freshSolution,
            mistakes: 0,
            isSolved: false,
          },
          userId,
          userName,
        });
      }
    },
    [mode, socket, roomCode, userId, userName]
  );

  const checkSolved = useCallback(
    (b) => {
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          if (b[r][c] === 0 || b[r][c] !== solution[r][c]) {
            return false;
          }
        }
      }
      return true;
    },
    [solution]
  );

  // Compute percentage filled
  const myProgress = useMemo(() => {
    let filled = 0;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (currentBoard[r][c] !== 0) filled++;
      }
    }
    return Math.round((filled / 81) * 100);
  }, [currentBoard]);

  // Frequency of remaining digits 1-9
  const digitCounts = useMemo(() => {
    const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 };
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const val = currentBoard[r][c];
        if (val >= 1 && val <= 9) counts[val]++;
      }
    }
    return counts;
  }, [currentBoard]);

  const handleInputNumber = useCallback(
    (num) => {
      if (!selectedCell || isSolved) return;
      const { r, c } = selectedCell;
      if (initialBoard[r][c] !== 0) return;

      if (isNotesMode) {
        const newNotes = notes.map((row) => row.map((s) => new Set(s)));
        const cellNotes = newNotes[r][c];
        if (cellNotes.has(num)) cellNotes.delete(num);
        else cellNotes.add(num);
        setNotes(newNotes);
        return;
      }

      const newBoard = currentBoard.map((row) => [...row]);
      newBoard[r][c] = num;

      let newMistakes = mistakes;
      if (solution[r] && solution[r][c] !== num) {
        newMistakes = mistakes + 1;
        setMistakes(newMistakes);
        soundFx.playCheck();
      } else {
        soundFx.playMove();
      }

      const solved = checkSolved(newBoard);
      setIsSolved(solved);
      setCurrentBoard(newBoard);

      if (solved) {
        soundFx.playWin();
        if (!bestTime || seconds < bestTime) {
          setBestTime(seconds);
          saveBest(`sudoku_time_${level}`, seconds);
        }
      }

      if (mode !== "solo" && socket) {
        socket.emit("game_action", {
          roomCode,
          gameType: "sudoku",
          action: "input",
          payload: { progress: myProgress },
          state: {
            currentBoard: newBoard,
            mistakes: newMistakes,
            isSolved: solved,
          },
          userId,
          userName,
        });
      }
    },
    [
      selectedCell,
      isSolved,
      initialBoard,
      isNotesMode,
      notes,
      currentBoard,
      mistakes,
      solution,
      checkSolved,
      myProgress,
      mode,
      socket,
      roomCode,
      userId,
      userName,
      bestTime,
      seconds,
      level,
    ]
  );

  const handleErase = useCallback(() => {
    if (!selectedCell || isSolved) return;
    const { r, c } = selectedCell;
    if (initialBoard[r][c] !== 0) return;

    const newBoard = currentBoard.map((row) => [...row]);
    newBoard[r][c] = 0;
    setCurrentBoard(newBoard);

    const newNotes = notes.map((row) => row.map((s) => new Set(s)));
    newNotes[r][c].clear();
    setNotes(newNotes);
  }, [selectedCell, isSolved, initialBoard, currentBoard, notes]);

  const handleHint = () => {
    if (!selectedCell || isSolved) return;
    const { r, c } = selectedCell;
    if (initialBoard[r][c] !== 0) return;

    const correct = solution[r][c];
    const newBoard = currentBoard.map((row) => [...row]);
    newBoard[r][c] = correct;
    setCurrentBoard(newBoard);

    const solved = checkSolved(newBoard);
    setIsSolved(solved);
    soundFx.playMove();
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (["1", "2", "3", "4", "5", "6", "7", "8", "9"].includes(e.key)) {
        handleInputNumber(parseInt(e.key, 10));
      } else if (e.key === "Backspace" || e.key === "Delete") {
        handleErase();
      } else if (e.key === "ArrowUp" && selectedCell && selectedCell.r > 0) {
        setSelectedCell((prev) => ({ ...prev, r: prev.r - 1 }));
      } else if (e.key === "ArrowDown" && selectedCell && selectedCell.r < 8) {
        setSelectedCell((prev) => ({ ...prev, r: prev.r + 1 }));
      } else if (e.key === "ArrowLeft" && selectedCell && selectedCell.c > 0) {
        setSelectedCell((prev) => ({ ...prev, c: prev.c - 1 }));
      } else if (e.key === "ArrowRight" && selectedCell && selectedCell.c < 8) {
        setSelectedCell((prev) => ({ ...prev, c: prev.c + 1 }));
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedCell, handleInputNumber, handleErase]);

  const selectedValue = selectedCell ? currentBoard[selectedCell.r][selectedCell.c] : null;

  return (
    <div className="flex flex-col items-center w-full max-w-xl 2xl:max-w-2xl mx-auto px-2 sm:px-4 py-2 select-none">
      {/* Mode & Difficulty */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 w-full mb-2.5">
        <div className="flex items-center gap-1.5 p-1 bg-white/[0.06] border border-white/10 rounded-xl shrink-0">
          <button
            type="button"
            onClick={() => setMode("solo")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              mode === "solo"
                ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-600/30"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <FiUser className="w-3.5 h-3.5" />
            <span>Solo</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("room")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              mode === "room" || mode === "match"
                ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-600/30"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <FiUsers className="w-3.5 h-3.5" />
            <span>{activeMatch ? "Duel Match" : "Room Co-op"}</span>
          </button>
        </div>

        {/* Level 1-10 Selector */}
        <div className="flex items-center gap-1.5 p-1 bg-white/[0.06] border border-white/10 rounded-xl overflow-x-auto max-w-full">
          <span className="hidden md:inline text-[11px] font-semibold text-slate-400 px-1 shrink-0">
            Lvl {level} ({SUDOKU_LEVELS[level]?.clues || 36} clues):
          </span>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => loadPuzzle(lvl)}
                className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center shrink-0 ${
                  level === lvl
                    ? "bg-gradient-to-tr from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-500/40 ring-1 ring-violet-400/50 scale-105"
                    : "text-slate-400 hover:text-white hover:bg-white/10"
                }`}
                title={`Level ${lvl} (${SUDOKU_LEVELS[lvl]?.label} - ${SUDOKU_LEVELS[lvl]?.clues} clues)`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Duel progress bar (if in match) */}
      {mode === "match" && (
        <div className="w-full max-w-[min(94vw,400px)] sm:max-w-[440px] mb-2 px-3 py-2 bg-slate-900/80 rounded-2xl border border-violet-500/30">
          <div className="flex justify-between text-xs font-bold text-slate-300 mb-1">
            <span>You: {myProgress}%</span>
            <span>Opponent: {opponentProgress}%</span>
          </div>
          <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden flex">
            <div
              className="bg-gradient-to-r from-violet-500 to-fuchsia-500 h-full transition-all duration-300"
              style={{ width: `${myProgress}%` }}
            />
          </div>
        </div>
      )}

      {/* FIXED 9x9 MODERN SUDOKU BOARD */}
      <div className="relative p-2 sm:p-3 rounded-3xl bg-slate-900/95 border-2 border-violet-500/40 shadow-[0_16px_48px_0_rgba(0,0,0,0.6)] flex items-center justify-center select-none touch-manipulation">
        <div
          className="grid grid-cols-9 grid-rows-9 rounded-2xl overflow-hidden border-2 border-slate-700/80 shadow-inner"
          style={{
            width: "clamp(260px, min(86vw, 48dvh), 420px)",
            height: "clamp(260px, min(86vw, 48dvh), 420px)",
          }}
        >
          {currentBoard.map((row, r) =>
            row.map((val, c) => {
              const isInitial = initialBoard[r][c] !== 0;
              const isSelected = selectedCell && selectedCell.r === r && selectedCell.c === c;
              const isSameRowOrCol = selectedCell && (selectedCell.r === r || selectedCell.c === c);
              const isSameBox =
                selectedCell &&
                Math.floor(selectedCell.r / 3) === Math.floor(r / 3) &&
                Math.floor(selectedCell.c / 3) === Math.floor(c / 3);
              const isSameValue = val !== 0 && selectedValue && val === selectedValue;
              const isWrong = val !== 0 && !isInitial && solution[r][c] !== val;

              // 3x3 block borders
              const borderRight =
                (c + 1) % 3 === 0 && c < 8 ? "border-r-[2.5px] border-r-violet-400/60" : "border-r border-slate-800";
              const borderBottom =
                (r + 1) % 3 === 0 && r < 8 ? "border-b-[2.5px] border-b-violet-400/60" : "border-b border-slate-800";

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => setSelectedCell({ r, c })}
                  className={`relative flex items-center justify-center font-bold text-sm sm:text-base md:text-lg transition-colors cursor-pointer aspect-square ${borderRight} ${borderBottom} ${
                    isSelected
                      ? "bg-violet-600 text-white z-20 ring-2 ring-violet-300 shadow-md"
                      : isSameValue
                      ? "bg-violet-500/35 text-violet-100"
                      : isSameRowOrCol || isSameBox
                      ? "bg-white/[0.04]"
                      : "bg-slate-900/60"
                  } ${isWrong ? "text-red-400 bg-red-500/25" : ""}`}
                >
                  {val !== 0 ? (
                    <span
                      className={
                        isInitial
                          ? "text-slate-100 font-black"
                          : isWrong
                          ? "text-red-400 font-extrabold"
                          : "text-violet-300 font-bold"
                      }
                    >
                      {val}
                    </span>
                  ) : (
                    notes[r][c].size > 0 && (
                      <div className="grid grid-cols-3 grid-rows-3 w-full h-full p-0.5 text-[7px] text-slate-400/90 leading-none pointer-events-none">
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                          <span key={n} className="flex items-center justify-center">
                            {notes[r][c].has(n) ? n : ""}
                          </span>
                        ))}
                      </div>
                    )
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Controls & Tools */}
      <div
        className="grid grid-cols-4 gap-2 w-full mt-3 select-none touch-manipulation"
        style={{ width: "clamp(260px, min(86vw, 48dvh), 420px)" }}
      >
        <button
          type="button"
          onClick={() => setIsNotesMode((n) => !n)}
          className={`flex flex-col items-center justify-center py-2 rounded-2xl text-xs font-bold transition-all cursor-pointer border ${
            isNotesMode
              ? "bg-violet-600 border-violet-400 text-white shadow-lg shadow-violet-600/30"
              : "bg-slate-900/80 hover:bg-slate-800 border-white/10 text-slate-300"
          }`}
        >
          <FiEdit3 className="w-4 h-4 mb-0.5" />
          <span>Notes {isNotesMode ? "ON" : "OFF"}</span>
        </button>

        <button
          type="button"
          onClick={handleErase}
          className="flex flex-col items-center justify-center py-2 rounded-2xl bg-slate-900/80 hover:bg-slate-800 border border-white/10 text-slate-300 hover:text-white text-xs font-bold transition-all cursor-pointer active:scale-95"
        >
          <FiTrash2 className="w-4 h-4 mb-0.5 text-red-400" />
          <span>Erase</span>
        </button>

        <button
          type="button"
          onClick={handleHint}
          className="flex flex-col items-center justify-center py-2 rounded-2xl bg-slate-900/80 hover:bg-slate-800 border border-white/10 text-slate-300 hover:text-white text-xs font-bold transition-all cursor-pointer active:scale-95"
        >
          <FiHelpCircle className="w-4 h-4 mb-0.5 text-amber-400" />
          <span>Hint</span>
        </button>

        <button
          type="button"
          onClick={() => loadPuzzle(level)}
          className="flex flex-col items-center justify-center py-2 rounded-2xl bg-slate-900/80 hover:bg-slate-800 border border-white/10 text-slate-300 hover:text-white text-xs font-bold transition-all cursor-pointer active:scale-95"
        >
          <FiRefreshCw className="w-4 h-4 mb-0.5 text-cyan-400" />
          <span>New Game</span>
        </button>
      </div>

      {/* Number Pad (1-9) with remaining frequency counter */}
      <div
        className="grid grid-cols-9 gap-1 sm:gap-1.5 w-full mt-2.5 select-none touch-manipulation"
        style={{ width: "clamp(260px, min(86vw, 48dvh), 420px)" }}
      >
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => {
          const isDone = digitCounts[num] >= 9;
          return (
            <button
              key={num}
              type="button"
              onClick={() => handleInputNumber(num)}
              disabled={isDone}
              className={`py-2 sm:py-2.5 rounded-xl font-black text-sm sm:text-base transition-all cursor-pointer border flex flex-col items-center justify-center ${
                isDone
                  ? "bg-slate-800/30 text-slate-600 border-transparent cursor-not-allowed"
                  : "bg-white/[0.08] hover:bg-violet-600 active:scale-90 text-white border-white/10 hover:border-violet-400 shadow-sm"
              }`}
            >
              <span>{num}</span>
              <span className="text-[8px] font-normal opacity-60">
                {Math.max(0, 9 - digitCounts[num])}
              </span>
            </button>
          );
        })}
      </div>

      {/* Solved celebration */}
      <AnimatePresence>
        {isSolved && (
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-[min(94vw,400px)] mt-3 p-3 rounded-2xl bg-emerald-500/20 border-2 border-emerald-400/50 text-center text-emerald-300 font-bold text-sm shadow-xl"
          >
            🎉 Congratulations! Sudoku Solved!
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
