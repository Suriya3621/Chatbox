import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { FiCheck, FiX, FiSearch } from "react-icons/fi";
import RoomBar from "../components/RoomBar";
import MessageList from "../components/MessageList";
import MarkdownEditor from "../components/MarkdownEditor";
import GroupCallStage from "../components/GroupCallStage";
import ChatCustomizerModal from "../components/ChatCustomizerModal";
import { useChat } from "../context/ChatContext";
import { useGroupCall } from "../hooks/useGroupCall";
import { useChatCustomization } from "../hooks/useChatCustomization";
import { soundFx } from "../utils/soundEffects";

export default function ChatRoomPage() {
  const { roomCode } = useParams();
  const navigate = useNavigate();

  const {
    socket,
    userId,
    userName,
    authLoading,
    messages,
    activeUsers,
    typingUsers,
    joinRoom,
    leaveRoom,
    sendMessage,
    deleteMessage,
    togglePinMessage,
    toggleReaction,
    sendTyping,
    handleDeleteUser,
  } = useChat();

  const [inputMsg, setInputMsg] = useState("");
  const [replyTarget, setReplyTarget] = useState(null);
  const [activeChallengeNotice, setActiveChallengeNotice] = useState(null);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showPinnedOnly, setShowPinnedOnly] = useState(false);
  const [showCustomizer, setShowCustomizer] = useState(false);
  const messagesEndRef = useRef(null);

  const {
    customization,
    updateCustomization,
    applyPreset,
    resetCustomization,
  } = useChatCustomization();

  const groupCall = useGroupCall({
    socket,
    roomCode,
    userId,
    userName,
  });

  // Authentication Guard
  useEffect(() => {
    if (!authLoading && !userId) {
      navigate("/login", { replace: true });
    }
  }, [authLoading, userId, navigate]);

  // Join Room via Socket
  useEffect(() => {
    if (userId && roomCode) {
      joinRoom(roomCode);
    }
  }, [userId, roomCode, joinRoom]);

  // Listen for Live In-Room Game Challenges
  useEffect(() => {
    if (!socket || !roomCode) return;

    const handleChallengeReceived = (chal) => {
      if (chal.fromUserId !== userId && (!chal.toUserId || chal.toUserId === userId)) {
        setActiveChallengeNotice(chal);
        soundFx.playChallenge();
      }
    };

    const handleChallengeAccepted = ({ challenge }) => {
      if (activeChallengeNotice?.id === challenge.id) {
        setActiveChallengeNotice(null);
      }
    };

    const handleChallengeDeclined = ({ challengeId }) => {
      if (activeChallengeNotice?.id === challengeId) {
        setActiveChallengeNotice(null);
      }
    };

    socket.on("challenge_received", handleChallengeReceived);
    socket.on("challenge_accepted", handleChallengeAccepted);
    socket.on("challenge_declined", handleChallengeDeclined);

    return () => {
      socket.off("challenge_received", handleChallengeReceived);
      socket.off("challenge_accepted", handleChallengeAccepted);
      socket.off("challenge_declined", handleChallengeDeclined);
    };
  }, [socket, roomCode, userId, activeChallengeNotice]);

  // Auto-scroll on new messages
  useEffect(() => {
    if (!searchQuery && !showPinnedOnly) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, typingUsers, searchQuery, showPinnedOnly]);

  const handleInputChange = (text) => {
    setInputMsg(text);
    sendTyping();
  };

  const handleSend = () => {
    const trimmed = inputMsg.trim();
    if (!trimmed) return;

    const lower = trimmed.toLowerCase();
    if (lower === "/call" || lower === "/voice") {
      setInputMsg("");
      setReplyTarget(null);
      if (groupCall.inCall) {
        groupCall.postCallInviteToChat("voice");
      } else {
        groupCall.joinCall("voice", { announceInChat: true });
      }
      return;
    }

    if (lower === "/video") {
      setInputMsg("");
      setReplyTarget(null);
      if (groupCall.inCall) {
        groupCall.postCallInviteToChat("video");
      } else {
        groupCall.joinCall("video", { announceInChat: true });
      }
      return;
    }

    if (lower === "/shrug") {
      sendMessage("¯\\_(ツ)_/¯", replyTarget?.id || null);
      setInputMsg("");
      setReplyTarget(null);
      return;
    }

    if (lower === "/tableflip") {
      sendMessage("(╯°□°)╯︵ ┻━┻", replyTarget?.id || null);
      setInputMsg("");
      setReplyTarget(null);
      return;
    }

    sendMessage(inputMsg, replyTarget?.id || null);
    setInputMsg("");
    setReplyTarget(null);
  };

  const handleLeave = () => {
    leaveRoom();
    navigate("/join");
  };

  const onDeleteUser = async () => {
    await handleDeleteUser();
    navigate("/login");
  };

  const handleOpenGames = () => {
    navigate(`/room/${roomCode}/games`);
  };

  const handleAcceptChallenge = (chal) => {
    if (!socket || !roomCode) return;
    socket.emit(
      "accept_challenge",
      {
        roomCode,
        challengeId: chal.id,
        acceptedByUserId: userId,
        acceptedByUserName: userName,
      },
      () => {
        setActiveChallengeNotice(null);
        navigate(`/room/${roomCode}/games/${chal.gameType}`);
      }
    );
  };

  const handleDeclineChallenge = (chal) => {
    if (!socket || !roomCode) return;
    socket.emit("decline_challenge", {
      roomCode,
      challengeId: chal.id,
      declinedByName: userName,
    });
    setActiveChallengeNotice(null);
  };

  if (authLoading || !userId) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-950 text-slate-400">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-violet-500 border-t-transparent animate-spin" />
          <span className="text-xs">Entering room #{roomCode}...</span>
        </div>
      </div>
    );
  }

  const pinnedCount = messages.filter((m) => m.is_pinned && !m.isSystem).length;

  return (
    <div className="flex-1 flex flex-col min-h-0 w-full overflow-hidden relative">
      <RoomBar
        roomCode={roomCode}
        userName={userName}
        userId={userId}
        activeUsers={activeUsers}
        messages={messages}
        pinnedCount={pinnedCount}
        showSearch={showSearch}
        showPinnedOnly={showPinnedOnly}
        onToggleSearch={() => {
          setShowSearch((v) => !v);
          if (showSearch) setSearchQuery("");
        }}
        onTogglePinnedOnly={() => setShowPinnedOnly((v) => !v)}
        onLeave={handleLeave}
        onDeleteUser={onDeleteUser}
        onOpenGames={handleOpenGames}
        inCall={groupCall.inCall}
        callParticipantsCount={groupCall.participants.length}
        onStartVoiceCall={() => {
          if (groupCall.inCall) {
            groupCall.leaveCall();
          } else {
            groupCall.joinCall("voice", { announceInChat: groupCall.participants.length === 0 });
          }
        }}
        onStartVideoCall={() => {
          if (groupCall.inCall) {
            groupCall.toggleVideo();
          } else {
            groupCall.joinCall("video", { announceInChat: groupCall.participants.length === 0 });
          }
        }}
        onOpenCustomizer={() => setShowCustomizer(true)}
        onMentionUser={(name) => setInputMsg((prev) => `${prev ? prev + " " : ""}@${name} `)}
      />

      {/* Group Voice & Video Call Stage / Join Banner */}
      <GroupCallStage
        socketId={socket?.id}
        participants={groupCall.participants}
        inCall={groupCall.inCall}
        audioEnabled={groupCall.audioEnabled}
        videoEnabled={groupCall.videoEnabled}
        screenSharing={groupCall.screenSharing}
        deafened={groupCall.deafened}
        onToggleDeafen={groupCall.setDeafened}
        localStream={groupCall.localStream}
        remoteStreams={groupCall.remoteStreams}
        speakingMap={groupCall.speakingMap}
        callDuration={groupCall.callDuration}
        onJoinCall={(type) => groupCall.joinCall(type)}
        onLeaveCall={groupCall.leaveCall}
        onToggleAudio={groupCall.toggleAudio}
        onToggleVideo={groupCall.toggleVideo}
        onToggleScreenShare={groupCall.toggleScreenShare}
        onPostInviteToChat={() => groupCall.postCallInviteToChat()}
      />

      {/* Inline Search Bar */}
      <AnimatePresence>
        {showSearch && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="w-full px-3 sm:px-6 py-2 bg-slate-900/95 border-b border-white/10 backdrop-blur-md z-20 shadow-md"
          >
            <div className="max-w-2xl md:max-w-3xl lg:max-w-4xl xl:max-w-5xl 2xl:max-w-6xl mx-auto flex items-center gap-2.5">
              <FiSearch className="w-4 h-4 text-violet-400 flex-shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search messages by content or sender..."
                autoFocus
                className="w-full bg-transparent text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="text-slate-400 hover:text-white text-xs px-2 py-0.5 rounded cursor-pointer"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setShowSearch(false);
                  setSearchQuery("");
                }}
                className="p-1 text-slate-400 hover:text-white rounded cursor-pointer"
                title="Close search"
              >
                <FiX className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating In-Room Battle Challenge Alert Banner */}
      <AnimatePresence>
        {activeChallengeNotice && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className="w-full px-3 sm:px-6 pt-2 pb-1 z-30"
          >
            <div className="max-w-2xl md:max-w-3xl lg:max-w-4xl xl:max-w-5xl 2xl:max-w-6xl mx-auto p-3 sm:p-3.5 rounded-2xl bg-gradient-to-r from-violet-950 via-indigo-950 to-purple-950 border-2 border-violet-500/50 shadow-2xl shadow-violet-950/60 backdrop-blur-xl flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-violet-600/30 border border-violet-400/40 flex items-center justify-center text-lg flex-shrink-0 animate-bounce">
                  ⚔️
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-white truncate">
                    <span>{activeChallengeNotice.fromUserName}</span>{" "}
                    <span className="text-slate-400 font-normal">challenged you to</span>{" "}
                    <span className="text-violet-300 font-extrabold capitalize">
                      {activeChallengeNotice.gameType === "chess"
                        ? "Chess ♟️"
                        : activeChallengeNotice.gameType === "tictactoe"
                        ? "Tic-Tac-Toe ❌⭕"
                        : activeChallengeNotice.gameType === "sudoku"
                        ? "Sudoku Duel 🔢"
                        : activeChallengeNotice.gameType === "snake"
                        ? "Snake Race 🐍"
                        : activeChallengeNotice.gameType === "tetris"
                        ? "Tetris Duel 🧱"
                        : activeChallengeNotice.gameType === "connectfour"
                        ? "Connect 4 🔴"
                        : activeChallengeNotice.gameType}
                    </span>
                  </p>
                  <span className="text-[10px] text-slate-400">
                    Live match in room #{roomCode} • Instant play
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-shrink-0 ml-auto">
                <button
                  type="button"
                  onClick={() => handleAcceptChallenge(activeChallengeNotice)}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-bold text-xs shadow-lg shadow-emerald-500/30 active:scale-95 transition-all cursor-pointer"
                >
                  <FiCheck className="w-4 h-4" />
                  <span>Accept & Play</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeclineChallenge(activeChallengeNotice)}
                  className="p-1.5 rounded-xl bg-white/[0.08] hover:bg-white/15 text-slate-400 hover:text-white transition-all cursor-pointer"
                  title="Decline"
                >
                  <FiX className="w-4 h-4" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <MessageList
        messages={messages}
        userId={userId}
        onDeleteMessage={deleteMessage}
        onReplyMessage={setReplyTarget}
        onToggleReaction={toggleReaction}
        onTogglePin={togglePinMessage}
        typingUsers={typingUsers}
        messagesEndRef={messagesEndRef}
        searchQuery={searchQuery}
        showPinnedOnly={showPinnedOnly}
        customization={customization}
        inCall={groupCall.inCall}
        callParticipantsCount={groupCall.participants.length}
        onJoinCall={(type) => groupCall.joinCall(type)}
      />

      <MarkdownEditor
        value={inputMsg}
        onChange={handleInputChange}
        onSend={handleSend}
        replyTarget={replyTarget}
        onCancelReply={() => setReplyTarget(null)}
        customization={customization}
        onOpenCustomizer={() => setShowCustomizer(true)}
        onMentionUser={(name) => setInputMsg((prev) => `${prev ? prev + " " : ""}@${name} `)}
      />

      <ChatCustomizerModal
        isOpen={showCustomizer}
        onClose={() => setShowCustomizer(false)}
        customization={customization}
        onUpdate={updateCustomization}
        onApplyPreset={applyPreset}
        onReset={resetCustomization}
      />
    </div>
  );
}
