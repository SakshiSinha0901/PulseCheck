// URLs for the Settings page. All of them need a login (the "protect" middleware).

const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const { updateProfile, changePassword, deleteAccount } = require("../controllers/accountController");

const router = express.Router();

router.patch("/", protect, updateProfile);
router.put("/password", protect, changePassword);
router.delete("/", protect, deleteAccount);

module.exports = router;
