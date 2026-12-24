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
