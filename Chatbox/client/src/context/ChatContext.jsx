import { createContext, useContext, useState, useEffect, useRef, useCallback } from "react";
import toast from "react-hot-toast";
import { getSocket, SERVER_URL } from "../socket";
import { soundFx } from "../utils/soundEffects";

export const THEMES = [
  { id: "cyberpunk", name: "Cyber Violet", primary: "#8b5cf6", bg: "#020617" },
  { id: "emerald", name: "Matrix Emerald", primary: "#37eba9", bg: "#040d09" },
  { id: "sunset", name: "Crimson Dusk", primary: "#ef3453", bg: "#0c0405" },
  { id: "ocean", name: "Abyssal Cyan", primary: "#31d2f2", bg: "#030b0d" },
  { id: "royal", name: "Royal Purple", primary: "#b43ae9", bg: "#0a040d" },
  { id: "oled", name: "OLED Stealth", primary: "#f8fafc", bg: "#000000" },
  { id: "solar", name: "Solar Gold", primary: "#f6ba2c", bg: "#0c0a04" },
  { id: "lava", name: "Lava Flow", primary: "#f4632f", bg: "#0c0604" },
  { id: "sakura", name: "Sakura Bloom", primary: "#e93a91", bg: "#0c0408" },
  { id: "arctic", name: "Arctic Ice", primary: "#2fa2f4", bg: "#04090d" },
  { id: "toxic", name: "Toxic Lime", primary: "#8ce73c", bg: "#080c04" },
  { id: "midnight", name: "Midnight Blue", primary: "#3761eb", bg: "#03060d" },
  { id: "mocha", name: "Mocha Latte", primary: "#bb8f68", bg: "#0a0806" },
];

const ChatContext = createContext(null);

export function ChatProvider({ children }) {
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [latencyMs, setLatencyMs] = useState(null);
  const [isMuted, setIsMuted] = useState(soundFx.isMuted());
  const [theme, setTheme] = useState(() => (() => { const saved = localStorage.getItem("chatbox_theme"); return THEMES.some((t) => t.id === saved) ? saved : "cyberpunk"; })());

  // User Session
  const [userId, setUserId] = useState(null);
  const [userName, setUserName] = useState("");

  const changeTheme = useCallback((themeId) => {
    setTheme(themeId);
    localStorage.setItem("chatbox_theme", themeId);
    document.documentElement.setAttribute("data-theme", themeId);
    toast.success(`Theme switched to ${THEMES.find((t) => t.id === themeId)?.name || themeId}`, {
      duration: 1500,
    });
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  // Chat Data
  const [currentRoom, setCurrentRoom] = useState("");
  const [messages, setMessages] = useState([]);
  const [activeUsers, setActiveUsers] = useState([]);
  const [typingUsers, setTypingUsers] = useState(new Set());
  const [errorMessage, setErrorMessage] = useState("");
  const [activeAnnouncement, setActiveAnnouncement] = useState(null);

  const typingTimeoutRef = useRef(null);

  const toggleMute = useCallback(() => {
    const nextMuted = soundFx.toggleMute();
    setIsMuted(nextMuted);
    toast(nextMuted ? "Sound muted" : "Sound enabled", {
      icon: nextMuted ? "🔇" : "🔊",
      duration: 1500,
    });
  }, []);

  const resetChatState = useCallback(() => {
    setCurrentRoom("");
    setMessages([]);
    setActiveUsers([]);
    setTypingUsers(new Set());
  }, []);

  // ───── Restore session from cookies ─────
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${SERVER_URL}/api/user/me`, { credentials: "include" });
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.data) {
            setUserId(data.data.id);
            setUserName(data.data.name);
          } else {
            setUserId(null);
            setUserName("");
          }
        } else {
          setUserId(null);
          setUserName("");
        }
      } catch {
        setUserId(null);
        setUserName("");
      } finally {
        setAuthLoading(false);
      }
    })();

    // Fetch initial active announcement
    fetch(`${SERVER_URL}/api/announcement/active`)
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.data) {
          setActiveAnnouncement(data.data);
        }
      })
      .catch(() => {});
  }, []);

  // ───── Socket initialization ─────
  useEffect(() => {
    const s = getSocket();

    s.on("connect", () => {
      setIsConnected(true);
      setErrorMessage("");
    });

    s.on("disconnect", () => {
      setIsConnected(false);
      setLatencyMs(null);
    });

    s.on("connect_error", () => {
      setIsConnected(false);
      setErrorMessage("Cannot reach server");
    });

    s.on("receive_message", (msg) => {
      setMessages((prev) => [...prev, msg]);
      // Play subtle chime if message is from another user
      if (msg.user_id !== userId && !msg.isSystem) {
        soundFx.playMessage();
      }
    });

    s.on("reaction_updated", (data) => {
      setMessages((prev) =>
        prev.map((m) => {
          if (m.id === data.messageId) {
            return { ...m, reactions: data.reactions };
          }
          return m;
        })
      );
      soundFx.playPop();
    });

    s.on("message_pinned", (data) => {
      setMessages((prev) =>
        prev.map((m) => {
          if (m.id === data.messageId) {
            return { ...m, is_pinned: data.isPinned };
          }
          return m;
        })
      );
      soundFx.playPin();
      toast(data.isPinned ? "Message pinned" : "Message unpinned", {
        icon: "📌",
        duration: 1800,
      });
    });

    s.on("message_deleted", (data) => {
      setMessages((prev) => prev.filter((m) => m.id !== data.messageId));
    });

    s.on("room_messages_cleared", () => setMessages([]));

    s.on("user_deleted", (data) => {
      if (data.userId === userId) {
        toast("Your account has been deleted.", { icon: "🗑️" });
        resetChatState();
        setUserId(null);
        setUserName("");
      } else {
        setActiveUsers((prev) => prev.filter((u) => u.userId !== data.userId));
        setMessages((prev) => prev.filter((m) => m.user_id !== data.userId));
      }
    });

    s.on("room_history", (history) => setMessages(history || []));
    s.on("room_users", (users) => setActiveUsers(users || []));

    s.on("user_joined", (data) => {
      setMessages((prev) => [
        ...prev,
        {
          id: `sys-${Date.now()}-${Math.random()}`,
          isSystem: true,
          msg: `${data.userName} joined`,
          timestamp: data.timestamp,
        },
      ]);
      toast(`${data.userName} joined the room`, { icon: "👋" });
    });

    s.on("user_left", (data) => {
      setMessages((prev) => [
        ...prev,
        {
          id: `sys-${Date.now()}-${Math.random()}`,
          isSystem: true,
          msg: `${data.userName} left`,
          timestamp: data.timestamp,
        },
      ]);
    });

    s.on("user_typing", (d) => {
      if (d.userName) setTypingUsers((prev) => new Set(prev).add(d.userName));
    });

    s.on("user_stop_typing", (d) => {
      if (d.userName)
        setTypingUsers((prev) => {
          const n = new Set(prev);
          n.delete(d.userName);
          return n;
        });
    });

    s.on("global_announcement", (data) => {
      setActiveAnnouncement(data);
    });

    s.on("global_announcement_cleared", () => {
      setActiveAnnouncement(null);
    });

    s.on("force_disconnect", (data) => {
      toast.error(data?.reason || "Disconnected by administrator", { icon: "🚫" });
      s.emit("leave_room");
      resetChatState();
      setUserId(null);
      setUserName("");
    });

    setSocket(s);

    return () => {
      s.off("connect");
      s.off("disconnect");
      s.off("connect_error");
      s.off("receive_message");
      s.off("reaction_updated");
      s.off("message_pinned");
      s.off("message_deleted");
      s.off("room_messages_cleared");
      s.off("user_deleted");
      s.off("room_history");
      s.off("room_users");
      s.off("user_joined");
      s.off("user_left");
      s.off("user_typing");
      s.off("user_stop_typing");
      s.off("global_announcement");
      s.off("global_announcement_cleared");
      s.off("force_disconnect");
    };
  }, [userId, resetChatState]);

  // Periodic latency measurement
  useEffect(() => {
    if (!socket || !isConnected) return;

    const measurePing = () => {
      const start = Date.now();
      socket.emit("ping_check", start, () => {
        const diff = Date.now() - start;
        setLatencyMs(diff);
      });
    };

    measurePing();
    const interval = setInterval(measurePing, 10000);
    return () => clearInterval(interval);
  }, [socket, isConnected]);

  // Sync user identity to socket whenever connected or identity updates
  useEffect(() => {
    if (!socket || !isConnected) return;
    socket.emit("register_user", { userId, userName });
  }, [socket, isConnected, userId, userName]);

  // ───── Login ─────
  const handleLogin = async (name) => {
    const res = await fetch(`${SERVER_URL}/api/user/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.message || "Login failed");

    const user = data.data;
    setUserId(user.id);
    setUserName(user.name);
    if (socket) {
      socket.emit("register_user", { userId: user.id, userName: user.name });
    }
    toast.success(`Signed in as ${user.name}`);
    return user;
  };

  // ───── Logout ─────
  const handleLogout = async () => {
    try {
      await fetch(`${SERVER_URL}/api/user/logout`, { method: "POST", credentials: "include" });
      leaveRoom();
      setUserId(null);
      setUserName("");
      if (socket) {
        socket.emit("register_user", { userId: null, userName: "Guest" });
      }
      toast.success("Logged out");
    } catch {
      toast.error("Logout failed");
    }
  };

  // ───── Delete Account ─────
  const handleDeleteUser = async () => {
    if (!userId) return;
    try {
      const res = await fetch(`${SERVER_URL}/api/user/${userId}`, { method: "DELETE", credentials: "include" });
      const data = await res.json();
      if (data.success) {
        leaveRoom();
        setUserId(null);
        setUserName("");
        toast.success("Account deleted");
      } else {
        toast.error(data.message);
      }
    } catch {
      toast.error("Delete failed");
    }
  };

  // ───── Join Room ─────
  const joinRoom = useCallback(
    (code) => {
      if (!socket || !userId || !code) return;
      if (currentRoom === code) return;

      setCurrentRoom(code);
      socket.emit("join_room", { roomCode: code, userId, userName });
    },
    [socket, userId, userName, currentRoom]
  );

  // ───── Leave Room ─────
  const leaveRoom = useCallback(() => {
    if (socket) {
      socket.emit("leave_room");
    }
    resetChatState();
  }, [socket, resetChatState]);

  // ───── Send Message ─────
  const sendMessage = useCallback(
    (text, replyToId = null) => {
      if (!text.trim() || !currentRoom || !socket) return;

      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      socket.emit("stop_typing", { roomCode: currentRoom, userName, userId });

      socket.emit(
        "send_message",
        {
          roomCode: currentRoom,
          userId,
          userName,
          msg: text.trim(),
          reply_to_id: replyToId,
        },
        (ack) => {
          if (!ack || ack.status !== "ok") toast.error("Message failed to send");
        }
      );
    },
    [socket, currentRoom, userId, userName]
  );

  // ───── Delete Message ─────
  const deleteMessage = useCallback(
    (messageId) => {
      if (!messageId || !socket) return;
      socket.emit("delete_message", { messageId, roomCode: currentRoom }, (ack) => {
        if (ack?.status === "ok") {
          setMessages((prev) => prev.filter((m) => m.id !== messageId));
          toast("Message deleted", { icon: "🗑️" });
        }
      });
    },
    [socket, currentRoom]
  );

  // ───── Toggle Pin Message ─────
  const togglePinMessage = useCallback(
    (messageId) => {
      if (!messageId || !socket) return;
      socket.emit("toggle_pin", { messageId, roomCode: currentRoom }, (ack) => {
        if (ack?.status === "ok" && ack?.data) {
          const { isPinned } = ack.data;
          setMessages((prev) =>
            prev.map((m) => (m.id === messageId ? { ...m, is_pinned: isPinned } : m))
          );
        }
      });
    },
    [socket, currentRoom]
  );

  // ───── Toggle Reaction ─────
  const toggleReaction = useCallback(
    (messageId, emoji) => {
      if (!socket || !userId) return;
      socket.emit("toggle_reaction", {
        messageId,
        userId,
        userName,
        emoji,
        roomCode: currentRoom,
      });
    },
    [socket, userId, userName, currentRoom]
  );

  // ───── Typing Indicators ─────
  const sendTyping = useCallback(() => {
    if (socket && currentRoom) {
      socket.emit("typing", { roomCode: currentRoom, userName, userId });
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        socket.emit("stop_typing", { roomCode: currentRoom, userName, userId });
      }, 1500);
    }
  }, [socket, currentRoom, userName, userId]);

  const value = {
    socket,
    isConnected,
    authLoading,
    latencyMs,
    isMuted,
    toggleMute,
    userId,
    userName,
    currentRoom,
    messages,
    activeUsers,
    typingUsers,
    errorMessage,
    activeAnnouncement,
    theme,
    changeTheme,
    THEMES,
    SERVER_URL,
    handleLogin,
    handleLogout,
    handleDeleteUser,
    joinRoom,
    leaveRoom,
    sendMessage,
    deleteMessage,
    togglePinMessage,
    toggleReaction,
    sendTyping,
  };

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat() {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error("useChat must be used within a ChatProvider");
  }
  return context;
}
