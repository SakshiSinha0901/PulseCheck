// Helper functions for the Site detail page. They only do arithmetic (no drawing), so they are
// easy to test on their own.

// The size of the chart's invisible drawing board. The SVG scales this to fit the card it sits in.
// The board is drawn close to the real card width, so the 13px labels stay about 13px on screen.
// A phone card is much narrower, so it gets its own, smaller board (otherwise the labels would shrink
// to unreadable 6px text).
export const CHART = { width: 900, height: 280, left: 64, right: 16, top: 16, bottom: 34 }
export const CHART_PHONE = { width: 320, height: 230, left: 56, right: 8, top: 14, bottom: 32 }

// Rounds a number UP to a "tidy" value (e.g. 437 -> 500, 1230 -> 1500) so the top label of the
// chart is easy to read instead of something odd like 437.
export function niceMax(value) {
  if (!value || value <= 0) return 100
  const size = Math.pow(10, Math.floor(Math.log10(value))) // 437 -> 100
  for (const step of [1, 1.5, 2, 2.5, 5, 10]) {
    if (value <= step * size) return step * size
  }
  return 10 * size
}

// Turns the checks into drawing instructions.
// `history` comes from the server NEWEST FIRST; a chart reads left to right (oldest first),
// so we flip it here.
// Returns:
//   segments: groups of connected points. A "down" check has no response time, so it cuts the
//             line; each piece of line between two down checks is one segment.
//   dots:     every check that has a response time (so a single lonely point is still visible)
//   downs:    x position of every failed check (drawn as a red marker on the bottom line)
//   ticks:    the y-axis labels (0, middle, max) with their y position
export function buildChart(history, size = CHART) {
  const checks = [...history].reverse()
  const plotW = size.width - size.left - size.right
  const plotH = size.height - size.top - size.bottom
  const baseline = size.top + plotH

  const times = checks.map((c) => c.responseTimeMs).filter((ms) => ms != null)
  const yMax = niceMax(Math.max(0, ...times))

  const xFor = (i) => (checks.length < 2 ? size.left + plotW / 2 : size.left + (i / (checks.length - 1)) * plotW)
  const yFor = (ms) => baseline - (ms / yMax) * plotH

  const segments = []
  const dots = []
  const downs = []
  let current = []
  checks.forEach((check, i) => {
    const x = xFor(i)
    if (check.responseTimeMs == null) {
      if (check.status === 'down') downs.push({ x, y: baseline })
      if (current.length) segments.push(current)
      current = [] // break the line here
    } else {
      const point = { x, y: yFor(check.responseTimeMs), ms: check.responseTimeMs }
      current.push(point)
      dots.push(point)
    }
  })
  if (current.length) segments.push(current)

  const ticks = [0, yMax / 2, yMax].map((ms) => ({ ms, y: yFor(ms) }))
  return { segments, dots, downs, ticks, yMax, baseline }
}

// Turns a list of points into the text an SVG <path> understands: "M x y L x y ..."
export function toPath(points) {
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
}

// One sentence for screen readers, because they cannot "see" the drawing.
export function chartSummary(history) {
  const checks = history.length
  const failed = history.filter((c) => c.status === 'down').length
  const times = history.map((c) => c.responseTimeMs).filter((ms) => ms != null)
  if (!times.length) return `Response time chart of the last ${checks} checks. All of them failed.`
  const fastest = Math.min(...times)
  const slowest = Math.max(...times)
  return (
    `Response time chart of the last ${checks} checks, oldest to newest. ` +
    `Fastest ${fastest} ms, slowest ${slowest} ms, ` +
    `${failed === 0 ? 'no failed checks.' : `${failed} failed ${failed === 1 ? 'check' : 'checks'}.`}`
  )
}
