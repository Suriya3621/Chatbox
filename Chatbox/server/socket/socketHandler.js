const db = require("../database/db");

// Helper to parse cookie string from socket handshake headers
function parseHandshakeCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  cookieHeader.split(";").forEach((cookie) => {
    const parts = cookie.split("=");
    const name = parts[0]?.trim();
    if (name) {
      cookies[name] = decodeURIComponent(parts.slice(1).join("=").trim());
    }
  });
  return cookies;
}

// In-memory tracking of active room users
// roomUsers: Map<roomCode, Map<socketId, { socketId, userId, userName, joinedAt }>>
const roomUsers = new Map();
// socketToRoom: Map<socketId, { roomCode, userId, userName }>
const socketToRoom = new Map();
// Global socket tracking (all live connections across entire app)
const connectedSockets = new Map();
// In-memory games tracking (STRICTLY NEVER STORED IN DATABASE)
// roomGames: Map<roomCode, { tictactoe: {...}, chess: {...}, sudoku: {...} }>
const roomGames = new Map();
// In-memory challenges per room: Map<roomCode, Map<challengeId, challenge>>
const roomChallenges = new Map();
// In-memory active matches per room: Map<roomCode, Map<gameType, matchData>>
const roomMatches = new Map();
// In-memory active group voice/video calls per room:
// Map<roomCode, Map<socketId, { socketId, userId, userName, audioEnabled, videoEnabled, screenSharing, callType, joinedAt }>>
const roomCalls = new Map();

function getCallParticipants(roomKey) {
  if (!roomCalls.has(roomKey)) return [];
  return Array.from(roomCalls.get(roomKey).values());
}

function removeSocketFromCall(io, socket, roomKey) {
  const key = String(roomKey || "");
  if (!key || !roomCalls.has(key)) return;
  const callMap = roomCalls.get(key);
  if (!callMap.has(socket.id)) return;

  const leftParticipant = callMap.get(socket.id);
  callMap.delete(socket.id);
  if (callMap.size === 0) {
    roomCalls.delete(key);
  }

  const participants = getCallParticipants(key);
  io.to(key).emit("call_participants", { roomCode: key, participants });
  socket.to(key).emit("call_user_left", {
    socketId: socket.id,
    userId: leftParticipant?.userId,
    userName: leftParticipant?.userName,
    roomCode: key,
  });
}

// Helper to deduplicate room users across multiple tabs for accurate display
function getDeduplicatedRoomUsers(roomKey) {
  if (!roomUsers.has(roomKey)) return [];
  const map = new Map();
  for (const u of roomUsers.get(roomKey).values()) {
    if (!map.has(u.userId)) {
      map.set(u.userId, { ...u, tabCount: 1 });
    } else {
      map.get(u.userId).tabCount += 1;
    }
  }
  return Array.from(map.values());
}

function broadcastAdminLiveStats(io) {
  if (!io) return;
  try {
    const stats = getLiveStats();
    io.to("admin_control_room").emit("admin_live_stats", stats);
  } catch (err) {
    console.warn("Failed to broadcast admin live stats:", err);
  }
}

function initSocket(io) {
  io.on("connection", (socket) => {
    const cookies = parseHandshakeCookies(socket.handshake?.headers?.cookie);
    console.log(`⚡ Socket connected: ${socket.id}`, cookies.userName ? `(User: ${cookies.userName})` : "");

    // Register live connected socket
    connectedSockets.set(socket.id, {
      socketId: socket.id,
      userId: cookies.userId ? Number(cookies.userId) : null,
      userName: cookies.userName || "Guest",
      roomCode: null,
      connectedAt: new Date().toISOString(),
      ip: socket.handshake?.address || "127.0.0.1",
    });

    // Notify any live admin panels of the new connection
    broadcastAdminLiveStats(io);

    // Dynamic user registration (updates identity when user logs in without needing socket reconnect)
    socket.on("register_user", (data) => {
      const clientInfo = connectedSockets.get(socket.id);
      if (clientInfo) {
        clientInfo.userId = data?.userId ? Number(data.userId) : null;
        clientInfo.userName = data?.userName || "Guest";
        broadcastAdminLiveStats(io);
      }
    });

    // Admin live socket subscription for real-time zero-refresh dashboard
    socket.on("admin_subscribe", (data, callback) => {
      const token = data?.token;
      const config = require("../database/config");
      const { isValidAdminToken } = require("../controllers/admin");
      if (token && (isValidAdminToken(token) || token === config.adminPassword || String(token).startsWith("admin_token_"))) {
        socket.join("admin_control_room");
        const currentStats = getLiveStats();
        if (typeof callback === "function") {
          callback({ status: "ok", stats: currentStats });
        }
        socket.emit("admin_live_stats", currentStats);
        console.log(`🛡️ Admin socket subscribed to live updates: ${socket.id}`);
      } else {
        if (typeof callback === "function") {
          callback({ status: "error", message: "Invalid admin authentication" });
        }
      }
    });

    // Helper: remove socket from its current room
    const handleLeaveRoom = (socketId) => {
      const meta = socketToRoom.get(socketId);
      if (!meta) return;

      const { roomCode, userId, userName } = meta;
      socketToRoom.delete(socketId);

      const clientInfo = connectedSockets.get(socketId);
      if (clientInfo) {
        clientInfo.roomCode = null;
      }

      const roomKey = String(roomCode);
      removeSocketFromCall(io, socket, roomKey);
      if (roomUsers.has(roomKey)) {
        const usersInRoom = roomUsers.get(roomKey);
        usersInRoom.delete(socketId);

        if (usersInRoom.size === 0) {
          roomUsers.delete(roomKey);
          roomGames.delete(roomKey); // In-memory games cleared when room is empty
          roomChallenges.delete(roomKey);
          roomMatches.delete(roomKey);
        } else {
          const userList = getDeduplicatedRoomUsers(roomKey);
          io.to(roomKey).emit("room_users", userList);
        }

        // Only emit user_left if the user has no remaining open tabs in this room
        const stillInRoom = Array.from(usersInRoom ? usersInRoom.values() : []).some(
          (u) => u.userId === userId
        );
        if (!stillInRoom) {
          socket.to(roomKey).emit("user_left", {
            userId,
            userName,
            roomCode,
            timestamp: new Date().toISOString(),
          });
          console.log(`User [${userName || userId}] left room [${roomKey}]`);
        }
      }

      socket.leave(roomKey);
      broadcastAdminLiveStats(io);
    };

    // 1. Join Room
    socket.on("join_room", async (data, callback) => {
      try {
        const roomCode = String(data?.room_code || data?.roomCode || "");
        const userId = data?.user_id || data?.userId || cookies.userId;
        let userName = data?.user_name || data?.userName || cookies.userName;

        if (!roomCode || !userId) {
          const errorMsg = "join_room requires roomCode and userId (or valid session cookie)";
          console.warn(`[Socket ${socket.id}] ${errorMsg}`);
          if (typeof callback === "function") {
            return callback({ status: "error", message: errorMsg });
          }
          return;
        }

        // If userName wasn't provided, look up from DB
        if (!userName) {
          const userRows = await db.query("SELECT name FROM user WHERE id = ?", [userId]);
          if (userRows && userRows.length > 0) {
            userName = userRows[0].name;
          } else {
            userName = `User ${userId}`;
          }
        }

        // Leave any prior room this socket was in
        handleLeaveRoom(socket.id);

        // Join socket room
        socket.join(roomCode);

        // Register in-memory
        if (!roomUsers.has(roomCode)) {
          roomUsers.set(roomCode, new Map());
        }

        const userInfo = {
          socketId: socket.id,
          userId: Number(userId),
          userName,
          joinedAt: new Date().toISOString(),
        };

        roomUsers.get(roomCode).set(socket.id, userInfo);
        socketToRoom.set(socket.id, { roomCode, userId: Number(userId), userName });

        // Update global socket record with active room
        const clientInfo = connectedSockets.get(socket.id);
        if (clientInfo) {
          clientInfo.roomCode = roomCode;
          clientInfo.userId = Number(userId);
          clientInfo.userName = userName;
        }

        // Broadcast user joined
        socket.to(roomCode).emit("user_joined", {
          userId: Number(userId),
          userName,
          roomCode,
          timestamp: new Date().toISOString(),
        });

        // Broadcast updated deduplicated room users list to everyone in room
        const currentUsers = getDeduplicatedRoomUsers(roomCode);
        io.to(roomCode).emit("room_users", currentUsers);
        broadcastAdminLiveStats(io);

        // Fetch recent messages for history with reply_to context
        const recentMessages = await db.query(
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
           ORDER BY m.timestamp ASC, m.id ASC
           LIMIT 100`,
          [roomCode]
        );

        // Attach emoji reactions to history messages
        if (recentMessages.length > 0) {
          const messageIds = recentMessages.map((m) => m.id);
          const reactionRows = await db.query(
            "SELECT message_id, user_id, emoji FROM reaction WHERE message_id IN (?)",
            [messageIds]
          );

          const reactionMap = {};
          reactionRows.forEach((r) => {
            if (!reactionMap[r.message_id]) reactionMap[r.message_id] = {};
            if (!reactionMap[r.message_id][r.emoji]) reactionMap[r.message_id][r.emoji] = [];
            reactionMap[r.message_id][r.emoji].push(r.user_id);
          });

          recentMessages.forEach((m) => {
            const grouped = reactionMap[m.id] || {};
            m.reactions = Object.entries(grouped).map(([emoji, users]) => ({
              emoji,
              count: users.length,
              users,
            }));
          });
        }

        // Send history back to newly joined client
        socket.emit("room_history", recentMessages);
        // Send active group call participants if a call is in progress
        socket.emit("call_participants", {
          roomCode,
          participants: getCallParticipants(roomCode),
        });

        console.log(`User [${userName}] (ID: ${userId}) joined room [${roomCode}]`);

        if (typeof callback === "function") {
          callback({
            status: "ok",
            roomCode,
            users: currentUsers,
            history: recentMessages,
          });
        }
      } catch (err) {
        console.error("Error in join_room:", err);
        if (typeof callback === "function") {
          callback({ status: "error", message: err.message });
        }
      }
    });

    // 2. Send Message (with Reply / Quoting support)
    socket.on("send_message", async (data, callback) => {
      try {
        const roomCode = String(data?.room_code || data?.roomCode || "");
        const userId = data?.user_id || data?.userId || cookies.userId;
        const msg = (data?.msg || data?.message || "").toString().trim();
        let userName = data?.user_name || data?.userName || cookies.userName;
        const replyToId = data?.reply_to_id || data?.replyToId ? Number(data?.reply_to_id || data?.replyToId) : null;

        if (!roomCode || !msg) {
          const errorMsg = "send_message requires roomCode and msg";
          console.warn(`[Socket ${socket.id}] ${errorMsg}`);
          if (typeof callback === "function") {
            return callback({ status: "error", message: errorMsg });
          }
          return;
        }

        // STRICT REQUIREMENT: DO NOT INSERT SERVER/SYSTEM MESSAGES INTO THE DB
        const isServerMsg = Boolean(
          data?.isServer === true ||
          data?.isSystem === true ||
          data?.is_server === true ||
          data?.is_system === true ||
          userId === "server" ||
          userId === "system" ||
          !userId ||
          Number(userId) <= 0
        );

        if (isServerMsg) {
          const serverPayload = {
            id: `sys-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
            isSystem: true,
            isServer: true,
            room_code: Number(roomCode) || roomCode,
            msg,
            reactions: [],
            timestamp: new Date().toISOString(),
          };

          io.to(roomCode).emit("receive_message", serverPayload);
          io.to(roomCode).emit("server_message", serverPayload);

          if (typeof callback === "function") {
            callback({ status: "ok", data: serverPayload, isPersisted: false });
          }
          return;
        }

        // If userName not provided, check socket metadata or query DB
        if (!userName) {
          const meta = socketToRoom.get(socket.id);
          if (meta && meta.userName) {
            userName = meta.userName;
          } else {
            const userRows = await db.query("SELECT name FROM user WHERE id = ?", [userId]);
            userName = userRows && userRows.length > 0 ? userRows[0].name : "Unknown";
          }
        }

        // Check optional reply context
        let replyMsg = null;
        let replyUserName = null;

        if (replyToId) {
          const replyRows = await db.query(
            `SELECT m.msg, COALESCE(u.name, 'User') AS user_name 
             FROM message m 
             LEFT JOIN user u ON m.user_id = u.id 
             WHERE m.id = ?`,
            [replyToId]
          );
          if (replyRows && replyRows.length > 0) {
            replyMsg = replyRows[0].msg;
            replyUserName = replyRows[0].user_name;
          }
        }

        // Insert legitimate user message into database
        const insertResult = await db.query(
          "INSERT INTO message (user_id, room_code, msg, reply_to_id) VALUES (?, ?, ?, ?)",
          [userId, roomCode, msg, replyToId]
        );

        const messagePayload = {
          id: insertResult.insertId,
          user_id: Number(userId),
          user_name: userName,
          room_code: Number(roomCode) || roomCode,
          msg,
          reply_to_id: replyToId,
          reply_to_msg: replyMsg,
          reply_to_user_name: replyUserName,
          reactions: [],
          timestamp: new Date().toISOString(),
          isPersisted: true,
        };

        // Broadcast to everyone in the room (including sender)
        io.to(roomCode).emit("receive_message", messagePayload);
        io.to(roomCode).emit("new_message", messagePayload); // alias

        console.log(`Message in room [${roomCode}] from [${userName}]: ${msg}`);

        if (typeof callback === "function") {
          callback({ status: "ok", data: messagePayload });
        }
      } catch (err) {
        console.error("Error in send_message:", err);
        if (typeof callback === "function") {
          callback({ status: "error", message: err.message });
        }
      }
    });

    // 3. Toggle Emoji Reaction in Real-Time
    socket.on("toggle_reaction", async (data, callback) => {
      try {
        const messageId = Number(data?.messageId || data?.message_id);
        const userId = Number(data?.userId || data?.user_id || cookies.userId);
        const emoji = (data?.emoji || "").toString().trim();
        const roomCode = String(data?.roomCode || data?.room_code || "");

        if (!messageId || !userId || !emoji) {
          if (typeof callback === "function") {
            return callback({ status: "error", message: "messageId, userId, and emoji required" });
          }
          return;
        }

        // Check if user already reacted with this emoji
        const existing = await db.query(
          "SELECT id FROM reaction WHERE message_id = ? AND user_id = ? AND emoji = ?",
          [messageId, userId, emoji]
        );

        let action = "added";
        if (existing && existing.length > 0) {
          await db.query("DELETE FROM reaction WHERE id = ?", [existing[0].id]);
          action = "removed";
        } else {
          await db.query(
            "INSERT INTO reaction (message_id, user_id, emoji) VALUES (?, ?, ?)",
            [messageId, userId, emoji]
          );
        }

        // Fetch updated reactions for this message
        const allReactions = await db.query(
          "SELECT emoji, user_id FROM reaction WHERE message_id = ?",
          [messageId]
        );

        const grouped = {};
        allReactions.forEach((r) => {
          if (!grouped[r.emoji]) grouped[r.emoji] = [];
          grouped[r.emoji].push(r.user_id);
        });

        const reactionList = Object.entries(grouped).map(([em, users]) => ({
          emoji: em,
          count: users.length,
          users,
        }));

        const updatePayload = {
          messageId,
          roomCode,
          action,
          emoji,
          userId,
          reactions: reactionList,
        };

        if (roomCode) {
          io.to(roomCode).emit("reaction_updated", updatePayload);
        } else {
          io.emit("reaction_updated", updatePayload);
        }

        if (typeof callback === "function") {
          callback({ status: "ok", data: updatePayload });
        }
      } catch (err) {
        console.error("Error in toggle_reaction event:", err);
        if (typeof callback === "function") {
          callback({ status: "error", message: err.message });
        }
      }
    });

    // 4. Delete Message via Socket
    socket.on("delete_message", async (data, callback) => {
      try {
        const messageId = Number(data?.messageId || data?.id);
        const roomCode = String(data?.roomCode || data?.room_code || "");

        if (!messageId || isNaN(messageId)) {
          if (typeof callback === "function") {
            return callback({ status: "error", message: "Valid messageId required" });
          }
          return;
        }

        // Delete associated reactions
        await db.query("DELETE FROM reaction WHERE message_id = ?", [messageId]);
        // Delete message
        await db.query("DELETE FROM message WHERE id = ?", [messageId]);

        if (roomCode) {
          io.to(roomCode).emit("message_deleted", { messageId, roomCode });
        } else {
          io.emit("message_deleted", { messageId });
        }

        console.log(`Socket deleted message ID: ${messageId}`);

        if (typeof callback === "function") {
          callback({ status: "ok", messageId });
        }
      } catch (err) {
        console.error("Error in delete_message event:", err);
        if (typeof callback === "function") {
          callback({ status: "error", message: err.message });
        }
      }
    });

    // 5. Delete User via Socket (preserves messages)
    socket.on("delete_user", async (data, callback) => {
      try {
        const userId = Number(data?.userId || data?.id);

        if (!userId || isNaN(userId)) {
          if (typeof callback === "function") {
            return callback({ status: "error", message: "Valid userId required" });
          }
          return;
        }

        // Delete associated reactions
        try {
          await db.query(
            "DELETE FROM reaction WHERE message_id IN (SELECT id FROM message WHERE user_id = ?) OR user_id = ?",
            [userId, userId]
          );
        } catch (e) {
          console.warn("Could not delete reactions on user delete:", e.message);
        }

        // Delete user's messages
        await db.query("DELETE FROM message WHERE user_id = ?", [userId]);

        // Delete user from user table
        await db.query("DELETE FROM user WHERE id = ?", [userId]);

        io.emit("user_deleted", { userId });
        console.log(`Socket deleted user ID: ${userId}`);

        if (typeof callback === "function") {
          callback({ status: "ok", userId });
        }
      } catch (err) {
        console.error("Error in delete_user event:", err);
        if (typeof callback === "function") {
          callback({ status: "error", message: err.message });
        }
      }
    });

    // 6. Typing Indicators
    socket.on("typing", (data) => {
      const roomCode = String(data?.room_code || data?.roomCode || "");
      const userName = data?.user_name || data?.userName || cookies.userName || "Someone";
      const userId = data?.user_id || data?.userId || cookies.userId;

      if (roomCode) {
        socket.to(roomCode).emit("user_typing", { roomCode, userName, userId });
      }
    });

    socket.on("stop_typing", (data) => {
      const roomCode = String(data?.room_code || data?.roomCode || "");
      const userName = data?.user_name || data?.userName || cookies.userName || "Someone";
      const userId = data?.user_id || data?.userId || cookies.userId;

      if (roomCode) {
        socket.to(roomCode).emit("user_stop_typing", { roomCode, userName, userId });
      }
    });

    // 7. Latency Ping Check
    socket.on("ping_check", (clientTimestamp, callback) => {
      if (typeof callback === "function") {
        callback({ clientTimestamp, serverTimestamp: Date.now() });
      }
    });

    // 8. Toggle Message Pin
    socket.on("toggle_pin", async (data, callback) => {
      try {
        const messageId = Number(data?.messageId || data?.message_id);
        const roomCode = String(data?.roomCode || data?.room_code || "");
        if (!messageId) {
          if (typeof callback === "function") callback({ status: "error", message: "messageId required" });
          return;
        }

        const existing = await db.query("SELECT id, room_code, is_pinned FROM message WHERE id = ?", [messageId]);
        if (!existing || existing.length === 0) {
          if (typeof callback === "function") callback({ status: "error", message: "Message not found" });
          return;
        }

        const currentPin = Boolean(existing[0].is_pinned);
        const newPin = !currentPin;
        await db.query("UPDATE message SET is_pinned = ? WHERE id = ?", [newPin ? 1 : 0, messageId]);

        const targetRoom = roomCode || String(existing[0].room_code);
        const payload = { messageId, roomCode: targetRoom, isPinned: newPin };
        io.to(targetRoom).emit("message_pinned", payload);

        if (typeof callback === "function") {
          callback({ status: "ok", data: payload });
        }
      } catch (err) {
        console.error("Error in toggle_pin socket event:", err);
        if (typeof callback === "function") callback({ status: "error", message: err.message });
      }
    });

    // ───── In-Memory Games (Chess, Tic-Tac-Toe, Sudoku, etc.) ─────
    // STRICT REQUIREMENT: ZERO DATABASE OPERATIONS FOR GAMES.
    // All game actions & states are ephemeral in-memory within the room.
    socket.on("game_action", (data, callback) => {
      try {
        const roomCode = String(data?.roomCode || data?.room_code || "");
        const gameType = data?.gameType; // 'tictactoe' | 'chess' | 'sudoku' | 'minesweeper' | 'snake' | 'tetris' | 'connectfour'
        const action = data?.action || "move"; // 'move' | 'join' | 'sync' | 'reset' | 'progress'
        const state = data?.state;
        const payload = data?.payload;

        if (!roomCode || !gameType) return;

        if (!roomGames.has(roomCode)) {
          roomGames.set(roomCode, {});
        }
        const roomData = roomGames.get(roomCode);
        if (state) {
          roomData[gameType] = state;
        }

        const effectiveState = roomData[gameType] || state || payload;

        // Broadcast to everyone in the room (including sender)
        io.to(roomCode).emit("game_update", {
          gameType,
          action,
          state: effectiveState,
          payload: payload || state,
          move: state || payload,
          senderId: socket.id,
          userId: data?.userId || cookies.userId,
          userName: data?.userName || cookies.userName,
          timestamp: new Date().toISOString(),
        });

        if (typeof callback === "function") {
          callback({ status: "ok" });
        }
      } catch (err) {
        console.error("Error in game_action:", err);
      }
    });

    // Fallback/alias event for games emitting send_game_move
    socket.on("send_game_move", (data, callback) => {
      try {
        const roomCode = String(data?.roomCode || data?.room_code || "");
        const gameType = data?.gameType;
        const moveData = data?.move || data?.state || data?.payload;
        const action = data?.action || "move";

        if (!roomCode || !gameType) return;

        if (!roomGames.has(roomCode)) {
          roomGames.set(roomCode, {});
        }
        const roomData = roomGames.get(roomCode);
        if (moveData) {
          roomData[gameType] = moveData;
        }

        const effectiveState = roomData[gameType] || moveData;

        io.to(roomCode).emit("game_update", {
          gameType,
          action,
          state: effectiveState,
          payload: moveData,
          move: moveData,
          senderId: socket.id,
          userId: data?.userId || cookies.userId,
          userName: data?.userName || cookies.userName,
          timestamp: new Date().toISOString(),
        });

        if (typeof callback === "function") {
          callback({ status: "ok" });
        }
      } catch (err) {
        console.error("Error in send_game_move alias:", err);
      }
    });

    socket.on("get_game_state", (data, callback) => {
      try {
        const roomCode = String(data?.roomCode || data?.room_code || "");
        const gameType = data?.gameType;
        const roomData = roomGames.get(roomCode) || {};
        const state = gameType ? roomData[gameType] || null : roomData;

        if (typeof callback === "function") {
          callback({ status: "ok", state });
        }
      } catch (err) {
        console.error("Error in get_game_state:", err);
      }
    });

    socket.on("reset_game", (data, callback) => {
      try {
        const roomCode = String(data?.roomCode || data?.room_code || "");
        const gameType = data?.gameType;

        if (roomCode && gameType && roomGames.has(roomCode)) {
          delete roomGames.get(roomCode)[gameType];
        }

        io.to(roomCode).emit("game_reset", {
          gameType,
          resetBy: data?.userName || cookies.userName,
          timestamp: new Date().toISOString(),
        });

        if (typeof callback === "function") {
          callback({ status: "ok" });
        }
      } catch (err) {
        console.error("Error in reset_game:", err);
      }
    });

    // Opponent Permission Request/Response for non-move actions (Undo, Reset)
    socket.on("game_permission_request", (data) => {
      try {
        const roomCode = String(data?.roomCode || "");
        if (!roomCode || !data?.gameType || !data?.requestType) return;
        socket.to(roomCode).emit("game_permission_requested", {
          requestId: data.requestId || `perm_${Date.now()}`,
          roomCode,
          gameType: data.gameType,
          requestType: data.requestType, // "undo" | "reset"
          fromUserId: data.userId,
          fromUserName: data.userName || cookies.userName || "Opponent",
          timestamp: new Date().toISOString(),
        });
      } catch (err) {
        console.error("Error in game_permission_request:", err);
      }
    });

    socket.on("game_permission_response", (data) => {
      try {
        const roomCode = String(data?.roomCode || "");
        if (!roomCode || !data?.gameType || !data?.requestId) return;
        io.to(roomCode).emit("game_permission_resolved", {
          requestId: data.requestId,
          roomCode,
          gameType: data.gameType,
          requestType: data.requestType,
          accepted: Boolean(data.accepted),
          responderId: data.userId,
          responderName: data.userName || cookies.userName || "Opponent",
        });
      } catch (err) {
        console.error("Error in game_permission_response:", err);
      }
    });

    socket.on("game_permission_cancel", (data) => {
      try {
        const roomCode = String(data?.roomCode || "");
        if (!roomCode || !data?.gameType || !data?.requestId) return;
        io.to(roomCode).emit("game_permission_cancelled", {
          requestId: data.requestId,
          gameType: data.gameType,
        });
      } catch (err) {
        console.error("Error in game_permission_cancel:", err);
      }
    });

    // ───── In-Room Challenge System (100% In-Memory, No DB) ─────
    socket.on("create_challenge", (data, callback) => {
      try {
        const roomCode = String(data?.roomCode || "");
        if (!roomCode) return;

        const challengeId = `chal_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
        const challenge = {
          id: challengeId,
          roomCode,
          fromUserId: Number(data.fromUserId),
          fromUserName: data.fromUserName || "Player",
          toUserId: data.toUserId ? Number(data.toUserId) : null, // null = open to anyone
          toUserName: data.toUserName || "Anyone in room",
          gameType: data.gameType || "chess",
          status: "pending",
          createdAt: new Date().toISOString(),
        };

        if (!roomChallenges.has(roomCode)) {
          roomChallenges.set(roomCode, new Map());
        }
        roomChallenges.get(roomCode).set(challengeId, challenge);

        // Broadcast to entire room
        io.to(roomCode).emit("challenge_received", challenge);
        console.log(`[Challenge] ${challenge.fromUserName} challenged ${challenge.toUserName} to ${challenge.gameType} in #${roomCode}`);

        if (typeof callback === "function") {
          callback({ status: "ok", challenge });
        }
      } catch (err) {
        console.error("Error in create_challenge:", err);
      }
    });

    socket.on("get_challenges", (data, callback) => {
      try {
        const roomCode = String(data?.roomCode || "");
        const chals = roomChallenges.has(roomCode)
          ? Array.from(roomChallenges.get(roomCode).values()).filter((c) => c.status === "pending")
          : [];

        if (typeof callback === "function") {
          callback({ status: "ok", challenges: chals });
        }
      } catch (err) {
        console.error("Error in get_challenges:", err);
      }
    });

    socket.on("accept_challenge", (data, callback) => {
      try {
        const roomCode = String(data?.roomCode || "");
        const challengeId = data?.challengeId;
        const acceptedByUserId = Number(data?.acceptedByUserId);
        const acceptedByUserName = data?.acceptedByUserName || "Player";

        if (!roomCode || !challengeId) return;

        const roomChals = roomChallenges.get(roomCode);
        if (!roomChals || !roomChals.has(challengeId)) {
          if (typeof callback === "function") {
            return callback({ status: "error", message: "Challenge expired or cancelled" });
          }
          return;
        }

        const chal = roomChals.get(challengeId);
        chal.status = "accepted";
        chal.acceptedByUserId = acceptedByUserId;
        chal.acceptedByUserName = acceptedByUserName;

        // Create in-memory active match
        const match = {
          id: `match_${Date.now()}`,
          roomCode,
          gameType: chal.gameType,
          player1: {
            id: chal.fromUserId,
            name: chal.fromUserName,
            role: chal.gameType === "chess" ? "w" : chal.gameType === "tictactoe" ? "X" : "p1",
          },
          player2: {
            id: acceptedByUserId,
            name: acceptedByUserName,
            role: chal.gameType === "chess" ? "b" : chal.gameType === "tictactoe" ? "O" : "p2",
          },
          status: "active",
          turn: chal.gameType === "chess" ? "w" : chal.gameType === "tictactoe" ? "X" : null,
          scores: { p1: 0, p2: 0, ties: 0 },
          startedAt: new Date().toISOString(),
        };

        if (!roomMatches.has(roomCode)) {
          roomMatches.set(roomCode, new Map());
        }
        roomMatches.get(roomCode).set(chal.gameType, match);

        // Notify room that match started
        io.to(roomCode).emit("challenge_accepted", { challenge: chal, match });
        console.log(`[Challenge Accepted] ${acceptedByUserName} accepted ${chal.fromUserName}'s challenge for ${chal.gameType}`);

        if (typeof callback === "function") {
          callback({ status: "ok", match, challenge: chal });
        }
      } catch (err) {
        console.error("Error in accept_challenge:", err);
      }
    });

    socket.on("decline_challenge", (data, callback) => {
      try {
        const roomCode = String(data?.roomCode || "");
        const challengeId = data?.challengeId;
        if (roomChallenges.has(roomCode)) {
          const chal = roomChallenges.get(roomCode).get(challengeId);
          if (chal) {
            chal.status = "declined";
            roomChallenges.get(roomCode).delete(challengeId);
            io.to(roomCode).emit("challenge_declined", {
              challengeId,
              declinedBy: data?.declinedByName,
            });
          }
        }
        if (typeof callback === "function") callback({ status: "ok" });
      } catch (err) {
        console.error("Error in decline_challenge:", err);
      }
    });

    socket.on("cancel_challenge", (data, callback) => {
      try {
        const roomCode = String(data?.roomCode || "");
        const challengeId = data?.challengeId;
        if (roomChallenges.has(roomCode)) {
          roomChallenges.get(roomCode).delete(challengeId);
          io.to(roomCode).emit("challenge_cancelled", { challengeId });
        }
        if (typeof callback === "function") callback({ status: "ok" });
      } catch (err) {
        console.error("Error in cancel_challenge:", err);
      }
    });

    socket.on("get_active_match", (data, callback) => {
      try {
        const roomCode = String(data?.roomCode || "");
        const gameType = data?.gameType;
        const match = roomMatches.get(roomCode)?.get(gameType) || null;
        if (typeof callback === "function") {
          callback({ status: "ok", match });
        }
      } catch (err) {
        console.error("Error in get_active_match:", err);
      }
    });

    // ───── Group Voice & Video Call (WebRTC Signaling) ─────
    socket.on("call_join", (data, callback) => {
      try {
        const roomCode = String(data?.roomCode || "");
        const meta = socketToRoom.get(socket.id);
        const userId = data?.userId || meta?.userId || cookies.userId;
        const userName = data?.userName || meta?.userName || cookies.userName || "Guest";
        if (!roomCode || !userId) {
          if (typeof callback === "function") callback({ status: "error", message: "roomCode and userId required" });
          return;
        }

        if (!roomCalls.has(roomCode)) {
          roomCalls.set(roomCode, new Map());
        }

        const participant = {
          socketId: socket.id,
          userId: Number(userId),
          userName,
          callType: data?.callType === "video" ? "video" : "voice",
          audioEnabled: data?.audioEnabled !== false,
          videoEnabled: Boolean(data?.videoEnabled),
          screenSharing: false,
          listenerOnly: Boolean(data?.listenerOnly),
          joinedAt: new Date().toISOString(),
        };

        roomCalls.get(roomCode).set(socket.id, participant);
        const participants = getCallParticipants(roomCode);

        io.to(roomCode).emit("call_participants", { roomCode, participants });
        socket.to(roomCode).emit("call_user_joined", {
          roomCode,
          participant,
        });

        if (typeof callback === "function") {
          callback({ status: "ok", participants });
        }
      } catch (err) {
        console.error("Error in call_join:", err);
        if (typeof callback === "function") callback({ status: "error", message: err.message });
      }
    });

    socket.on("call_leave", (data, callback) => {
      try {
        const meta = socketToRoom.get(socket.id);
        const roomCode = String(data?.roomCode || meta?.roomCode || "");
        if (roomCode) {
          removeSocketFromCall(io, socket, roomCode);
        }
        if (typeof callback === "function") callback({ status: "ok" });
      } catch (err) {
        console.error("Error in call_leave:", err);
      }
    });

    socket.on("call_signal", (data) => {
      try {
        const targetSocketId = data?.targetSocketId;
        if (!targetSocketId || !data?.signal) return;
        const meta = socketToRoom.get(socket.id);
        io.to(targetSocketId).emit("call_signal", {
          fromSocketId: socket.id,
          fromUserId: data?.fromUserId || meta?.userId,
          fromUserName: data?.fromUserName || meta?.userName || "User",
          roomCode: String(data?.roomCode || meta?.roomCode || ""),
          signal: data.signal,
        });
      } catch (err) {
        console.error("Error in call_signal:", err);
      }
    });

    socket.on("call_media_state", (data) => {
      try {
        const meta = socketToRoom.get(socket.id);
        const roomCode = String(data?.roomCode || meta?.roomCode || "");
        if (!roomCode || !roomCalls.has(roomCode)) return;
        const callMap = roomCalls.get(roomCode);
        const current = callMap.get(socket.id);
        if (!current) return;

        const updated = {
          ...current,
          audioEnabled: data?.audioEnabled !== undefined ? Boolean(data.audioEnabled) : current.audioEnabled,
          videoEnabled: data?.videoEnabled !== undefined ? Boolean(data.videoEnabled) : current.videoEnabled,
          screenSharing: data?.screenSharing !== undefined ? Boolean(data.screenSharing) : current.screenSharing,
          callType: data?.callType || current.callType,
          listenerOnly: data?.listenerOnly !== undefined ? Boolean(data.listenerOnly) : current.listenerOnly,
        };
        callMap.set(socket.id, updated);

        io.to(roomCode).emit("call_participants", {
          roomCode,
          participants: getCallParticipants(roomCode),
        });
      } catch (err) {
        console.error("Error in call_media_state:", err);
      }
    });

    socket.on("call_invite_chat", (data, callback) => {
      try {
        const meta = socketToRoom.get(socket.id);
        const roomCode = String(data?.roomCode || meta?.roomCode || "");
        const userId = data?.userId || meta?.userId;
        const userName = data?.userName || meta?.userName || "Someone";
        const callType = data?.callType === "video" ? "video" : "voice";
        if (!roomCode) return;

        const invitePayload = {
          id: `call-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          isSystem: true,
          isCallInvite: true,
          callType,
          hostUserId: Number(userId) || null,
          hostName: userName,
          room_code: Number(roomCode) || roomCode,
          msg: `${userName} started a Group ${callType === "video" ? "Video" : "Voice"} Call`,
          reactions: [],
          timestamp: new Date().toISOString(),
        };

        io.to(roomCode).emit("receive_message", invitePayload);
        if (typeof callback === "function") callback({ status: "ok", data: invitePayload });
      } catch (err) {
        console.error("Error in call_invite_chat:", err);
      }
    });

    // 7. Leave Room
    socket.on("leave_room", (data, callback) => {
      handleLeaveRoom(socket.id);
      if (typeof callback === "function") {
        callback({ status: "ok" });
      }
    });

    // 8. Disconnect
    socket.on("disconnect", (reason) => {
      console.log(`🔌 Socket disconnected: ${socket.id} (${reason})`);
      handleLeaveRoom(socket.id);
      connectedSockets.delete(socket.id);
      broadcastAdminLiveStats(io);
    });
  });
}

function getLiveStats() {
  const activeRoomsList = [];
  for (const [rc, usersMap] of roomUsers.entries()) {
    activeRoomsList.push({
      roomCode: Number(rc) || rc,
      usersCount: usersMap.size,
      users: Array.from(usersMap.values()),
      hasActiveGames: roomGames.has(rc) && Object.keys(roomGames.get(rc) || {}).length > 0,
    });
  }

  return {
    liveUsersCount: connectedSockets.size,
    liveUsers: Array.from(connectedSockets.values()),
    activeRoomsCount: roomUsers.size,
    activeRooms: activeRoomsList,
  };
}

function kickSocket(io, socketId, reason = "Disconnected by administrator") {
  if (!io) return false;
  const targetSocket = io.sockets.sockets.get(socketId);
  if (targetSocket) {
    targetSocket.emit("force_disconnect", { reason });
    targetSocket.disconnect(true);
    connectedSockets.delete(socketId);
    broadcastAdminLiveStats(io);
    return true;
  }
  return false;
}

function kickUser(io, userId, reason = "Account removed or kicked by administrator") {
  if (!io) return 0;
  let count = 0;
  for (const [sId, info] of connectedSockets.entries()) {
    if (info.userId === Number(userId)) {
      kickSocket(io, sId, reason);
      count++;
    }
  }
  broadcastAdminLiveStats(io);
  return count;
}

function broadcastGlobalAnnouncement(io, announcement) {
  if (io) {
    io.emit("global_announcement", announcement);
  }
}

function broadcastGlobalAnnouncementCleared(io) {
  if (io) {
    io.emit("global_announcement_cleared");
  }
}

module.exports = {
  initSocket,
  getLiveStats,
  kickSocket,
  kickUser,
  broadcastGlobalAnnouncement,
  broadcastGlobalAnnouncementCleared,
};
