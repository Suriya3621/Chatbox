import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FiUsers,
  FiCheck,
  FiX,
  FiPlus,
} from "react-icons/fi";
import { GameIcon, DuelSwordsIcon } from "./GameIcons";
import { soundFx } from "../../utils/soundEffects";

export default function ChallengeManager({
  socket,
  roomCode,
  userName,
  userId,
  activeUsers = [],
  onMatchStarted,
  currentGameType = "chess",
}) {
  const [challenges, setChallenges] = useState([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedTargetUser, setSelectedTargetUser] = useState("open"); // "open" | userId
  const [selectedGameType, setSelectedGameType] = useState(currentGameType || "chess");

  // Keep selected game type in sync with current active tab
  useEffect(() => {
    if (currentGameType) setSelectedGameType(currentGameType);
  }, [currentGameType]);

  // Fetch pending challenges on mount
  useEffect(() => {
    if (!socket || !roomCode) return;

    socket.emit("get_challenges", { roomCode }, (res) => {
      if (res?.status === "ok" && Array.isArray(res.challenges)) {
        setChallenges(res.challenges);
      }
    });

    const handleChallengeReceived = (chal) => {
      setChallenges((prev) => {
        if (prev.some((c) => c.id === chal.id)) return prev;
        return [chal, ...prev];
      });
      soundFx.playChallenge();
    };

    const handleChallengeAccepted = ({ challenge, match }) => {
      setChallenges((prev) => prev.filter((c) => c.id !== challenge.id));
      if (onMatchStarted) {
        onMatchStarted(match);
      }
      soundFx.playWin();
    };

    const handleChallengeDeclined = ({ challengeId }) => {
      setChallenges((prev) => prev.filter((c) => c.id !== challengeId));
    };

    const handleChallengeCancelled = ({ challengeId }) => {
      setChallenges((prev) => prev.filter((c) => c.id !== challengeId));
    };

    socket.on("challenge_received", handleChallengeReceived);
    socket.on("challenge_accepted", handleChallengeAccepted);
    socket.on("challenge_declined", handleChallengeDeclined);
    socket.on("challenge_cancelled", handleChallengeCancelled);

    return () => {
      socket.off("challenge_received", handleChallengeReceived);
      socket.off("challenge_accepted", handleChallengeAccepted);
      socket.off("challenge_declined", handleChallengeDeclined);
      socket.off("challenge_cancelled", handleChallengeCancelled);
    };
  }, [socket, roomCode, onMatchStarted]);

  const handleSendChallenge = () => {
    if (!socket || !roomCode) return;

    let targetId = null;
    let targetName = "Anyone in room";

    if (selectedTargetUser !== "open") {
      const found = activeUsers.find((u) => String(u.userId) === String(selectedTargetUser));
      if (found) {
        targetId = found.userId;
        targetName = found.userName;
      }
    }

    socket.emit(
      "create_challenge",
      {
        roomCode,
        fromUserId: userId,
        fromUserName: userName,
        toUserId: targetId,
        toUserName: targetName,
        gameType: selectedGameType,
      },
      (res) => {
        if (res?.status === "ok") {
          setShowCreateModal(false);
          soundFx.playMove();
        }
      }
    );
  };

  const handleAccept = (chal) => {
    if (!socket || !roomCode) return;
    socket.emit(
      "accept_challenge",
      {
        roomCode,
        challengeId: chal.id,
        acceptedByUserId: userId,
        acceptedByUserName: userName,
      },
      (res) => {
        if (res?.status === "ok" && onMatchStarted) {
          onMatchStarted(res.match);
        }
      }
    );
  };

  const handleDecline = (chal) => {
    if (!socket || !roomCode) return;
    socket.emit("decline_challenge", {
      roomCode,
      challengeId: chal.id,
      declinedByName: userName,
    });
    setChallenges((prev) => prev.filter((c) => c.id !== chal.id));
  };

  const handleCancel = (chal) => {
    if (!socket || !roomCode) return;
    socket.emit("cancel_challenge", {
      roomCode,
      challengeId: chal.id,
    });
    setChallenges((prev) => prev.filter((c) => c.id !== chal.id));
  };

  // Filter other users in the room
  const otherUsers = activeUsers.filter((u) => u.userId !== userId);

  return (
    <div className="w-full max-w-2xl 2xl:max-w-4xl mx-auto mb-3">
      {/* Pending Challenges Notification Banner Cards */}
      <AnimatePresence>
        {challenges.map((chal) => {
          const isFromMe = chal.fromUserId === userId;
          const isForMe = !chal.toUserId || chal.toUserId === userId;
          const gameTitle =
            chal.gameType === "chess"
              ? "Chess"
              : chal.gameType === "tictactoe"
              ? "Tic-Tac-Toe"
              : chal.gameType === "sudoku"
              ? "Sudoku Duel"
              : chal.gameType === "connectfour"
              ? "Connect 4"
              : chal.gameType === "snake"
              ? "Snake Race"
              : chal.gameType === "minesweeper"
              ? "Minesweeper"
              : "Tetris Duel";

          return (
            <motion.div
              key={chal.id}
              initial={{ opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.98 }}
              className="relative mb-2.5 p-3 sm:p-3.5 rounded-2xl bg-gradient-to-r from-violet-950/90 via-indigo-950/90 to-purple-950/90 border-2 border-violet-500/40 shadow-xl shadow-violet-950/50 backdrop-blur-xl flex flex-wrap items-center justify-between gap-3 overflow-hidden"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-violet-600/30 border border-violet-400/40 flex items-center justify-center flex-shrink-0 text-violet-300 animate-pulse">
                  <DuelSwordsIcon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-white text-xs sm:text-sm">
                      {isFromMe ? "You" : chal.fromUserName}
                    </span>
                    <span className="text-slate-400 text-xs">challenged</span>
                    <span className="font-bold text-violet-300 text-xs sm:text-sm">
                      {isFromMe
                        ? chal.toUserName
                        : chal.toUserId
                        ? "You"
                        : "Anyone"}
                    </span>
                    <span className="text-slate-400 text-xs">to</span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-violet-500/25 border border-violet-400/30 text-violet-200">
                      <GameIcon id={chal.gameType} className="w-3.5 h-3.5" />
                      <span>{gameTitle}</span>
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-500 block mt-0.5">
                    Live Room Match • Real-Time Duel
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 flex-shrink-0 ml-auto">
                {isFromMe ? (
                  <button
                    type="button"
                    onClick={() => handleCancel(chal)}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/[0.08] hover:bg-red-500/20 text-slate-300 hover:text-red-300 border border-white/10 text-xs font-semibold transition-all cursor-pointer"
                  >
                    <FiX className="w-3.5 h-3.5" />
                    <span>Cancel</span>
                  </button>
                ) : isForMe ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleAccept(chal)}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-bold text-xs shadow-lg shadow-emerald-500/25 active:scale-95 transition-all cursor-pointer"
                    >
                      <FiCheck className="w-4 h-4" />
                      <span>Accept Match</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecline(chal)}
                      className="p-1.5 rounded-xl bg-white/[0.06] hover:bg-white/15 text-slate-400 hover:text-white transition-all cursor-pointer"
                      title="Decline"
                    >
                      <FiX className="w-4 h-4" />
                    </button>
                  </>
                ) : null}
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>

      {/* Challenge Creator Bar */}
      <div className="flex items-center justify-between p-2.5 sm:p-3 rounded-2xl bg-slate-900/60 border border-white/10 backdrop-blur-xl">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-violet-600/20 border border-violet-500/30 flex items-center justify-center flex-shrink-0 text-violet-300">
            <DuelSwordsIcon className="w-4 h-4" />
          </div>
          <div className="truncate">
            <span className="text-xs sm:text-sm font-bold text-white block truncate">
              Room Challenge Arena
            </span>
            <span className="text-[11px] text-slate-400 hidden sm:inline">
              Play real-time matched duels with your room mates
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white text-xs sm:text-sm font-bold shadow-md shadow-violet-600/30 active:scale-95 transition-all cursor-pointer flex-shrink-0"
        >
          <FiPlus className="w-4 h-4" />
          <span>Challenge Player</span>
        </button>
      </div>

      {/* Challenge Creation Modal */}
      <AnimatePresence>
        {showCreateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="w-full max-w-md bg-slate-900 border border-violet-500/30 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-violet-600/20 border border-violet-500/30 flex items-center justify-center text-violet-300">
                    <DuelSwordsIcon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">Create Challenge</h3>
                    <p className="text-xs text-slate-400">Invite a room mate to a duel</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-white/10"
                >
                  <FiX className="w-4 h-4" />
                </button>
              </div>

              {/* Game selection */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider block">
                  Select Game
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "chess", label: "Chess", color: "text-amber-400" },
                    { id: "tictactoe", label: "Tic-Tac-Toe", color: "text-rose-400" },
                    { id: "sudoku", label: "Sudoku Duel", color: "text-violet-400" },
                    { id: "snake", label: "Snake Race", color: "text-emerald-400" },
                    { id: "tetris", label: "Tetris Duel", color: "text-cyan-400" },
                    { id: "connectfour", label: "Connect 4", color: "text-blue-400" },
                    { id: "minesweeper", label: "Minesweeper", color: "text-amber-400" },
                  ].map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setSelectedGameType(g.id)}
                      className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                        selectedGameType === g.id
                          ? "bg-violet-600 text-white border-violet-400 shadow-lg shadow-violet-600/30"
                          : "bg-white/[0.04] text-slate-400 border-white/10 hover:text-white"
                      }`}
                    >
                      <GameIcon
                        id={g.id}
                        className={`w-5 h-5 ${selectedGameType === g.id ? "text-white" : g.color}`}
                      />
                      <span>{g.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Opponent Selection */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider block">
                  Select Opponent
                </label>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  <label
                    onClick={() => setSelectedTargetUser("open")}
                    className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition-all ${
                      selectedTargetUser === "open"
                        ? "bg-violet-600/20 border-violet-400 text-white"
                        : "bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/[0.06]"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <FiUsers className="w-4 h-4 text-emerald-400" />
                      <span className="text-xs font-bold">Open Challenge (Anyone in room)</span>
                    </div>
                    {selectedTargetUser === "open" && <FiCheck className="w-4 h-4 text-violet-400" />}
                  </label>

                  {otherUsers.map((u) => (
                    <label
                      key={u.userId}
                      onClick={() => setSelectedTargetUser(u.userId)}
                      className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition-all ${
                        String(selectedTargetUser) === String(u.userId)
                          ? "bg-violet-600/20 border-violet-400 text-white"
                          : "bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/[0.06]"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center text-[10px] font-bold text-white uppercase">
                          {u.userName?.[0] || "?"}
                        </div>
                        <span className="text-xs font-semibold">{u.userName}</span>
                      </div>
                      {String(selectedTargetUser) === String(u.userId) && (
                        <FiCheck className="w-4 h-4 text-violet-400" />
                      )}
                    </label>
                  ))}
                </div>
              </div>

              {/* Send Button */}
              <button
                type="button"
                onClick={handleSendChallenge}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-purple-600 text-white font-bold text-sm shadow-lg shadow-violet-600/30 hover:opacity-95 active:scale-98 transition-all cursor-pointer"
              >
                Send Challenge ⚔️
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
