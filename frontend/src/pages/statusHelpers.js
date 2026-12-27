// Small helper functions for the two status-page screens. Like monitorsHelpers.js, they draw
// nothing: they only turn data into words and links, so they are easy to test on their own.

import { TICK_COUNT, formatClock } from './monitorsHelpers'

// The address anyone can open, for example "https://pulsecheck.vercel.app/status/k7Xa2mQ9pLwz".
// "origin" is the part before the path. We read it from the browser so it works on localhost
// and on the real website without changing any code.
export function buildPublicLink(slug, origin) {
  return `${String(origin || '').replace(/\/+$/, '')}/status/${slug}`
}

// The link without "https://", shorter to read inside the list.
export function shortLink(link) {
  return String(link || '').replace(/^https?:\/\//, '')
}

// The visitor sees "Last 20 checks: 18 up, 2 down" (screen readers hear this, because the bars are colours).
export function describeBars(recentChecks) {
  if (!recentChecks || recentChecks.length === 0) return 'No checks yet'
  const down = recentChecks.filter((check) => check.status === 'down').length
  return `Last ${recentChecks.length} checks: ${recentChecks.length - down} up, ${down} down`
}

// The same sentence for a plain list of statuses (["up","down",...]), used on the saved status page cards.
export function describeTicks(statuses) {
  return describeBars((statuses || []).map((status) => ({ status })))
}

// One hover text for each of the 20 bars: "14:05 · up". Missing bars say "Not checked yet".
// Same order as buildTicks() in monitorsHelpers.js: empty bars first (left), newest check last (right).
export function buildBarTips(recentChecks) {
  const checks = Array.isArray(recentChecks) ? recentChecks.slice(-TICK_COUNT) : []
  const empty = Array.from({ length: TICK_COUNT - checks.length }, () => 'Not checked yet')
  return [...empty, ...checks.map((check) => `${formatClock(check.checkedAt)} · ${check.status}`)]
}

// The big message at the top of the public page. "tone" picks the colour (up / down / pend);
// the words alone already tell the story, so the colour is never the only signal.
export function buildHeadline(page) {
  if (page.currentStatus === 'pending') {
    return {
      tone: 'pend',
      title: 'Waiting for the first check',
      text: 'The first check runs within 5 minutes of the site being added.',
    }
  }

  if (page.currentStatus === 'down') {
    // We only know about the newest 20 checks, so a very long outage reads "at least".
    let text = 'This site is not responding right now.'
    if (page.downSince) {
      const minutes = Math.round((new Date(page.lastCheckedAt) - new Date(page.downSince)) / 60000)
      text = `Not responding since ${formatClock(page.downSince)}`
      text += minutes >= 1 ? ` (at least ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}).` : '.'
    }
    return { tone: 'down', title: 'This site is down', text }
  }

  const failed = (page.recentChecks || []).filter((check) => check.status === 'down').length
  return {
    tone: 'up',
    title: 'All systems operational',
    text:
      failed === 0
        ? 'Responding normally to every recent check.'
        : `Responding normally now. ${failed} of the last ${page.recentChecks.length} checks failed.`,
  }
}

// Copies text to the clipboard. Returns true when it worked, false when the browser refused.
// navigator.clipboard only exists on secure pages (https or localhost); the old
// "select a hidden box and press copy" way is the fallback for everything else.
export async function copyToClipboard(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // permission refused: try the fallback below
  }
  try {
    const box = document.createElement('textarea')
    box.value = text
    box.setAttribute('readonly', '')
    box.style.position = 'fixed'
    box.style.opacity = '0'
    document.body.appendChild(box)
    box.select()
    const worked = document.execCommand('copy')
    document.body.removeChild(box)
    return worked
  } catch {
    return false
  }
}
