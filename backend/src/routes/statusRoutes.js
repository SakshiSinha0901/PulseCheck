// Routes for status pages. Mounted at /api in index.js.
//  - The two "status-pages" routes are for the logged-in owner (protected by "protect").
//  - The "status" (list of shared sites) and "status/:slug" (one page) routes are PUBLIC on purpose: no "protect", so anyone with the link can read it.
//    It is read-only (GET only) and only answers for sites whose owner switched sharing on.

const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const { listStatusPages, setSharing, getPublicStatus, listPublicStatusPages } = require("../controllers/statusController");

const router = express.Router();

router.get("/status-pages", protect, listStatusPages);
router.put("/status-pages/:siteId", protect, setSharing);
// The list comes BEFORE the one-page route. "/status" and "/status/:slug" are different paths, so
// they never clash, but keeping the exact path first makes the order easy to read.
router.get("/status", listPublicStatusPages);
router.get("/status/:slug", getPublicStatus);

module.exports = router;
