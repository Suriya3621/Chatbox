import { Outlet, useNavigate } from "react-router-dom";
import Header from "./Header";
import { useChat } from "../context/ChatContext";

export default function Layout() {
  const {
    isConnected,
    userName,
    userId,
    handleLogout,
    errorMessage,
    latencyMs,
    isMuted,
    toggleMute,
    theme,
    changeTheme,
    THEMES,
  } = useChat();
  const navigate = useNavigate();

  const onLogout = async () => {
    await handleLogout();
    navigate("/login");
  };

  return (
    <div
      className="flex flex-col h-[100dvh] min-h-[100dvh] w-full overflow-hidden text-slate-100 transition-colors duration-300"
      style={{ backgroundColor: "var(--theme-bg, #020617)" }}
    >
      <Header
        isConnected={isConnected}
        userName={userName}
        userId={userId}
        latencyMs={latencyMs}
        isMuted={isMuted}
        onToggleMute={toggleMute}
        onLogout={onLogout}
        theme={theme}
        onChangeTheme={changeTheme}
        themes={THEMES}
      />

      {errorMessage && (
        <div className="px-3 sm:px-4 py-2 sm:py-2.5 text-center text-xs sm:text-sm font-medium bg-red-500/10 text-red-400 border-b border-red-500/20">
          {errorMessage}
        </div>
      )}

      <main className="flex-1 flex flex-col min-h-0 w-full overflow-hidden">
        <Outlet />
      </main>
    </div>
  );
}
