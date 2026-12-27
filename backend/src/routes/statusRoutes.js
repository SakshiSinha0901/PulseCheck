// Routes for status pages. Mounted at /api in index.js.
//  - The two "status-pages" routes are for the logged-in owner (protected by "protect").
//  - The "status/:slug" route is PUBLIC on purpose: no "protect", so anyone with the link can read it.
//    It is read-only (GET only) and only answers for sites whose owner switched sharing on.

const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const { listStatusPages, setSharing, getPublicStatus } = require("../controllers/statusController");

const router = express.Router();

router.get("/status-pages", protect, listStatusPages);
router.put("/status-pages/:siteId", protect, setSharing);
router.get("/status/:slug", getPublicStatus);

module.exports = router;
