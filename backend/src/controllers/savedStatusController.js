// "Save by link": a logged-in person can keep someone else's PUBLIC status page in their own account.
// We do NOT show a list of everybody's shared sites: a page is only reachable by someone who has its
// link, so sharing stays opt-in. Every function here runs after "protect", so req.userId is the caller.
//
// Business mistakes (bad link, not shared, own site) answer 400 or 404, never 401, because the
// website logs the user out whenever a protected call answers 401.

const prisma = require("../prismaClient");
const { extractSlug } = require("../services/statusLink");
const { publicUrl } = require("./statusController");

// POST /api/saved-status-pages   body: { link }  (a full link or just the code)
async function saveStatusPage(req, res) {
  try {
    const slug = extractSlug(req.body ? req.body.link : undefined);
    if (!slug) {
      return res.status(400).json({
        error: "Paste a status page link (it ends in /status/ and a code), or just the code.",
      });
    }

    const site = await prisma.monitoredSite.findUnique({ where: { statusSlug: slug } });

    // Unknown code and "owner switched sharing off" get the SAME answer, so nobody can tell them apart.
    if (!site || !site.statusPublic) {
      return res.status(404).json({ error: "That link does not work, or the page is no longer shared." });
    }

    if (site.userId === req.userId) {
      return res.status(400).json({ error: "That is your own website, so it is already in your list above." });
    }

    // Saving the same page twice is fine: we hand back the row that already exists.
    const key = { userId_siteId: { userId: req.userId, siteId: site.id } };
    let saved = await prisma.savedStatusPage.findUnique({ where: key });
    if (!saved) {
      try {
        saved = await prisma.savedStatusPage.create({ data: { userId: req.userId, siteId: site.id } });
      } catch (error) {
        // P2002 = "must be unique": two clicks at the same moment. The other click won, so read its row.
        if (error.code !== "P2002") throw error;
        saved = await prisma.savedStatusPage.findUnique({ where: key });
      }
    }

    // Only the saved item's own number goes back. Nothing about the owner or the site.
    res.json({ id: saved.id });
  } catch (error) {
    console.error("Save status page error:", error);
    res.status(500).json({ error: "Something went wrong while saving this page." });
  }
}

// GET /api/saved-status-pages - the caller's saved pages, newest first.
// A page whose owner switched sharing off comes back as { id, available: false } and NOTHING else,
// so nothing leaks after the owner stops sharing.
async function listSavedStatusPages(req, res) {
  try {
    // One query for the saved rows, with each site and its newest 20 checks attached
    // (the same way getSitesSummary does it), instead of asking again for every item.
    const saved = await prisma.savedStatusPage.findMany({
      where: { userId: req.userId },
      orderBy: { createdAt: "desc" },
      include: {
        site: {
          select: {
            id: true,
            name: true,
            url: true,
            statusSlug: true,
            statusPublic: true,
            checks: { orderBy: { checkedAt: "desc" }, take: 20 },
          },
        },
      },
    });

    // Uptime needs the total count of checks (not only the newest 20): the database counts for us, in one go.
    const publicSiteIds = saved.filter((item) => item.site.statusPublic).map((item) => item.site.id);
    const counts = publicSiteIds.length
      ? await prisma.checkResult.groupBy({
          by: ["siteId", "status"],
          where: { siteId: { in: publicSiteIds } },
          _count: { _all: true },
        })
      : [];
    const countsBySite = {};
    for (const row of counts) {
      if (!countsBySite[row.siteId]) countsBySite[row.siteId] = { up: 0, down: 0 };
      countsBySite[row.siteId][row.status] = row._count._all;
    }

    const items = saved.map((item) => {
      const site = item.site;
      if (!site.statusPublic || !site.statusSlug) return { id: item.id, available: false };

      const latest = site.checks[0] || null;
      const up = (countsBySite[site.id] && countsBySite[site.id].up) || 0;
      const down = (countsBySite[site.id] && countsBySite[site.id].down) || 0;
      const total = up + down;
      return {
        id: item.id, // the saved item's own number (NOT the site's)
        available: true,
        slug: site.statusSlug,
        name: site.name,
        url: publicUrl(site.url),
        currentStatus: latest ? latest.status : "pending",
        uptimePercentage: total === 0 ? null : Number(((up / total) * 100).toFixed(2)),
        recentChecks: [...site.checks].reverse().map((check) => check.status), // oldest first, at most 20
        lastCheckedAt: latest ? latest.checkedAt : null,
      };
    });

    res.json({ items });
  } catch (error) {
    console.error("List saved status pages error:", error);
    res.status(500).json({ error: "Something went wrong while fetching your saved pages." });
  }
}

// DELETE /api/saved-status-pages/:id - remove one saved item, but only the caller's own.
async function deleteSavedStatusPage(req, res) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(404).json({ error: "Saved page not found." });

    // "id AND userId" together: someone else's item simply matches nothing, so it answers 404.
    const result = await prisma.savedStatusPage.deleteMany({ where: { id, userId: req.userId } });
    if (result.count === 0) return res.status(404).json({ error: "Saved page not found." });

    res.json({ message: "Removed." });
  } catch (error) {
    console.error("Delete saved status page error:", error);
    res.status(500).json({ error: "Something went wrong while removing this page." });
  }
}

module.exports = { saveStatusPage, listSavedStatusPages, deleteSavedStatusPage };
