import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import LoginScreen from "../components/LoginScreen";
import { useChat } from "../context/ChatContext";

export default function LoginPage() {
  const { isConnected, userId, handleLogin, authLoading, activeAnnouncement } = useChat();
  const navigate = useNavigate();

  useEffect(() => {
    if (!authLoading && userId) {
      navigate("/join", { replace: true });
    }
  }, [authLoading, userId, navigate]);

  const onLogin = async (name) => {
    await handleLogin(name);
    navigate("/join");
  };

  if (authLoading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-950 text-slate-400">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-violet-500 border-t-transparent animate-spin" />
          <span className="text-xs">Checking session...</span>
        </div>
      </div>
    );
  }

  return (
    <LoginScreen
      isConnected={isConnected}
      onLogin={onLogin}
      announcement={activeAnnouncement}
    />
  );
}
