// Public status pages. A status page is a read-only page ANYONE with the link can open
// (no login) that shows whether one website is up. Two kinds of routes live here:
//  1) owner routes (need login): see your sites, switch sharing on or off
//  2) one public route (no login): GET /api/status/:slug
//
// Rules we follow on purpose:
//  - Every site is PRIVATE until the owner switches sharing on.
//  - The public link uses a long random code, never the site's number, so it cannot be guessed.
//  - The public answer contains ONLY what the page shows. Never the owner's name, email or id,
//    never the site's database id, never another site.
//  - A wrong or switched-off link gives a plain 404. We use 404 (not 401) for "not allowed" here,
//    because the website logs the user out whenever a protected call answers 401.

const crypto = require("crypto");
const prisma = require("../prismaClient");
const { SLUG_PATTERN } = require("../services/statusLink");

const SLUG_BYTES = 9; // 9 random bytes become exactly 12 url-safe characters
const MAX_SLUG_TRIES = 5;

// A random, URL-safe code like "k7Xa-2mQ9pLw". "base64url" only uses letters, digits, - and _.
function makeSlug() {
  return crypto.randomBytes(SLUG_BYTES).toString("base64url");
}

// Show the site address WITHOUT anything secret that might be hiding in it: a password
// ("https://user:pass@site.com"), a query like "?token=abc", or a "#..." part.
// We keep only "https://site.com/path".
function publicUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    const path = parsed.pathname === "/" ? "" : parsed.pathname;
    return `${parsed.protocol}//${parsed.host}${path}`;
  } catch {
    return null; // not a readable address: better to show nothing than something wrong
  }
}

// The page number in "/api/status-pages/:siteId" must be a whole number. Anything else
// (like "abc") can never match a site, so it is treated as "not found".
function parseSiteId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// GET /api/status-pages - the logged-in user's sites with their sharing state.
// "slug" is only sent while sharing is ON, so the website never shows a link that does not work.
async function listStatusPages(req, res) {
  try {
    const sites = await prisma.monitoredSite.findMany({
      where: { userId: req.userId },
      orderBy: { createdAt: "desc" },
      include: { checks: { orderBy: { checkedAt: "desc" }, take: 1 } }, // only the newest check
    });

    res.json({
      sites: sites.map((site) => ({
        id: site.id,
        name: site.name,
        url: site.url,
        // "pending" = added, but the checker has not looked at it yet
        currentStatus: site.checks[0] ? site.checks[0].status : "pending",
        isPublic: site.statusPublic,
        slug: site.statusPublic ? site.statusSlug : null,
      })),
    });
  } catch (error) {
    console.error("List status pages error:", error);
    res.status(500).json({ error: "Something went wrong while fetching your status pages." });
  }
}

// PUT /api/status-pages/:siteId   body: { enabled: true | false }
// Switches sharing on or off for ONE of the user's own sites.
async function setSharing(req, res) {
  try {
    const siteId = parseSiteId(req.params.siteId);
    const enabled = req.body ? req.body.enabled : undefined;

    if (typeof enabled !== "boolean") {
      return res.status(400).json({ error: "Send enabled: true or enabled: false." });
    }
    if (siteId === null) return res.status(404).json({ error: "Site not found." });

    const site = await prisma.monitoredSite.findUnique({ where: { id: siteId } });

    // Same answer for "does not exist" and "belongs to someone else", so nobody can
    // learn which site numbers exist by trying them.
    if (!site || site.userId !== req.userId) {
      return res.status(404).json({ error: "Site not found." });
    }

    let updated = site;

    if (!enabled) {
      // Switching OFF: the public link stops working at once, because the public route
      // only answers for sites where statusPublic is true. We keep the code, so if the
      // owner switches sharing on again later, the same link works again.
      updated = await prisma.monitoredSite.update({
        where: { id: siteId },
        data: { statusPublic: false },
      });
    } else if (site.statusSlug) {
      // Switching ON when the site already has a code: reuse it (the link never changes).
      updated = await prisma.monitoredSite.update({
        where: { id: siteId },
        data: { statusPublic: true },
      });
    } else {
      // Switching ON for the first time: make a new random code. The database guarantees
      // codes are unique; if we ever hit a clash (astronomically unlikely) we just try again.
      for (let attempt = 1; ; attempt++) {
        try {
          updated = await prisma.monitoredSite.update({
            where: { id: siteId },
            data: { statusPublic: true, statusSlug: makeSlug() },
          });
          break;
        } catch (error) {
          // P2002 is Prisma's code for "this value must be unique but already exists".
          if (error.code !== "P2002" || attempt >= MAX_SLUG_TRIES) throw error;
        }
      }
    }

    res.json({
      id: updated.id,
      isPublic: updated.statusPublic,
      slug: updated.statusPublic ? updated.statusSlug : null,
    });
  } catch (error) {
    console.error("Set sharing error:", error);
    res.status(500).json({ error: "Something went wrong while saving your choice." });
  }
}

// GET /api/status/:slug - PUBLIC. No login. Everything the public status page shows.
async function getPublicStatus(req, res) {
  try {
    // Never let a browser or CDN keep an old copy: when the owner switches sharing off,
    // the next visit must really get a 404.
    res.set("Cache-Control", "no-store");

    const slug = String(req.params.slug || "");
    const notFound = () => res.status(404).json({ error: "This status page does not exist." });

    // Codes we create are 12 characters of letters, digits, - and _. Reject anything else quickly.
    if (!SLUG_PATTERN.test(slug)) return notFound();

    const site = await prisma.monitoredSite.findUnique({ where: { statusSlug: slug } });
    if (!site || !site.statusPublic) return notFound(); // unknown code OR sharing switched off

    const siteId = site.id;
    const [upChecks, totalChecks, avgResponse, recent] = await Promise.all([
      prisma.checkResult.count({ where: { siteId, status: "up" } }),
      prisma.checkResult.count({ where: { siteId } }),
      // Down checks have no response time, so we average only the "up" ones (same as the Monitors page).
      prisma.checkResult.aggregate({ where: { siteId, status: "up" }, _avg: { responseTimeMs: true } }),
      prisma.checkResult.findMany({ where: { siteId }, orderBy: { checkedAt: "desc" }, take: 20 }),
    ]);

    const latest = recent[0] || null;

    // If the site is down right now, find when this outage began: walk back through the
    // newest checks while they are "down". (Only the newest 20 are looked at.)
    let downSince = null;
    if (latest && latest.status === "down") {
      for (const check of recent) {
        if (check.status !== "down") break;
        downSince = check.checkedAt;
      }
    }

    // Only the fields the page draws. No ids, no owner details.
    res.json({
      name: site.name,
      url: publicUrl(site.url),
      currentStatus: latest ? latest.status : "pending",
      lastCheckedAt: latest ? latest.checkedAt : null,
      totalChecks,
      uptimePercentage: totalChecks === 0 ? null : Number(((upChecks / totalChecks) * 100).toFixed(2)),
      averageResponseTimeMs: avgResponse._avg.responseTimeMs == null ? null : Math.round(avgResponse._avg.responseTimeMs),
      // oldest first, so the bars read left (old) to right (new)
      recentChecks: [...recent].reverse().map((check) => ({ status: check.status, checkedAt: check.checkedAt })),
      downSince,
    });
  } catch (error) {
    console.error("Public status error:", error);
    res.status(500).json({ error: "Something went wrong while loading this status page." });
  }
}

module.exports = { listStatusPages, setSharing, getPublicStatus, publicUrl, makeSlug };
