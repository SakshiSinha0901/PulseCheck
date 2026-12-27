// This is the starting point of our backend server.

require("dotenv").config();
const express = require("express");
const cors = require("cors");
const authRoutes = require("./routes/authRoutes");
const siteRoutes = require("./routes/siteRoutes");
const accountRoutes = require("./routes/accountRoutes");
const statusRoutes = require("./routes/statusRoutes");
const savedStatusRoutes = require("./routes/savedStatusRoutes");
const { startCheckerJob } = require("./jobs/checkerJob");

const app = express();

// CORS = the browser rule about which website addresses may talk to this server.
// Before: everyone was allowed. Now only your own website is. Add the live website address
// in FRONTEND_URL (on Render). Several addresses can be separated by commas.
// Requests that do not come from a browser page (Postman, the server itself) are not affected.
const allowedOrigins = [
  "http://localhost:5173",
  ...(process.env.FRONTEND_URL || "")
    .split(",")
    .map((address) => address.trim().replace(/\/+$/, ""))
    .filter(Boolean),
];
// While you develop on your own computer, Vite sometimes starts on port 5174 or 5175 (when 5173 is
// still busy with an older copy). Those would be blocked, and the website would wrongly say
// "Cannot reach the server". So outside production we accept localhost on ANY port.
// On Render (NODE_ENV=production) this extra rule is off, so only your real website is allowed.
const isLocalDevAddress = (origin) => /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      if (process.env.NODE_ENV !== "production" && isLocalDevAddress(origin)) return callback(null, true);
      return callback(null, false);
    },
  })
);
app.use(express.json());

// A simple "is the server alive" check - visit http://localhost:5000/ to test it.
app.get("/", (req, res) => {
  res.json({ message: "PulseCheck backend is running." });
});

// Any URL starting with /api/auth (like /api/auth/signup) goes to authRoutes.js
app.use("/api/auth", authRoutes);

// Any URL starting with /api/sites goes to siteRoutes.js (all protected by login)
app.use("/api/sites", siteRoutes);

// Any URL starting with /api/account (profile, password, delete account) goes to accountRoutes.js
app.use("/api/account", accountRoutes);

// Status pages: /api/status-pages (owner, login needed) and /api/status/:slug (public, no login).
// The public route is read-only. CORS above is unchanged, so only our own website may call it from a browser page.
app.use("/api", statusRoutes);

// Saved status pages: a logged-in user keeps someone else's shared status page in their own list (login needed).
app.use("/api/saved-status-pages", savedStatusRoutes);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`PulseCheck backend listening on port ${PORT}`);
  startCheckerJob(); // start the background website-checking job once the server is up
});
