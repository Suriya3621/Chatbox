const express = require("express");
const router = express.Router();

const {
  getMessagesByRoom,
  createMessage,
  toggleReaction,
  deleteMessage,
  clearRoomMessages,
  getRecentRooms,
  togglePinMessage,
  searchMessages,
} = require("../controllers/message");

router.get("/rooms", getRecentRooms);
router.get("/room/:roomCode", getMessagesByRoom);
router.get("/room/:roomCode/search", searchMessages);
router.post("/:id/pin", togglePinMessage);
router.post("/", createMessage);
router.post("/:id/reaction", toggleReaction);
router.delete("/room/:roomCode", clearRoomMessages);
router.delete("/:id", deleteMessage);

module.exports = router;
