// This file holds the logic for adding, listing, and deleting monitored websites.
// Every function here assumes the "protect" middleware already ran first and
// confirmed the user is logged in - that's how we know req.userId is available.

const prisma = require("../prismaClient");

// POST /api/sites - add a new website to watch
async function addSite(req, res) {
  try {
    const { url, name } = req.body;

    if (!url || !name) {
      return res.status(400).json({ error: "Both url and name are required." });
    }

    const site = await prisma.monitoredSite.create({
      data: {
        url,
        name,
        userId: req.userId, // ties this site to whichever user is currently logged in
      },
    });

    res.status(201).json(site);
  } catch (error) {
    console.error("Add site error:", error);
    res.status(500).json({ error: "Something went wrong while adding the site." });
  }
}

// GET /api/sites - list only the sites that belong to the logged-in user
async function getSites(req, res) {
  try {
    const sites = await prisma.monitoredSite.findMany({
      where: { userId: req.userId },
      orderBy: { createdAt: "desc" }, // newest added site shows up first
    });

    res.json(sites);
  } catch (error) {
    console.error("Get sites error:", error);
    res.status(500).json({ error: "Something went wrong while fetching your sites." });
  }
}

// DELETE /api/sites/:id - remove a site, but only if it actually belongs to this user
async function deleteSite(req, res) {
  try {
    const siteId = Number(req.params.id);

    const site = await prisma.monitoredSite.findUnique({ where: { id: siteId } });

    if (!site) {
      return res.status(404).json({ error: "Site not found." });
    }

    // Security check: stop User A from deleting User B's website just by guessing an id.
    if (site.userId !== req.userId) {
      return res.status(403).json({ error: "You don't have permission to delete this site." });
    }

    // A site's check history rows point back at the site, so the database refuses to
    // delete the site while those rows exist. We delete the history first, then the site.
    // $transaction makes it all-or-nothing: if one step fails, neither change is kept,
    // so we never end up with a half-deleted site.
    // People who saved this site's public status page point at it too, so those rows go first.
    await prisma.$transaction([
      prisma.savedStatusPage.deleteMany({ where: { siteId } }),
      prisma.checkResult.deleteMany({ where: { siteId } }),
      prisma.monitoredSite.delete({ where: { id: siteId } }),
    ]);

    res.json({ message: "Site deleted successfully." });
  } catch (error) {
    console.error("Delete site error:", error);
    res.status(500).json({ error: "Something went wrong while deleting the site." });
  }
}

// GET /api/sites/:id/stats - uptime percentage, average response time, and recent history
async function getSiteStats(req, res) {
  try {
    const siteId = Number(req.params.id);

    const site = await prisma.monitoredSite.findUnique({ where: { id: siteId } });

    if (!site) {
      return res.status(404).json({ error: "Site not found." });
    }

    // Same ownership check as delete - don't let User A see User B's site stats.
    if (site.userId !== req.userId) {
      return res.status(403).json({ error: "You don't have permission to view this site's stats." });
    }

    // Instead of pulling every CheckResult row into JavaScript and counting them
    // ourselves (slow and wasteful once there are thousands of rows), we ask the
    // database to do the counting and averaging directly - it's built for exactly this.
    const [totalChecks, upChecks, avgResponseTime, recentHistory] = await Promise.all([
      prisma.checkResult.count({ where: { siteId } }),
      prisma.checkResult.count({ where: { siteId, status: "up" } }),
      // "down" checks have no responseTimeMs (the site never responded), so averaging
      // only over "up" checks avoids those empty values skewing the number.
      prisma.checkResult.aggregate({
        where: { siteId, status: "up" },
        _avg: { responseTimeMs: true },
      }),
      // The most recent 20 checks, newest first - useful for drawing a small history chart later.
      prisma.checkResult.findMany({
        where: { siteId },
        orderBy: { checkedAt: "desc" },
        take: 20,
      }),
    ]);

    const uptimePercentage = totalChecks === 0 ? null : Number(((upChecks / totalChecks) * 100).toFixed(2));

    res.json({
      site: { id: site.id, name: site.name, url: site.url },
      totalChecks,
      uptimePercentage, // e.g. 98.5 means "up 98.5% of the time we've checked it"
      averageResponseTimeMs: avgResponseTime._avg.responseTimeMs
        ? Math.round(avgResponseTime._avg.responseTimeMs)
        : null,
      recentHistory,
    });
  } catch (error) {
    console.error("Get site stats error:", error);
    res.status(500).json({ error: "Something went wrong while fetching site stats." });
  }
}

// GET /api/sites/summary - everything the Monitors page needs in ONE request:
// the totals for the top of the page (how many sites, how many up/down) and, for each
// site, its current status, last check time, response time and uptime percentage.
// Why one route? Otherwise the page would have to ask the server once per site, which
// is slow (and the free server is already slow to wake up).
async function getSitesSummary(req, res) {
  try {
    // 1) The user's sites, each with only its single newest check attached.
    const sites = await prisma.monitoredSite.findMany({
      where: { userId: req.userId },
      orderBy: { createdAt: "desc" },
      // the newest 20 checks of each site: used for the row of little bars on every card
      include: { checks: { orderBy: { checkedAt: "desc" }, take: 20 } },
    });

    // 2) How many checks each site has had, split by up/down. The database counts for us.
    const siteIds = sites.map((site) => site.id);
    const counts = siteIds.length
      ? await prisma.checkResult.groupBy({
          by: ["siteId", "status"],
          where: { siteId: { in: siteIds } },
          _count: { _all: true },
        })
      : [];

    // Average response time of the working ("up") checks of each site, also counted by the database.
    const averages = siteIds.length
      ? await prisma.checkResult.groupBy({
          by: ["siteId"],
          where: { siteId: { in: siteIds }, status: "up" },
          _avg: { responseTimeMs: true },
        })
      : [];
    const averageBySite = {};
    for (const row of averages) {
      averageBySite[row.siteId] = row._avg.responseTimeMs == null ? null : Math.round(row._avg.responseTimeMs);
    }

    // Turn that list into a lookup: { siteId: { up: 10, down: 2 } }
    const countsBySite = {};
    for (const row of counts) {
      if (!countsBySite[row.siteId]) countsBySite[row.siteId] = { up: 0, down: 0 };
      countsBySite[row.siteId][row.status] = row._count._all;
    }

    const items = sites.map((site) => {
      const latest = site.checks[0] || null;

      // site.checks is newest first. For the bars on the card we want oldest first (left to right).
      const recentChecks = [...site.checks].reverse().map((check) => check.status);

      // If the site is down right now, find when this outage began: walk back from the newest check
      // while the checks are "down". (We only look at the newest 20, so for a very long outage this
      // is "at least since".)
      let downSince = null;
      if (latest && latest.status === "down") {
        for (const check of site.checks) {
          if (check.status !== "down") break;
          downSince = check.checkedAt;
        }
      }
      const up = (countsBySite[site.id] && countsBySite[site.id].up) || 0;
      const down = (countsBySite[site.id] && countsBySite[site.id].down) || 0;
      const total = up + down;
      return {
        id: site.id,
        name: site.name,
        url: site.url,
        createdAt: site.createdAt,
        // "pending" = added but the checker has not looked at it yet (it runs every 5 minutes)
        currentStatus: latest ? latest.status : "pending",
        lastCheckedAt: latest ? latest.checkedAt : null,
        lastResponseTimeMs: latest ? latest.responseTimeMs : null,
        totalChecks: total,
        uptimePercentage: total === 0 ? null : Number(((up / total) * 100).toFixed(2)),
        averageResponseTimeMs: averageBySite[site.id] ?? null,
        recentChecks, // e.g. ["up","up","down"], oldest first, at most 20
        downSince, // when the current outage began, or null if the site is not down
      };
    });

    res.json({
      totals: {
        sites: items.length,
        up: items.filter((item) => item.currentStatus === "up").length,
        down: items.filter((item) => item.currentStatus === "down").length,
        pending: items.filter((item) => item.currentStatus === "pending").length,
      },
      sites: items,
    });
  } catch (error) {
    console.error("Get sites summary error:", error);
    res.status(500).json({ error: "Something went wrong while fetching your monitors." });
  }
}

module.exports = { addSite, getSites, getSitesSummary, deleteSite, getSiteStats };
