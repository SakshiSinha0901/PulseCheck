// Logic for the Settings page: change name or email, change password, delete the account.
// Every function here runs AFTER the "protect" middleware, so req.userId is the logged-in user.
//
// IMPORTANT detail: the website treats any "401" answer as "your login expired" and logs the user
// out automatically. So a WRONG current password must NOT be answered with 401. We use 400
// ("bad request") with a clear message instead, so the user stays logged in and can try again.

const bcrypt = require("bcrypt");
const prisma = require("../prismaClient");

const SALT_ROUNDS = 10; // same strength as signup
const MIN_PASSWORD_LENGTH = 8;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/; // "something@something.something", no spaces

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email };
}

// PATCH /api/account - change name and/or email.
// Changing the email also changes where alerts go (there is only one email per account),
// so we ask for the current password first. That way a stolen login token alone cannot take over an account.
async function updateProfile(req, res) {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.userId } });
    if (!user) return res.status(404).json({ error: "Account not found." });

    const data = {};

    if (req.body.name !== undefined) {
      const name = String(req.body.name).trim();
      if (!name) return res.status(400).json({ error: "Name cannot be empty." });
      if (name.length > 80) return res.status(400).json({ error: "Name is too long (80 characters at most)." });
      if (name !== user.name) data.name = name;
    }

    if (req.body.email !== undefined) {
      const email = String(req.body.email).trim();
      if (!EMAIL_PATTERN.test(email)) return res.status(400).json({ error: "Enter a valid email address." });

      if (email !== user.email) {
        const { currentPassword } = req.body;
        if (!currentPassword) {
          return res.status(400).json({ error: "Enter your current password to change your email." });
        }
        const matches = await bcrypt.compare(String(currentPassword), user.password);
        if (!matches) return res.status(400).json({ error: "Current password is incorrect." });

        const taken = await prisma.user.findUnique({ where: { email } });
        if (taken) return res.status(409).json({ error: "An account with this email already exists." });
        data.email = email;
      }
    }

    // Nothing changed: answer with the current details instead of touching the database.
    if (Object.keys(data).length === 0) return res.json({ user: publicUser(user) });

    const updated = await prisma.user.update({ where: { id: req.userId }, data });
    res.json({ user: publicUser(updated) });
  } catch (error) {
    console.error("Update profile error:", error);
    res.status(500).json({ error: "Something went wrong while saving your details." });
  }
}

// PUT /api/account/password - change the password (needs the current one).
async function changePassword(req, res) {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: "Current password and new password are both required." });
    }
    if (String(newPassword).length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({ error: `New password must be at least ${MIN_PASSWORD_LENGTH} characters.` });
    }

    const user = await prisma.user.findUnique({ where: { id: req.userId } });
    if (!user) return res.status(404).json({ error: "Account not found." });

    const matches = await bcrypt.compare(String(currentPassword), user.password);
    if (!matches) return res.status(400).json({ error: "Current password is incorrect." });

    const hashed = await bcrypt.hash(String(newPassword), SALT_ROUNDS);
    await prisma.user.update({ where: { id: req.userId }, data: { password: hashed } });

    res.json({ message: "Password changed." });
  } catch (error) {
    console.error("Change password error:", error);
    res.status(500).json({ error: "Something went wrong while changing your password." });
  }
}

// DELETE /api/account - delete the account, all its websites and all their check history.
// The website makes the user type DELETE first; we check it here too, so a stray request cannot do it.
async function deleteAccount(req, res) {
  try {
    if (!req.body || req.body.confirm !== "DELETE") {
      return res.status(400).json({ error: 'Send confirm: "DELETE" to delete your account.' });
    }

    // Order matters: saved pages and check results point at sites, and sites point at the user, so we remove
    // them from the bottom up. $transaction makes it all-or-nothing: if any step fails, nothing
    // is deleted, so nobody is left with a half-deleted account.
    // Saved status pages point at both a user and a site, so they are removed first:
    // the pages THIS user saved, and the pages other people saved of THIS user's sites.
    await prisma.$transaction([
      prisma.savedStatusPage.deleteMany({ where: { userId: req.userId } }),
      prisma.savedStatusPage.deleteMany({ where: { site: { userId: req.userId } } }),
      prisma.checkResult.deleteMany({ where: { site: { userId: req.userId } } }),
      prisma.monitoredSite.deleteMany({ where: { userId: req.userId } }),
      prisma.user.delete({ where: { id: req.userId } }),
    ]);

    res.json({ message: "Account deleted." });
  } catch (error) {
    console.error("Delete account error:", error);
    res.status(500).json({ error: "Something went wrong while deleting your account." });
  }
}

module.exports = { updateProfile, changePassword, deleteAccount };
