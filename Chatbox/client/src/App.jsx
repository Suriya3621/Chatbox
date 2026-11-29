import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ChatProvider, useChat } from "./context/ChatContext";
import Layout from "./components/Layout";
import LoginPage from "./pages/LoginPage";
import JoinRoomPage from "./pages/JoinRoomPage";
import ChatRoomPage from "./pages/ChatRoomPage";
import GamesPage from "./pages/GamesPage";
import AdminPage from "./pages/AdminPage";

function HomeRedirect() {
  const { userId, authLoading } = useChat();

  if (authLoading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-950 text-slate-400">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-violet-500 border-t-transparent animate-spin" />
          <span className="text-xs">Initializing...</span>
        </div>
      </div>
    );
  }

  if (userId) {
    return <Navigate to="/join" replace />;
  }

  return <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <ChatProvider>
        <Routes>
          <Route element={<Layout />}>
            {/* Index router */}
            <Route path="/" element={<HomeRedirect />} />

            {/* View 1: Login Route */}
            <Route path="/login" element={<LoginPage />} />

            {/* View 2: Join / Select Room Route */}
            <Route path="/join" element={<JoinRoomPage />} />

            {/* View 3: Chat Room View */}
            <Route path="/room/:roomCode" element={<ChatRoomPage />} />

            {/* View 4: Games Arcade Routes (In-Memory, No DB) */}
            <Route path="/room/:roomCode/games" element={<GamesPage />} />
            <Route path="/room/:roomCode/games/:gameId" element={<GamesPage />} />
            <Route path="/games" element={<GamesPage />} />
            <Route path="/games/:gameId" element={<GamesPage />} />

            {/* Secret Route: Password Protected Admin Console */}
            <Route path="/secret-admin" element={<AdminPage />} />
            <Route path="/admin" element={<AdminPage />} />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </ChatProvider>
    </BrowserRouter>
  );
}
