const db = require("../database/db");

const getMessagesByRoom = async (req, res) => {
  try {
    const roomCode = req.params.roomCode;

    if (!roomCode) {
      return res.status(400).json({
        success: false,
        message: "Room code is required",
      });
    }

    const cleanRoomCode = String(roomCode).trim();
    if (!/^\d+$/.test(cleanRoomCode)) {
      return res.status(400).json({
        success: false,
        message: "room_code must be a positive whole number (no characters or decimals)",
      });
    }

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

    // Attach reactions to each message
    if (messages.length > 0) {
      const messageIds = messages.map((m) => m.id);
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

      messages.forEach((m) => {
        const grouped = reactionMap[m.id] || {};
        m.reactions = Object.entries(grouped).map(([emoji, users]) => ({
          emoji,
          count: users.length,
          users,
        }));
      });
    }

    return res.status(200).json({
      success: true,
      room_code: Number(cleanRoomCode),
      count: messages.length,
      data: messages,
    });
  } catch (error) {
    console.error("Error in getMessagesByRoom:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

const createMessage = async (req, res) => {
  try {
    const isServerMsg =
      req.body.isServer === true ||
      req.body.isSystem === true ||
      req.body.is_server === true ||
      req.body.is_system === true ||
      req.body.user_id === "server" ||
      req.body.userId === "server" ||
      req.body.user_id === "system" ||
      req.body.userId === "system";

    const roomCode = req.body.room_code || req.body.roomCode;
    const msg = (req.body.msg || req.body.message || "").toString().trim();

    if (!roomCode || !msg) {
      return res.status(400).json({
        success: false,
        message: "room_code and msg are required",
      });
    }

    const cleanRoomCode = String(roomCode).trim();
    if (!/^\d+$/.test(cleanRoomCode)) {
      return res.status(400).json({
        success: false,
        message: "room_code must be a positive whole number (no characters or decimals)",
      });
    }

    // STRICT REQUIREMENT: DO NOT INSERT SERVER/SYSTEM MESSAGES INTO THE DB
    if (isServerMsg) {
      const serverPayload = {
        id: `sys-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        isSystem: true,
        isServer: true,
        room_code: Number(cleanRoomCode),
        msg,
        reactions: [],
        timestamp: new Date().toISOString(),
      };

      const io = req.app.get("io");
      if (io) {
        io.to(cleanRoomCode).emit("receive_message", serverPayload);
        io.to(cleanRoomCode).emit("server_message", serverPayload);
      }

      return res.status(200).json({
        success: true,
        message: "Server message broadcasted ephemerally (not inserted into database)",
        data: serverPayload,
        isPersisted: false,
      });
    }

    // Normal user message: validate user_id
    const userId = Number(req.body.user_id || req.body.userId);
    if (!userId || isNaN(userId) || userId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Valid user_id is required. Server messages cannot be inserted into the database.",
      });
    }

    // Verify user exists in database
    const users = await db.query("SELECT id, name FROM user WHERE id = ?", [userId]);
    if (!users || users.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found in database",
      });
    }

    const userName = users[0].name;

    // Check optional reply context
    const replyToId = req.body.reply_to_id || req.body.replyToId ? Number(req.body.reply_to_id || req.body.replyToId) : null;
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

    // Insert user message into database
    const result = await db.query(
      "INSERT INTO message (user_id, room_code, msg, reply_to_id) VALUES (?, ?, ?, ?)",
      [userId, cleanRoomCode, msg, replyToId]
    );

    const messagePayload = {
      id: result.insertId,
      user_id: userId,
      user_name: userName,
      room_code: Number(cleanRoomCode),
      msg,
      reply_to_id: replyToId,
      reply_to_msg: replyMsg,
      reply_to_user_name: replyUserName,
      reactions: [],
      timestamp: new Date().toISOString(),
      is_pinned: false,
      isPersisted: true,
    };

    // Emit via socket
    const io = req.app.get("io");
    if (io) {
      io.to(cleanRoomCode).emit("receive_message", messagePayload);
    }

    return res.status(201).json({
      success: true,
      message: "Message sent and stored in database",
      data: messagePayload,
    });
  } catch (error) {
    console.error("Error in createMessage:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

const toggleReaction = async (req, res) => {
  try {
    const messageId = Number(req.params.id);
    const userId = Number(req.body.user_id || req.body.userId);
    const emoji = (req.body.emoji || "").toString().trim();
    const roomCode = String(req.body.room_code || req.body.roomCode || "");

    if (!messageId || !userId || !emoji) {
      return res.status(400).json({
        success: false,
        message: "messageId, user_id, and emoji are required",
      });
    }

    // Check if reaction exists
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

    // Fetch updated reactions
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

    const io = req.app.get("io");
    if (io && roomCode) {
      io.to(String(roomCode)).emit("reaction_updated", updatePayload);
    }

    return res.status(200).json({
      success: true,
      data: updatePayload,
    });
  } catch (error) {
    console.error("Error in toggleReaction:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

const deleteMessage = async (req, res) => {
  try {
    const messageId = Number(req.params.id);

    if (!messageId || isNaN(messageId)) {
      return res.status(400).json({
        success: false,
        message: "Valid message ID is required",
      });
    }

    const existing = await db.query("SELECT id, room_code, user_id FROM message WHERE id = ?", [
      messageId,
    ]);

    if (!existing || existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Message not found",
      });
    }

    const targetMessage = existing[0];
    const roomCode = targetMessage.room_code;

    // Delete associated reactions
    await db.query("DELETE FROM reaction WHERE message_id = ?", [messageId]);

    // Delete from database
    await db.query("DELETE FROM message WHERE id = ?", [messageId]);

    const io = req.app.get("io");
    if (io) {
      io.to(String(roomCode)).emit("message_deleted", {
        messageId,
        roomCode,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Message deleted successfully",
      deletedMessageId: messageId,
      roomCode,
    });
  } catch (error) {
    console.error("Error in deleteMessage:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

const clearRoomMessages = async (req, res) => {
  try {
    const roomCode = req.params.roomCode;

    if (!roomCode) {
      return res.status(400).json({
        success: false,
        message: "Room code is required",
      });
    }

    const result = await db.query("DELETE FROM message WHERE room_code = ?", [roomCode]);

    const io = req.app.get("io");
    if (io) {
      io.to(String(roomCode)).emit("room_messages_cleared", {
        roomCode: Number(roomCode) || roomCode,
      });
    }

    return res.status(200).json({
      success: true,
      message: `Cleared ${result.affectedRows || 0} messages in room ${roomCode}`,
      roomCode,
      affectedRows: result.affectedRows,
    });
  } catch (error) {
    console.error("Error in clearRoomMessages:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

const getRecentRooms = async (req, res) => {
  try {
    const rooms = await db.query(
      `SELECT 
         room_code, 
         COUNT(*) AS message_count, 
         MAX(timestamp) AS last_active
       FROM message
       GROUP BY room_code
       ORDER BY last_active DESC`
    );

    return res.status(200).json({
      success: true,
      data: rooms,
    });
  } catch (error) {
    console.error("Error in getRecentRooms:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

const togglePinMessage = async (req, res) => {
  try {
    const messageId = Number(req.params.id);
    if (!messageId || isNaN(messageId)) {
      return res.status(400).json({ success: false, message: "Valid message ID is required" });
    }

    const existing = await db.query("SELECT id, room_code, is_pinned FROM message WHERE id = ?", [messageId]);
    if (!existing || existing.length === 0) {
      return res.status(404).json({ success: false, message: "Message not found" });
    }

    const currentPin = Boolean(existing[0].is_pinned);
    const newPin = !currentPin;

    await db.query("UPDATE message SET is_pinned = ? WHERE id = ?", [newPin ? 1 : 0, messageId]);

    const roomCode = existing[0].room_code;
    const io = req.app.get("io");
    if (io) {
      io.to(String(roomCode)).emit("message_pinned", {
        messageId,
        roomCode,
        isPinned: newPin,
      });
    }

    return res.status(200).json({
      success: true,
      message: newPin ? "Message pinned" : "Message unpinned",
      data: { messageId, roomCode, isPinned: newPin },
    });
  } catch (error) {
    console.error("Error in togglePinMessage:", error);
    return res.status(500).json({ success: false, message: error.message || "Internal server error" });
  }
};

const searchMessages = async (req, res) => {
  try {
    const roomCode = req.params.roomCode;
    const queryTerm = (req.query.q || "").trim();

    if (!roomCode || !queryTerm) {
      return res.status(400).json({ success: false, message: "Room code and query param 'q' are required" });
    }

    const cleanRoomCode = String(roomCode).trim();
    const rows = await db.query(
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
       WHERE m.room_code = ? AND m.msg LIKE ?
       ORDER BY m.timestamp ASC`,
      [cleanRoomCode, `%${queryTerm}%`]
    );

    return res.status(200).json({
      success: true,
      room_code: Number(cleanRoomCode),
      query: queryTerm,
      count: rows.length,
      data: rows,
    });
  } catch (error) {
    console.error("Error in searchMessages:", error);
    return res.status(500).json({ success: false, message: error.message || "Internal server error" });
  }
};

module.exports = {
  getMessagesByRoom,
  createMessage,
  toggleReaction,
  deleteMessage,
  clearRoomMessages,
  getRecentRooms,
  togglePinMessage,
  searchMessages,
};
