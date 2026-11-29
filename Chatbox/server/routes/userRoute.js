const express = require("express");
const router = express.Router();

const {
  createUser,
  loginOrRegister,
  getCurrentUser,
  logoutUser,
  getAllUsers,
  getSingleUser,
  deleteUser,
} = require("../controllers/user");

router.post("/create", createUser);
router.post("/login", loginOrRegister);
router.get("/me", getCurrentUser);
router.post("/logout", logoutUser);
router.get("/all", getAllUsers);
router.get("/get/:id", getSingleUser);
router.get("/:id", getSingleUser);
router.delete("/:id", deleteUser);

module.exports = router;
