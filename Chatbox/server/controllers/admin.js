const crypto = require("crypto");
const { crossSite } = require("../utils/cookieOptions");
const db = require("../database/db");
const config = require("../database/config");
const {
  getLiveStats,
  kickSocket,
  kickUser,
  broadcastGlobalAnnouncement,
  broadcastGlobalAnnouncementCleared,
} = require("../socket/socketHandler");

// Simple token storage with expiration
const activeAdminTokens = new Map();

function generateAdminToken() {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = Date.now() + 24 * 60 * 60 * 1000; // 24 hours
  activeAdminTokens.set(token, expiresAt);
  return { token, expiresAt };
}

function isValidAdminToken(token) {
  if (!token) return false;
  const expiresAt = activeAdminTokens.get(token);
  if (!expiresAt) return false;
  if (Date.now() > expiresAt) {
    activeAdminTokens.delete(token);
    return false;
  }
  return true;
}

// Middleware for Admin authentication
const requireAdmin = (req, res, next) => {
  const authHeader = req.headers.authorization;
  let token = null;

  if (authHeader && authHeader.startsWith("Bearer ")) {
    token = authHeader.split(" ")[1];
  } else if (req.cookies?.admin_token) {
    token = req.cookies.admin_token;
  } else if (req.query?.admin_token) {
    token = req.query.admin_token;
  }

  if (!isValidAdminToken(token)) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized: Invalid or expired admin credentials",
    });
  }

  next();
};

// POST /api/admin/login
const adminLogin = async (req, res) => {
  try {
    const { password } = req.body;

    if (!password) {
      return res.status(400).json({ success: false, message: "Password is required" });
    }

    const expectedPassword = String(config.adminPassword || "admin123").trim();
    if (String(password).trim() !== expectedPassword) {
      return res.status(401).json({
        success: false,
        message: "Incorrect administrator password",
      });
    }

    const { token, expiresAt } = generateAdminToken();

    res.cookie("admin_token", token, {
      httpOnly: false,
      ...crossSite,
      maxAge: 24 * 60 * 60 * 1000,
      path: "/",
    });

    return res.status(200).json({
      success: true,
      message: "Admin authentication successful",
      token,
      expiresAt,
    });
  } catch (error) {
    console.error("Error in adminLogin:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/admin/verify
const verifyAdminSession = async (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Admin session is valid",
    database: db.getDatabaseStatus(),
  });
};

// GET /api/admin/stats
const getDashboardStats = async (req, res) => {
  try {
    const liveStats = getLiveStats();

    const userCountRows = await db.query("SELECT COUNT(*) AS total FROM user");
    const totalDbUsers = userCountRows?.[0]?.total || 0;

    const messageCountRows = await db.query("SELECT COUNT(*) AS total FROM message");
    const totalDbMessages = messageCountRows?.[0]?.total || 0;

    const dbRooms = await db.query(
      `SELECT room_code, COUNT(*) AS message_count, MAX(timestamp) AS last_active
       FROM message
       GROUP BY room_code
       ORDER BY last_active DESC`
    );

    const activeRoomsMap = new Map();
    liveStats.activeRooms.forEach((r) => {
      activeRoomsMap.set(Number(r.roomCode), r);
    });

    const allRoomsMerged = dbRooms.map((r) => {
      const live = activeRoomsMap.get(Number(r.room_code));
      return {
        room_code: Number(r.room_code),
        message_count: r.message_count,
        last_active: r.last_active,
        is_live: Boolean(live),
        live_users_count: live ? live.usersCount : 0,
        live_users: live ? live.users : [],
      };
    });

    // Also include any live rooms that don't have database messages yet
    liveStats.activeRooms.forEach((r) => {
      const exists = allRoomsMerged.some((ar) => Number(ar.room_code) === Number(r.roomCode));
      if (!exists) {
        allRoomsMerged.push({
          room_code: Number(r.roomCode),
          message_count: 0,
          last_active: new Date().toISOString(),
          is_live: true,
          live_users_count: r.usersCount,
          live_users: r.users,
        });
      }
    });

    const activeAnnouncements = await db.query(
      "SELECT * FROM announcement WHERE is_active = 1 ORDER BY created_at DESC LIMIT 1"
    );

    return res.status(200).json({
      success: true,
      data: {
        liveUsersCount: liveStats.liveUsersCount,
        liveUsers: liveStats.liveUsers,
        activeRoomsCount: liveStats.activeRoomsCount,
        totalDbUsers,
        totalDbMessages,
        allRooms: allRoomsMerged,
        activeAnnouncement: activeAnnouncements?.[0] || null,
        database: db.getDatabaseStatus(),
      },
    });
  } catch (error) {
    console.error("Error in getDashboardStats:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/admin/users
const getAdminUsers = async (req, res) => {
  try {
    const liveStats = getLiveStats();
    const liveUserMap = new Map();
    liveStats.liveUsers.forEach((u) => {
      if (u.userId) {
        liveUserMap.set(u.userId, u);
      }
    });

    const users = await db.query("SELECT id, name FROM user ORDER BY id ASC");

    // Enhance users with message count and live presence
    const enhancedUsers = await Promise.all(
      users.map(async (u) => {
        const msgCountRes = await db.query(
          "SELECT COUNT(*) AS total FROM message WHERE user_id = ?",
          [u.id]
        );
        const liveInfo = liveUserMap.get(u.id);
        return {
          id: u.id,
          name: u.name,
          message_count: msgCountRes?.[0]?.total || 0,
          is_live: Boolean(liveInfo),
          current_room: liveInfo?.roomCode || null,
          socket_id: liveInfo?.socketId || null,
          connected_at: liveInfo?.connectedAt || null,
        };
      })
    );

    return res.status(200).json({
      success: true,
      count: enhancedUsers.length,
      users: enhancedUsers,
    });
  } catch (error) {
    console.error("Error in getAdminUsers:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// DELETE /api/admin/user/:id
const deleteUserByAdmin = async (req, res) => {
  try {
    const userId = Number(req.params.id);
    if (!userId || isNaN(userId)) {
      return res.status(400).json({ success: false, message: "Valid user ID is required" });
    }

    const existing = await db.query("SELECT id, name FROM user WHERE id = ?", [userId]);
    if (!existing || existing.length === 0) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const targetUser = existing[0];
    const io = req.app.get("io");

    // 1. Kick any live sockets for this user
    const kickedCount = kickUser(io, userId, "Your account was deleted by an administrator");

    // 2. Clean up reactions
    await db.query(
      "DELETE FROM reaction WHERE message_id IN (SELECT id FROM message WHERE user_id = ?) OR user_id = ?",
      [userId, userId]
    );

    // 3. Clean up messages
    const deletedMsgs = await db.query("DELETE FROM message WHERE user_id = ?", [userId]);

    // 4. Delete user record
    await db.query("DELETE FROM user WHERE id = ?", [userId]);

    // 5. Notify sockets
    if (io) {
      io.emit("user_deleted", { userId, userName: targetUser.name });
    }

    return res.status(200).json({
      success: true,
      message: `User '${targetUser.name}' deleted. (${deletedMsgs.affectedRows || 0} messages deleted, ${kickedCount} live sessions terminated)`,
    });
  } catch (error) {
    console.error("Error in deleteUserByAdmin:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/admin/kick/:socketId
const kickSocketByAdmin = async (req, res) => {
  try {
    const { socketId } = req.params;
    const { reason = "Disconnected by administrator" } = req.body;
    const io = req.app.get("io");

    const success = kickSocket(io, socketId, reason);
    if (!success) {
      return res.status(404).json({ success: false, message: "Socket not found or already disconnected" });
    }

    return res.status(200).json({
      success: true,
      message: `Socket ${socketId} disconnected successfully`,
    });
  } catch (error) {
    console.error("Error in kickSocketByAdmin:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/admin/room/:roomCode/messages ("everything can access")
const getRoomMessagesByAdmin = async (req, res) => {
  try {
    const { roomCode } = req.params;
    const cleanRoomCode = String(roomCode).trim();

    const messages = await db.query(
      `SELECT 
         m.id, 
         m.user_id, 
         COALESCE(u.name, 'Deleted User') AS user_name, 
         m.room_code, 
         m.msg, 
         m.reply_to_id,
         m.is_pinned,
         rm.msg AS reply_to_msg,
         COALESCE(ru.name, 'User') AS reply_to_user_name,
         m.timestamp 
       FROM message m
       LEFT JOIN user u ON m.user_id = u.id
       LEFT JOIN message rm ON m.reply_to_id = rm.id
       LEFT JOIN user ru ON rm.user_id = ru.id
       WHERE m.room_code = ?
       ORDER BY m.timestamp ASC, m.id ASC`,
      [cleanRoomCode]
    );

    return res.status(200).json({
      success: true,
      room_code: Number(cleanRoomCode),
      count: messages.length,
      data: messages,
    });
  } catch (error) {
    console.error("Error in getRoomMessagesByAdmin:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// DELETE /api/admin/room/:roomCode
const clearRoomByAdmin = async (req, res) => {
  try {
    const { roomCode } = req.params;
    const cleanRoomCode = String(roomCode).trim();

    await db.query("DELETE FROM reaction WHERE message_id IN (SELECT id FROM message WHERE room_code = ?)", [cleanRoomCode]);
    const result = await db.query("DELETE FROM message WHERE room_code = ?", [cleanRoomCode]);

    const io = req.app.get("io");
    if (io) {
      io.to(cleanRoomCode).emit("room_messages_cleared", { roomCode: Number(cleanRoomCode) });
    }

    return res.status(200).json({
      success: true,
      message: `Cleared ${result.affectedRows || 0} messages in room ${cleanRoomCode}`,
    });
  } catch (error) {
    console.error("Error in clearRoomByAdmin:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ───── ANNOUNCEMENTS ─────

// GET /api/announcement/active (PUBLIC: for login & join room pages only)
const getActiveAnnouncement = async (req, res) => {
  try {
    const rows = await db.query(
      "SELECT id, title, message, type, is_active, created_at FROM announcement WHERE is_active = 1 ORDER BY created_at DESC LIMIT 1"
    );

    return res.status(200).json({
      success: true,
      data: rows?.[0] || null,
    });
  } catch (error) {
    console.error("Error in getActiveAnnouncement:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/admin/announcements
const getAllAnnouncements = async (req, res) => {
  try {
    const rows = await db.query("SELECT * FROM announcement ORDER BY created_at DESC");
    return res.status(200).json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    console.error("Error in getAllAnnouncements:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/admin/announcement
const createAnnouncement = async (req, res) => {
  try {
    const { title, message, type = "info", is_active = 1 } = req.body;

    if (!title || !message) {
      return res.status(400).json({
        success: false,
        message: "Title and message are required for announcement",
      });
    }

    const result = await db.query(
      "INSERT INTO announcement (title, message, type, is_active) VALUES (?, ?, ?, ?)",
      [title.trim(), message.trim(), type, is_active ? 1 : 0]
    );

    const announcement = {
      id: result.insertId,
      title: title.trim(),
      message: message.trim(),
      type,
      is_active: Boolean(is_active),
      created_at: new Date().toISOString(),
    };

    const io = req.app.get("io");
    if (is_active && io) {
      broadcastGlobalAnnouncement(io, announcement);
    }

    return res.status(201).json({
      success: true,
      message: "Announcement published successfully",
      data: announcement,
    });
  } catch (error) {
    console.error("Error in createAnnouncement:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// PUT /api/admin/announcement/:id
const toggleAnnouncement = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { is_active } = req.body;

    const existing = await db.query("SELECT * FROM announcement WHERE id = ?", [id]);
    if (!existing || existing.length === 0) {
      return res.status(404).json({ success: false, message: "Announcement not found" });
    }

    const nextState = is_active !== undefined ? (is_active ? 1 : 0) : existing[0].is_active ? 0 : 1;
    await db.query("UPDATE announcement SET is_active = ? WHERE id = ?", [nextState, id]);

    const updated = { ...existing[0], is_active: Boolean(nextState) };
    const io = req.app.get("io");

    if (nextState) {
      broadcastGlobalAnnouncement(io, updated);
    } else {
      broadcastGlobalAnnouncementCleared(io);
    }

    return res.status(200).json({
      success: true,
      message: nextState ? "Announcement activated" : "Announcement paused",
      data: updated,
    });
  } catch (error) {
    console.error("Error in toggleAnnouncement:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// DELETE /api/admin/announcement/:id
const deleteAnnouncement = async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.query("DELETE FROM announcement WHERE id = ?", [id]);

    const io = req.app.get("io");
    broadcastGlobalAnnouncementCleared(io);

    return res.status(200).json({
      success: true,
      message: "Announcement deleted",
      deletedId: id,
    });
  } catch (error) {
    console.error("Error in deleteAnnouncement:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  isValidAdminToken,
  requireAdmin,
  adminLogin,
  verifyAdminSession,
  getDashboardStats,
  getAdminUsers,
  deleteUserByAdmin,
  kickSocketByAdmin,
  getRoomMessagesByAdmin,
  clearRoomByAdmin,
  getActiveAnnouncement,
  getAllAnnouncements,
  createAnnouncement,
  toggleAnnouncement,
  deleteAnnouncement,
};
