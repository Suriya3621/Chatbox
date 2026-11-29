import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import toast from "react-hot-toast";
import {
  FiShield,
  FiLock,
  FiUsers,
  FiGrid,
  FiBell,
  FiRefreshCw,
  FiTrash2,
  FiLogOut,
  FiActivity,
  FiMessageSquare,
  FiEye,
  FiEyeOff,
  FiX,
  FiRadio,
  FiPower,
} from "react-icons/fi";
import { SERVER_URL } from "../socket";
import { useChat } from "../context/ChatContext";

export default function AdminPage() {
  const { socket } = useChat();
  const [adminToken, setAdminToken] = useState(
    () => localStorage.getItem("chatbox_admin_token") || ""
  );
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);

  // Login form state
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  // Dashboard state
  const [activeTab, setActiveTab] = useState("live"); // "live" | "rooms" | "announcements"
  const [stats, setStats] = useState(null);
  const [usersList, setUsersList] = useState([]);
  const [announcementsList, setAnnouncementsList] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  // Room Inspector Modal state
  const [inspectRoomCode, setInspectRoomCode] = useState(null);
  const [inspectMessages, setInspectMessages] = useState([]);
  const [inspectLoading, setInspectLoading] = useState(false);

  // New Announcement form state
  const [annTitle, setAnnTitle] = useState("");
  const [annMessage, setAnnMessage] = useState("");
  const [annType, setAnnType] = useState("info");
  const [publishing, setPublishing] = useState(false);

  // Verify stored token on mount
  useEffect(() => {
    if (!adminToken) {
      setCheckingAuth(false);
      return;
    }

    (async () => {
      try {
        const res = await fetch(`${SERVER_URL}/api/admin/verify`, {
          headers: { Authorization: `Bearer ${adminToken}` },
        });
        if (res.ok) {
          const data = await res.json();
          if (data.success) {
            setIsAuthenticated(true);
          } else {
            setAdminToken("");
            localStorage.removeItem("chatbox_admin_token");
          }
        } else {
          setAdminToken("");
          localStorage.removeItem("chatbox_admin_token");
        }
      } catch {
        setAdminToken("");
        localStorage.removeItem("chatbox_admin_token");
      } finally {
        setCheckingAuth(false);
      }
    })();
  }, [adminToken]);

  // Fetch all dashboard data
  const fetchDashboardData = useCallback(async () => {
    if (!adminToken) return;
    setRefreshing(true);
    try {
      const headers = { Authorization: `Bearer ${adminToken}` };

      const [statsRes, usersRes, annRes] = await Promise.all([
        fetch(`${SERVER_URL}/api/admin/stats`, { headers }),
        fetch(`${SERVER_URL}/api/admin/users`, { headers }),
        fetch(`${SERVER_URL}/api/admin/announcements`, { headers }),
      ]);

      if (statsRes.status === 401 || usersRes.status === 401) {
        setIsAuthenticated(false);
        setAdminToken("");
        localStorage.removeItem("chatbox_admin_token");
        toast.error("Admin session expired");
        return;
      }

      if (statsRes.ok) {
        const sData = await statsRes.json();
        if (sData.success) setStats(sData.data);
      }

      if (usersRes.ok) {
        const uData = await usersRes.json();
        if (uData.success) setUsersList(uData.users);
      }

      if (annRes.ok) {
        const aData = await annRes.json();
        if (aData.success) setAnnouncementsList(aData.data);
      }
    } catch (err) {
      console.error("Error fetching admin data:", err);
    } finally {
      setRefreshing(false);
    }
  }, [adminToken]);

  // Initial fetch on authentication
  useEffect(() => {
    if (!isAuthenticated) return;
    fetchDashboardData();
  }, [isAuthenticated, fetchDashboardData]);

  // Real-time Socket Live Stream: Instant push updates for live users and active rooms (0-Refresh)
  useEffect(() => {
    if (!isAuthenticated || !socket || !adminToken) return;

    // Subscribe to live admin push channel
    socket.emit("admin_subscribe", { token: adminToken }, (res) => {
      if (res?.status === "ok" && res.stats) {
        setStats(res.stats);
      }
    });

    const handleLiveStats = (liveStats) => {
      setStats(liveStats);
    };

    socket.on("admin_live_stats", handleLiveStats);

    return () => {
      socket.off("admin_live_stats", handleLiveStats);
    };
  }, [isAuthenticated, socket, adminToken]);

  // Handle Admin Login
  const handleLogin = async (e) => {
    e.preventDefault();
    if (!password) {
      setLoginError("Please enter the administrator password");
      return;
    }

    setLoggingIn(true);
    setLoginError("");

    try {
      const res = await fetch(`${SERVER_URL}/api/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      const data = await res.json();
      if (res.ok && data.success && data.token) {
        setAdminToken(data.token);
        localStorage.setItem("chatbox_admin_token", data.token);
        setIsAuthenticated(true);
        setPassword("");
        toast.success("Welcome, Administrator");
      } else {
        setLoginError(data.message || "Invalid administrator password");
      }
    } catch {
      setLoginError("Failed to reach server. Please try again.");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = () => {
    setAdminToken("");
    localStorage.removeItem("chatbox_admin_token");
    setIsAuthenticated(false);
    toast("Logged out of Admin Console", { icon: "🔒" });
  };

  // Kick live socket
  const handleKickSocket = async (socketId, userName) => {
    if (!window.confirm(`Kick user "${userName}" (Socket: ${socketId})?`)) return;
    try {
      const res = await fetch(`${SERVER_URL}/api/admin/kick/${socketId}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${adminToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ reason: "Disconnected by Administrator" }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`User "${userName}" disconnected`);
        fetchDashboardData();
      } else {
        toast.error(data.message);
      }
    } catch {
      toast.error("Failed to kick socket");
    }
  };

  // Delete User
  const handleDeleteUser = async (userId, userName) => {
    if (
      !window.confirm(
        `Are you sure you want to permanently delete user "${userName}" (#${userId}) and all their messages?`
      )
    )
      return;

    try {
      const res = await fetch(`${SERVER_URL}/api/admin/user/${userId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`User "${userName}" deleted`);
        fetchDashboardData();
      } else {
        toast.error(data.message);
      }
    } catch {
      toast.error("Failed to delete user");
    }
  };

  // Inspect Room Messages
  const handleInspectRoom = async (roomCode) => {
    setInspectRoomCode(roomCode);
    setInspectLoading(true);
    try {
      const res = await fetch(`${SERVER_URL}/api/admin/room/${roomCode}/messages`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await res.json();
      if (data.success) {
        setInspectMessages(data.data || []);
      } else {
        toast.error(data.message);
      }
    } catch {
      toast.error("Failed to load room messages");
    } finally {
      setInspectLoading(false);
    }
  };

  // Clear Room
  const handleClearRoom = async (roomCode) => {
    if (
      !window.confirm(
        `Permanently clear all messages in Room #${roomCode}? This cannot be undone.`
      )
    )
      return;

    try {
      const res = await fetch(`${SERVER_URL}/api/admin/room/${roomCode}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`Room #${roomCode} messages cleared`);
        fetchDashboardData();
        if (inspectRoomCode === roomCode) {
          setInspectMessages([]);
        }
      } else {
        toast.error(data.message);
      }
    } catch {
      toast.error("Failed to clear room");
    }
  };

  // Create Announcement
  const handleCreateAnnouncement = async (e) => {
    e.preventDefault();
    if (!annTitle.trim() || !annMessage.trim()) {
      toast.error("Title and message are required");
      return;
    }

    setPublishing(true);
    try {
      const res = await fetch(`${SERVER_URL}/api/admin/announcement`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${adminToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: annTitle.trim(),
          message: annMessage.trim(),
          type: annType,
          is_active: 1,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        toast.success("Announcement broadcast to all users!");
        setAnnTitle("");
        setAnnMessage("");
        fetchDashboardData();
      } else {
        toast.error(data.message || "Failed to create announcement");
      }
    } catch {
      toast.error("Network error creating announcement");
    } finally {
      setPublishing(false);
    }
  };

  // Toggle Announcement
  const handleToggleAnnouncement = async (id, currentStatus) => {
    try {
      const res = await fetch(`${SERVER_URL}/api/admin/announcement/${id}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${adminToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ is_active: !currentStatus }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(data.message);
        fetchDashboardData();
      }
    } catch {
      toast.error("Failed to update announcement");
    }
  };

  // Delete Announcement
  const handleDeleteAnnouncement = async (id) => {
    if (!window.confirm("Delete this announcement?")) return;
    try {
      const res = await fetch(`${SERVER_URL}/api/admin/announcement/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Announcement removed");
        fetchDashboardData();
      }
    } catch {
      toast.error("Failed to delete announcement");
    }
  };

  if (checkingAuth) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-950 text-slate-400">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-violet-500 border-t-transparent animate-spin" />
          <span className="text-xs">Authenticating secret console...</span>
        </div>
      </div>
    );
  }

  // 1. Password Protection Gate Screen
  if (!isAuthenticated) {
    return (
      <div className="flex-1 flex items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 px-4">
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="w-full max-w-md bg-slate-900/90 border border-violet-500/30 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-2xl"
        >
          <div className="text-center mb-6">
            <div className="w-14 h-14 sm:w-16 sm:h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-600 flex items-center justify-center text-white shadow-xl shadow-violet-500/30">
              <FiShield className="w-7 h-7 sm:w-8 sm:h-8" />
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Secret Control Console
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Restricted Area • Password Required
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Master Administrator Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <FiLock className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter secret password..."
                  autoFocus
                  className="w-full pl-10 pr-10 py-3 bg-slate-800/80 border border-slate-700 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 rounded-xl text-sm text-white placeholder-slate-500 transition-all outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  {showPassword ? <FiEyeOff className="w-4 h-4" /> : <FiEye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {loginError && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400 font-medium">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-bold text-sm shadow-lg shadow-violet-600/30 active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              {loggingIn ? (
                <>
                  <div className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                  <span>Verifying...</span>
                </>
              ) : (
                <>
                  <FiShield className="w-4 h-4" />
                  <span>Access Dashboard</span>
                </>
              )}
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

  // 2. Full Admin Dashboard Screen
  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-950 text-slate-100 overflow-hidden">
      {/* Top Admin Navigation */}
      <div className="w-full px-4 sm:px-6 py-3 bg-slate-900/90 border-b border-white/10 backdrop-blur-xl flex flex-wrap items-center justify-between gap-3 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-md shadow-violet-500/30">
            <FiShield className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-sm sm:text-base font-bold text-white tracking-tight flex items-center gap-2">
              <span>Chatbox Command Dashboard</span>
              <span className="text-[10px] bg-red-500/20 text-red-400 border border-red-500/30 px-2 py-0.5 rounded-full font-mono uppercase">
                Admin
              </span>
            </h1>
            <p className="text-[11px] text-slate-400">
              Live Monitoring • Room Management • Global Announcements
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Live Socket Stream Badge */}
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="hidden xs:inline">Socket Live Stream</span>
          </div>

          {/* Refresh Button */}
          <button
            type="button"
            onClick={fetchDashboardData}
            disabled={refreshing}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/10 text-slate-300 hover:text-white border border-white/10 text-xs font-semibold transition-all cursor-pointer"
            title="Refresh statistics"
          >
            <FiRefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-violet-400" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          {/* Logout */}
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 hover:text-red-200 text-xs font-semibold transition-all cursor-pointer"
            title="Sign out from admin"
          >
            <FiLogOut className="w-3.5 h-3.5" />
            <span>Exit</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 max-w-7xl 2xl:max-w-[1800px] mx-auto w-full space-y-6">
        {/* Metric Stat Cards (4 Cards) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {/* Card 1: Live Sockets Online */}
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-emerald-500/30 shadow-lg relative overflow-hidden">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Live Online Users
              </span>
              <span className="flex h-2.5 w-2.5 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              {stats?.liveUsersCount ?? 0}
            </div>
            <div className="text-[11px] text-emerald-400 font-medium mt-1">
              Active WebSocket connections
            </div>
          </div>

          {/* Card 2: Active Live Rooms */}
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-violet-500/30 shadow-lg relative overflow-hidden">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Active Rooms
              </span>
              <FiGrid className="w-4 h-4 text-violet-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              {stats?.activeRoomsCount ?? 0}
            </div>
            <div className="text-[11px] text-violet-300 font-medium mt-1">
              Rooms with participants right now
            </div>
          </div>

          {/* Card 3: Total Registered Users */}
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-blue-500/30 shadow-lg relative overflow-hidden">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Registered Users
              </span>
              <FiUsers className="w-4 h-4 text-blue-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              {stats?.totalDbUsers ?? 0}
            </div>
            <div className="text-[11px] text-blue-300 font-medium mt-1">
              Total accounts in database
            </div>
          </div>

          {/* Card 4: Total Messages */}
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-fuchsia-500/30 shadow-lg relative overflow-hidden">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Total Messages
              </span>
              <FiMessageSquare className="w-4 h-4 text-fuchsia-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              {stats?.totalDbMessages ?? 0}
            </div>
            <div className="text-[11px] text-fuchsia-300 font-medium mt-1">
              Messages stored across rooms
            </div>
          </div>
        </div>

        {/* Dashboard Tabs Header */}
        <div className="flex items-center gap-2 border-b border-white/10 pb-2">
          <button
            type="button"
            onClick={() => setActiveTab("live")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === "live"
                ? "bg-violet-600 text-white shadow-lg shadow-violet-600/30"
                : "text-slate-400 hover:text-white hover:bg-white/[0.06]"
            }`}
          >
            <FiActivity className="w-4 h-4" />
            <span>Live & Users Control</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/20">
              {stats?.liveUsersCount ?? 0}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("rooms")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === "rooms"
                ? "bg-violet-600 text-white shadow-lg shadow-violet-600/30"
                : "text-slate-400 hover:text-white hover:bg-white/[0.06]"
            }`}
          >
            <FiGrid className="w-4 h-4" />
            <span>Rooms Overview</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/20">
              {stats?.allRooms?.length ?? 0}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("announcements")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === "announcements"
                ? "bg-violet-600 text-white shadow-lg shadow-violet-600/30"
                : "text-slate-400 hover:text-white hover:bg-white/[0.06]"
            }`}
          >
            <FiRadio className="w-4 h-4 text-amber-400" />
            <span>Global Announcements</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/20">
              {announcementsList.length}
            </span>
          </button>
        </div>

        {/* TAB 1: Live Sockets & Users Control */}
        {activeTab === "live" && (
          <div className="space-y-6">
            {/* Live Online Sockets */}
            <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-4 sm:p-5 shadow-xl">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>Live Users Currently Online ({stats?.liveUsers?.length ?? 0})</span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    Real-time active connections and room locations
                  </p>
                </div>
              </div>

              {(!stats?.liveUsers || stats.liveUsers.length === 0) ? (
                <div className="p-8 text-center text-slate-500 text-xs">
                  No users are currently live.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-300">
                    <thead className="bg-slate-800/60 uppercase font-semibold text-[10px] text-slate-400">
                      <tr>
                        <th className="px-3.5 py-2.5 rounded-l-lg">User</th>
                        <th className="px-3.5 py-2.5">User ID</th>
                        <th className="px-3.5 py-2.5">Current Room</th>
                        <th className="px-3.5 py-2.5">Socket ID</th>
                        <th className="px-3.5 py-2.5">Connected At</th>
                        <th className="px-3.5 py-2.5 text-right rounded-r-lg">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {stats.liveUsers.map((u) => (
                        <tr key={u.socketId} className="hover:bg-white/[0.03]">
                          <td className="px-3.5 py-3 font-semibold text-white flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center text-[10px] font-bold text-white">
                              {u.userName?.[0] || "?"}
                            </div>
                            <span>{u.userName}</span>
                          </td>
                          <td className="px-3.5 py-3 font-mono text-slate-400">
                            {u.userId ? `#${u.userId}` : "Guest"}
                          </td>
                          <td className="px-3.5 py-3">
                            {u.roomCode ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-violet-500/15 border border-violet-500/30 text-violet-300 font-mono font-bold">
                                #{u.roomCode}
                              </span>
                            ) : (
                              <span className="text-slate-500 italic">Lobby / Join</span>
                            )}
                          </td>
                          <td className="px-3.5 py-3 font-mono text-[11px] text-slate-500 truncate max-w-[140px]">
                            {u.socketId}
                          </td>
                          <td className="px-3.5 py-3 text-slate-400 text-[11px]">
                            {new Date(u.connectedAt).toLocaleTimeString()}
                          </td>
                          <td className="px-3.5 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleKickSocket(u.socketId, u.userName)}
                              className="px-2.5 py-1 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 text-[11px] font-semibold transition-all cursor-pointer"
                              title="Disconnect this socket"
                            >
                              Kick
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* All Registered Users Control */}
            <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-4 sm:p-5 shadow-xl">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                    <FiUsers className="w-4 h-4 text-blue-400" />
                    <span>All Registered Users ({usersList.length})</span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    Manage and control user accounts in the database
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="bg-slate-800/60 uppercase font-semibold text-[10px] text-slate-400">
                    <tr>
                      <th className="px-3.5 py-2.5 rounded-l-lg">ID</th>
                      <th className="px-3.5 py-2.5">Username</th>
                      <th className="px-3.5 py-2.5">Status</th>
                      <th className="px-3.5 py-2.5">Room</th>
                      <th className="px-3.5 py-2.5">Messages Sent</th>
                      <th className="px-3.5 py-2.5 text-right rounded-r-lg">Manage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {usersList.map((u) => (
                      <tr key={u.id} className="hover:bg-white/[0.03]">
                        <td className="px-3.5 py-3 font-mono text-slate-500">#{u.id}</td>
                        <td className="px-3.5 py-3 font-semibold text-white">
                          {u.name}
                        </td>
                        <td className="px-3.5 py-3">
                          {u.is_live ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-semibold text-[10px]">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                              Live Online
                            </span>
                          ) : (
                            <span className="text-slate-500 text-[11px]">Offline</span>
                          )}
                        </td>
                        <td className="px-3.5 py-3 font-mono text-slate-400">
                          {u.current_room ? `#${u.current_room}` : "—"}
                        </td>
                        <td className="px-3.5 py-3 text-slate-300 font-mono">
                          {u.message_count}
                        </td>
                        <td className="px-3.5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(u.id, u.name)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 text-red-300 text-[11px] font-semibold transition-all cursor-pointer"
                            title="Delete this user from database"
                          >
                            <FiTrash2 className="w-3 h-3" />
                            <span>Delete</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Rooms Overview */}
        {activeTab === "rooms" && (
          <div className="space-y-6">
            <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-4 sm:p-5 shadow-xl">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                    <FiGrid className="w-4 h-4 text-violet-400" />
                    <span>All Chat Rooms Overview ({stats?.allRooms?.length ?? 0} total)</span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    Comprehensive overview of all live and historical rooms with full access
                  </p>
                </div>
              </div>

              {(!stats?.allRooms || stats.allRooms.length === 0) ? (
                <div className="p-8 text-center text-slate-500 text-xs">
                  No rooms created yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                  {stats.allRooms.map((room) => (
                    <div
                      key={room.room_code}
                      className="p-4 rounded-xl bg-slate-800/50 border border-white/10 hover:border-violet-500/40 transition-all flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-base font-extrabold text-white font-mono flex items-center gap-1.5">
                            <span className="text-violet-400">#</span>
                            <span>{room.room_code}</span>
                          </span>

                          {room.is_live ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-semibold text-[10px]">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                              Live ({room.live_users_count})
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-500 bg-white/5 px-2 py-0.5 rounded-full">
                              Idle
                            </span>
                          )}
                        </div>

                        <div className="space-y-1 text-xs text-slate-300 my-3">
                          <div className="flex justify-between">
                            <span className="text-slate-500">Messages:</span>
                            <span className="font-semibold text-white">{room.message_count}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Last Active:</span>
                            <span className="text-slate-400">
                              {room.last_active ? new Date(room.last_active).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "Never"}
                            </span>
                          </div>
                          {room.live_users && room.live_users.length > 0 && (
                            <div className="pt-2">
                              <span className="text-[11px] text-slate-400 block mb-1">Participants:</span>
                              <div className="flex flex-wrap gap-1">
                                {room.live_users.map((u) => (
                                  <span
                                    key={u.socketId}
                                    className="px-2 py-0.5 rounded-md bg-violet-600/20 text-violet-300 text-[10px] font-medium"
                                  >
                                    {u.userName}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Room Action Buttons ("everything can access") */}
                      <div className="flex items-center gap-2 pt-3 border-t border-white/5 mt-2">
                        <button
                          type="button"
                          onClick={() => handleInspectRoom(room.room_code)}
                          className="flex-1 py-1.5 px-2 rounded-lg bg-violet-600/20 hover:bg-violet-600/30 border border-violet-500/30 text-violet-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                        >
                          <FiEye className="w-3.5 h-3.5" />
                          <span>View Messages</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleClearRoom(room.room_code)}
                          className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-colors cursor-pointer"
                          title="Clear messages in this room"
                        >
                          <FiTrash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: Global Announcements */}
        {activeTab === "announcements" && (
          <div className="space-y-6">
            {/* Create Announcement Form */}
            <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-4 sm:p-5 shadow-xl">
              <div className="flex items-center gap-2.5 mb-2">
                <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400">
                  <FiRadio className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-white">
                    Broadcast Global Announcement
                  </h3>
                  <p className="text-xs text-slate-400">
                    Displays prominently exclusively on the Login and Join Room screens
                  </p>
                </div>
              </div>

              <form onSubmit={handleCreateAnnouncement} className="space-y-3.5 mt-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Announcement Headline / Title
                  </label>
                  <input
                    type="text"
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    placeholder="e.g. Scheduled System Maintenance, New Games Added!"
                    className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Detailed Message Text
                  </label>
                  <textarea
                    rows={3}
                    value={annMessage}
                    onChange={(e) => setAnnMessage(e.target.value)}
                    placeholder="Type announcement details for users entering the platform..."
                    className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-500 resize-none"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-400 font-medium">Notice Category:</span>
                    {["info", "warning", "danger", "success"].map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setAnnType(t)}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer border ${
                          annType === t
                            ? "bg-violet-600 text-white border-violet-400 shadow-md"
                            : "bg-slate-800 text-slate-400 border-white/5 hover:text-white"
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>

                  <button
                    type="submit"
                    disabled={publishing}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-bold text-xs shadow-lg shadow-violet-600/30 active:scale-95 transition-all cursor-pointer flex items-center gap-2"
                  >
                    <FiBell className="w-3.5 h-3.5" />
                    <span>{publishing ? "Publishing..." : "Broadcast to All Users"}</span>
                  </button>
                </div>
              </form>
            </div>

            {/* Existing Announcements List */}
            <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-4 sm:p-5 shadow-xl">
              <h3 className="text-sm sm:text-base font-bold text-white mb-3">
                All Announcements ({announcementsList.length})
              </h3>

              {announcementsList.length === 0 ? (
                <div className="p-8 text-center text-slate-500 text-xs">
                  No announcements published yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {announcementsList.map((ann) => (
                    <div
                      key={ann.id}
                      className="p-3.5 sm:p-4 rounded-xl bg-slate-800/40 border border-white/10 flex flex-wrap items-start justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                              ann.type === "warning"
                                ? "bg-amber-500/20 text-amber-300 border-amber-500/30"
                                : ann.type === "danger"
                                ? "bg-red-500/20 text-red-300 border-red-500/30"
                                : ann.type === "success"
                                ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                                : "bg-cyan-500/20 text-cyan-300 border-cyan-500/30"
                            }`}
                          >
                            {ann.type}
                          </span>
                          <span className="text-sm font-bold text-white tracking-tight">
                            {ann.title}
                          </span>
                          <span className="text-[10px] text-slate-500">
                            {new Date(ann.created_at).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 whitespace-pre-wrap leading-relaxed">
                          {ann.message}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        {/* Toggle Active Button */}
                        <button
                          type="button"
                          onClick={() => handleToggleAnnouncement(ann.id, ann.is_active)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer border ${
                            ann.is_active
                              ? "bg-emerald-500/20 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/30"
                              : "bg-slate-700/40 border-white/10 text-slate-400 hover:text-white"
                          }`}
                        >
                          <FiPower className="w-3.5 h-3.5" />
                          <span>{ann.is_active ? "Active" : "Paused"}</span>
                        </button>

                        {/* Delete Button */}
                        <button
                          type="button"
                          onClick={() => handleDeleteAnnouncement(ann.id)}
                          className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-colors cursor-pointer"
                          title="Delete announcement"
                        >
                          <FiTrash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Room Inspector Modal ("everything can access") */}
      <AnimatePresence>
        {inspectRoomCode && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-2xl bg-slate-900 border border-violet-500/30 rounded-2xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden"
            >
              {/* Modal Header */}
              <div className="px-5 py-3.5 bg-slate-800/80 border-b border-white/10 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FiMessageSquare className="w-4 h-4 text-violet-400" />
                  <h3 className="text-sm sm:text-base font-bold text-white font-mono">
                    Room #{inspectRoomCode} Transcript ({inspectMessages.length} messages)
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectRoomCode(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <FiX className="w-5 h-5" />
                </button>
              </div>

              {/* Messages Body */}
              <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                {inspectLoading ? (
                  <div className="p-8 text-center text-slate-400 text-xs">
                    Loading messages...
                  </div>
                ) : inspectMessages.length === 0 ? (
                  <div className="p-8 text-center text-slate-500 text-xs">
                    No messages in this room.
                  </div>
                ) : (
                  inspectMessages.map((m) => (
                    <div
                      key={m.id}
                      className="p-3 rounded-xl bg-slate-800/50 border border-white/5 space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-violet-300">
                          {m.user_name || "User"} (#{m.user_id})
                        </span>
                        <span className="text-slate-500 font-mono">
                          {new Date(m.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                      <p className="text-xs text-slate-200 whitespace-pre-wrap">{m.msg}</p>
                    </div>
                  ))
                )}
              </div>

              {/* Modal Footer */}
              <div className="p-3.5 bg-slate-800/50 border-t border-white/10 flex justify-between items-center">
                <button
                  type="button"
                  onClick={() => handleClearRoom(inspectRoomCode)}
                  className="px-3 py-1.5 rounded-lg bg-red-600/20 hover:bg-red-600/30 text-red-300 border border-red-500/30 text-xs font-semibold cursor-pointer"
                >
                  Clear All Messages
                </button>
                <button
                  type="button"
                  onClick={() => setInspectRoomCode(null)}
                  className="px-4 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
