// Small helper functions for the Monitors page. They are kept in their own file because they
// do not draw anything: they just turn raw data into friendly text, so they are easy to test.

// Checks the website address typed in the Add form. Adds https:// when it is missing.
// Returns { url } when it is fine, or { error } with a message to show the user.
export function normalizeSiteUrl(input) {
  const raw = String(input || '').trim()
  if (!raw) return { error: 'Enter the website address.' }

  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`

  let parsed
  try {
    parsed = new URL(withScheme)
  } catch {
    return { error: 'That does not look like a website address. Example: https://example.com' }
  }

  const host = parsed.hostname.toLowerCase()
  if (host === 'localhost' || host.endsWith('.localhost') || /^127\./.test(host) || host === '[::1]') {
    return { error: 'PulseCheck checks from the internet, so it cannot reach addresses on your own computer (localhost).' }
  }
  if (!host.includes('.')) {
    return { error: 'That does not look like a website address. Example: https://example.com' }
  }
  return { url: withScheme }
}

// "2 min ago", "3 h ago", "Not checked yet"
export function timeAgo(iso, now = Date.now()) {
  if (!iso) return 'Not checked yet'
  const seconds = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000))
  if (seconds < 45) return 'Just now'
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  return `${Math.round(hours / 24)} d ago`
}

export function formatMs(ms) {
  return ms == null ? '—' : `${ms} ms`
}

export function formatUptime(percentage) {
  return percentage == null ? '—' : `${percentage}%`
}

// Words for the status chips. A chip always carries a word, never only a colour.
export const STATUS_LABEL = { up: 'Up', down: 'Down', pending: 'Waiting for first check' }
export const STATUS_CLASS = { up: 'pill-up', down: 'pill-down', pending: 'pill-pend' }

// How many little bars each website card shows (the newest 20 checks).
export const TICK_COUNT = 20

// Turns ["up","up","down"] (oldest first) into exactly 20 bars. Sites with fewer than 20 checks
// get grey "no check yet" bars on the LEFT, so the newest check is always the bar on the right.
export function buildTicks(recentChecks) {
  const checks = Array.isArray(recentChecks) ? recentChecks.slice(-TICK_COUNT) : []
  const empty = Array.from({ length: TICK_COUNT - checks.length }, () => 'none')
  return [...empty, ...checks]
}

// "14:05" in the visitor's own time zone.
export function formatClock(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

// The red banner at the top of the Monitors page. Returns null when nothing is down.
export function buildDownSummary(sites) {
  const down = sites.filter((site) => site.currentStatus === 'down')
  if (down.length === 0) return null

  if (down.length === 1) {
    const site = down[0]
    // The server only looks at the newest 20 checks, so a very long outage reads "since at least".
    const longOutage = site.recentChecks.length >= TICK_COUNT && site.recentChecks.every((status) => status === 'down')
    const since = site.downSince ? `${longOutage ? 'since at least' : 'since'} ${formatClock(site.downSince)}` : 'right now'
    return { title: '1 site is down', text: `${site.name} has not responded ${since}. We emailed you the alert.` }
  }
  return {
    title: `${down.length} sites are down`,
    text: `${down.map((site) => site.name).join(', ')} stopped responding. We emailed you the alerts.`,
  }
}
