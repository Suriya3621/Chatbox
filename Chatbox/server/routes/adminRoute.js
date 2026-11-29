const express = require("express");
const router = express.Router();

const {
  requireAdmin,
  adminLogin,
  verifyAdminSession,
  getDashboardStats,
  getAdminUsers,
  deleteUserByAdmin,
  kickSocketByAdmin,
  getRoomMessagesByAdmin,
  clearRoomByAdmin,
  getAllAnnouncements,
  createAnnouncement,
  toggleAnnouncement,
  deleteAnnouncement,
} = require("../controllers/admin");

// Public admin authentication
router.post("/login", adminLogin);

// Protected routes (require admin session/token)
router.use(requireAdmin);

router.get("/verify", verifyAdminSession);
router.get("/stats", getDashboardStats);
router.get("/users", getAdminUsers);
router.delete("/user/:id", deleteUserByAdmin);
router.post("/kick/:socketId", kickSocketByAdmin);
router.get("/room/:roomCode/messages", getRoomMessagesByAdmin);
router.delete("/room/:roomCode", clearRoomByAdmin);

// Announcements management
router.get("/announcements", getAllAnnouncements);
router.post("/announcement", createAnnouncement);
router.put("/announcement/:id", toggleAnnouncement);
router.delete("/announcement/:id", deleteAnnouncement);

module.exports = router;
