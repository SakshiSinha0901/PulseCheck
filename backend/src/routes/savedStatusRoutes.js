// Routes for "saved status pages" (pages other people shared, kept in your own account).
// Mounted at /api/saved-status-pages in index.js. Every route needs a login ("protect").

const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const {
  saveStatusPage,
  listSavedStatusPages,
  deleteSavedStatusPage,
} = require("../controllers/savedStatusController");

const router = express.Router();

router.post("/", protect, saveStatusPage);
router.get("/", protect, listSavedStatusPages);
router.delete("/:id", protect, deleteSavedStatusPage);

module.exports = router;
