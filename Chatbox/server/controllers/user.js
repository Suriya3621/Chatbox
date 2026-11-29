const db = require("../database/db");
const { crossSite } = require("../utils/cookieOptions");

// Helper to set session cookies
const setUserCookies = (res, user) => {
  const cookieOptions = {
    httpOnly: false, // Accessible to frontend scripts
    ...crossSite,
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: "/",
  };

  const httpOnlyOptions = {
    ...cookieOptions,
    httpOnly: true, // Secure cookie for session identification
  };

  res.cookie("userId", String(user.id), httpOnlyOptions);
  res.cookie("userName", encodeURIComponent(user.name), cookieOptions);
  res.cookie("chat_session", JSON.stringify({ id: user.id, name: user.name }), httpOnlyOptions);
};

// Helper to clear session cookies
const clearUserCookies = (res) => {
  const options = { path: "/", ...crossSite };
  res.clearCookie("userId", options);
  res.clearCookie("userName", options);
  res.clearCookie("chat_session", options);
};

const createUser = async (req, res) => {
  try {
    const { name } = req.body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "name is required",
      });
    }

    const trimmedName = name.trim();

    const existingUsers = await db.query(
      "SELECT id, name FROM user WHERE name = ?",
      [trimmedName]
    );

    if (existingUsers && existingUsers.length > 0) {
      setUserCookies(res, existingUsers[0]);
      return res.status(409).json({
        success: false,
        message: "User already exists",
        data: existingUsers[0],
      });
    }

    const result = await db.query(
      "INSERT INTO user (name) VALUES (?)",
      [trimmedName]
    );

    const newUser = {
      id: result.insertId,
      name: trimmedName,
    };

    setUserCookies(res, newUser);

    return res.status(201).json({
      success: true,
      message: "User created",
      data: newUser,
    });
  } catch (error) {
    console.error("Error in createUser:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

const loginOrRegister = async (req, res) => {
  try {
    const { name } = req.body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "name is required",
      });
    }

    const trimmedName = name.trim();

    const existingUsers = await db.query(
      "SELECT id, name FROM user WHERE name = ?",
      [trimmedName]
    );

    if (existingUsers && existingUsers.length > 0) {
      const user = existingUsers[0];
      setUserCookies(res, user);

      return res.status(200).json({
        success: true,
        message: "User retrieved",
        data: user,
        isNew: false,
      });
    }

    const result = await db.query(
      "INSERT INTO user (name) VALUES (?)",
      [trimmedName]
    );

    const newUser = {
      id: result.insertId,
      name: trimmedName,
    };

    setUserCookies(res, newUser);

    return res.status(201).json({
      success: true,
      message: "User created",
      data: newUser,
      isNew: true,
    });
  } catch (error) {
    console.error("Error in loginOrRegister:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

const getCurrentUser = async (req, res) => {
  try {
    let userId = req.cookies?.userId;

    if (!userId && req.cookies?.chat_session) {
      try {
        const session = JSON.parse(req.cookies.chat_session);
        userId = session?.id;
      } catch {
        // parse error ignored
      }
    }

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "No active session cookie found",
      });
    }

    const rows = await db.query("SELECT id, name FROM user WHERE id = ?", [Number(userId)]);

    if (!rows || rows.length === 0) {
      clearUserCookies(res);
      return res.status(404).json({
        success: false,
        message: "User no longer exists in database",
      });
    }

    return res.status(200).json({
      success: true,
      data: rows[0],
    });
  } catch (error) {
    console.error("Error in getCurrentUser:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

const logoutUser = (req, res) => {
  clearUserCookies(res);
  return res.status(200).json({
    success: true,
    message: "Logged out and session cookies cleared",
  });
};

const getAllUsers = async (req, res) => {
  try {
    const users = await db.query("SELECT id, name FROM user ORDER BY id ASC");
    return res.status(200).json({
      success: true,
      count: users.length,
      users,
    });
  } catch (error) {
    console.error("Error in getAllUsers:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

const getSingleUser = async (req, res) => {
  try {
    const userId = Number(req.params.id);

    if (isNaN(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const rows = await db.query(
      "SELECT id, name FROM user WHERE id = ?",
      [userId]
    );

    if (!rows || rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      userData: rows[0],
    });
  } catch (err) {
    console.error("Error in getSingleUser:", err);
    return res.status(500).json({
      success: false,
      message: err.message || "Internal server error",
    });
  }
};

const deleteUser = async (req, res) => {
  try {
    let userId = req.params.id;

    // Support deleting by "me" using cookies
    if (userId === "me") {
      userId = req.cookies?.userId;
      if (!userId && req.cookies?.chat_session) {
        try {
          const session = JSON.parse(req.cookies.chat_session);
          userId = session?.id;
        } catch {
          // ignore
        }
      }
    }

    const numericUserId = Number(userId);
    if (!numericUserId || isNaN(numericUserId)) {
      return res.status(400).json({
        success: false,
        message: "Valid user ID is required to delete user",
      });
    }

    // Check if user exists
    const existing = await db.query("SELECT id, name FROM user WHERE id = ?", [numericUserId]);
    if (!existing || existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const userToDelete = existing[0];

    // 1. Delete reactions associated with this user's messages or reacted by this user
    try {
      await db.query(
        "DELETE FROM reaction WHERE message_id IN (SELECT id FROM message WHERE user_id = ?) OR user_id = ?",
        [numericUserId, numericUserId]
      );
    } catch (e) {
      console.warn("Could not delete reactions:", e.message);
    }

    // 2. Delete all messages sent by this user
    const deletedMsgs = await db.query("DELETE FROM message WHERE user_id = ?", [numericUserId]);

    // 3. Delete user from user table
    await db.query("DELETE FROM user WHERE id = ?", [numericUserId]);

    // 4. If deleted user was current user from cookie, clear cookies
    if (Number(req.cookies?.userId) === numericUserId) {
      clearUserCookies(res);
    }

    // 5. Notify connected sockets via IO so messages disappear lively
    const io = req.app.get("io");
    if (io) {
      io.emit("user_deleted", {
        userId: numericUserId,
        userName: userToDelete.name,
      });
    }

    return res.status(200).json({
      success: true,
      message: `User '${userToDelete.name}' and all their messages (${deletedMsgs.affectedRows || 0}) deleted successfully`,
      deletedUser: userToDelete,
    });
  } catch (error) {
    console.error("Error in deleteUser:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

module.exports = {
  createUser,
  loginOrRegister,
  getCurrentUser,
  logoutUser,
  getAllUsers,
  getSingleUser,
  deleteUser,
};
