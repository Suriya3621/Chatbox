import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import JoinRoomScreen from "../components/JoinRoomScreen";
import { useChat } from "../context/ChatContext";

export default function JoinRoomPage() {
  const { isConnected, userName, userId, socket, authLoading, handleLogout, activeAnnouncement } = useChat();
  const navigate = useNavigate();

  useEffect(() => {
    if (!authLoading && !userId) {
      navigate("/login", { replace: true });
    }
  }, [authLoading, userId, navigate]);

  const onJoined = (code) => {
    navigate(`/room/${code}`);
  };

  const onLogout = async () => {
    await handleLogout();
    navigate("/login");
  };

  if (authLoading || !userId) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-950 text-slate-400">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-violet-500 border-t-transparent animate-spin" />
          <span className="text-xs">Loading session...</span>
        </div>
      </div>
    );
  }

  return (
    <JoinRoomScreen
      isConnected={isConnected}
      userName={userName}
      userId={userId}
      socket={socket}
      onJoined={onJoined}
      onLogout={onLogout}
      announcement={activeAnnouncement}
    />
  );
}
