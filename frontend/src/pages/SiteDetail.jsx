import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { apiFetch } from '../api/client'
import {
  STATUS_CLASS,
  STATUS_LABEL,
  TICK_COUNT,
  buildTicks,
  formatClock,
  formatMs,
  formatUptime,
  timeAgo,
} from './monitorsHelpers'
import { CHART, CHART_PHONE, buildChart, chartSummary, toPath } from './siteDetailHelpers'
import './Monitors.css' // shared pieces: the 20 bars (.ticks), the site address link, the error card
import './SiteDetail.css'

// True on a phone-sized screen. The chart uses it to pick its drawing size.
function useIsPhone() {
  return useSyncExternalStore(
    (notify) => {
      const query = window.matchMedia('(max-width: 640px)')
      query.addEventListener('change', notify)
      return () => query.removeEventListener('change', notify)
    },
    () => window.matchMedia('(max-width: 640px)').matches,
    () => false,
  )
}

// The sentence at the top that answers the first question: "is my site OK?"
// history is newest first. Returns { kind: 'ok' | 'bad' | 'wait', title, text }.
function buildSummary(name, history, uptimePercentage) {
  const latest = history[0]
  if (!latest) {
    return { kind: 'wait', title: 'Waiting for the first check.', text: 'It happens within 5 minutes. This page updates by itself.' }
  }
  if (latest.status === 'down') {
    // Walk back from the newest check while the checks are "down" to find where this outage began.
    let since = latest.checkedAt
    for (const check of history) {
      if (check.status !== 'down') break
      since = check.checkedAt
    }
    const longOutage = history.length >= TICK_COUNT && history.every((check) => check.status === 'down')
    return {
      kind: 'bad',
      title: `${name} is down.`,
      text: `It has not responded ${longOutage ? 'since at least' : 'since'} ${formatClock(since)}. We emailed you the alert, and we will email again when it is back.`,
    }
  }
  return {
    kind: 'ok',
    title: `${name} is up.`,
    text: `Last checked ${timeAgo(latest.checkedAt).toLowerCase()}. ${
      uptimePercentage === 100 ? 'Every check so far has worked.' : `Uptime so far is ${formatUptime(uptimePercentage)}.`
    }`,
  }
}

// The checker looks at each site every 5 minutes, so asking more often than every 30 seconds
// would not show anything new.
const REFRESH_MS = 30000

// The line chart, drawn by hand as an SVG picture (no chart library needed).
function ResponseChart({ history, size }) {
  // A line needs at least two points, so with fewer checks we explain instead of drawing.
  if (history.length < 2) {
    return (
      <p className="muted sd-chart-empty">
        The chart appears after two checks. PulseCheck checks every 5 minutes.
      </p>
    )
  }

  const { segments, dots, downs, ticks, baseline } = buildChart(history, size)
  return (
    <svg
      className="sd-chart"
      viewBox={`0 0 ${size.width} ${size.height}`}
      role="img"
      aria-label={chartSummary(history)}
    >
      {/* light guide lines + the ms numbers on the left */}
      {ticks.map((tick) => (
        <g key={tick.ms}>
          <line x1={size.left} x2={size.width - size.right} y1={tick.y} y2={tick.y} className="sd-grid" />
          <text x={size.left - 8} y={tick.y + 4} textAnchor="end" className="sd-axis">
            {tick.ms} ms
          </text>
        </g>
      ))}

      {/* "old" and "new" labels so it is clear which way time runs */}
      <text x={size.left} y={size.height - 8} className="sd-axis">
        Older
      </text>
      <text x={size.width - size.right} y={size.height - 8} textAnchor="end" className="sd-axis">
        Newer
      </text>

      {/* the line (one piece per run of working checks) and a dot on every check */}
      {segments.map((points) => (
        <path key={points[0].x} d={toPath(points)} className="sd-line" />
      ))}
      {dots.map((p) => (
        <circle key={p.x} cx={p.x} cy={p.y} r="3.5" className="sd-dot" />
      ))}

      {/* a failed check has no response time, so it gets a red cross on the bottom line */}
      {downs.map((p) => (
        <g key={p.x} className="sd-down" transform={`translate(${p.x} ${baseline})`}>
          <line x1="-5" y1="-5" x2="5" y2="5" />
          <line x1="-5" y1="5" x2="5" y2="-5" />
        </g>
      ))}
    </svg>
  )
}

export default function SiteDetail() {
  const { id } = useParams() // the number in the address /monitors/:id
  const navigate = useNavigate()
  const isPhone = useIsPhone()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const [data, setData] = useState(null) // the answer from GET /api/sites/:id/stats
  const [error, setError] = useState(null) // the error from the last load, if it failed

  const load = useCallback(async () => {
    try {
      setData(await apiFetch(`/api/sites/${id}/stats`))
      setError(null)
    } catch (err) {
      setError(err)
    }
  }, [id])

  // Load once when the page opens, then quietly refresh every 30 seconds while the tab is visible.
  useEffect(() => {
    const first = setTimeout(load, 0) // "right away", but after the page has been drawn once
    const timer = setInterval(() => {
      if (!document.hidden) load()
    }, REFRESH_MS)
    return () => {
      clearTimeout(first)
      clearInterval(timer)
    }
  }, [load])

  async function handleDelete() {
    setDeleteError('')
    setDeleting(true)
    try {
      await apiFetch(`/api/sites/${id}`, { method: 'DELETE' })
      navigate('/monitors', { replace: true })
    } catch (err) {
      setDeleteError(err.message)
      setDeleting(false)
    }
  }

  function retry() {
    setError(null)
    setData(null)
    load()
  }

  const back = (
    <Link to="/monitors" className="sd-back">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M19 12H5M11 6l-6 6 6 6" />
      </svg>
      All monitors
    </Link>
  )

  // ---- 1) first load still running ----
  if (!data && !error) {
    return (
      <div className="sd">
        {back}
        <div className="wake" role="status" style={{ marginTop: 24 }}>
          <i aria-hidden="true" />
          <span>Loading this monitor... The first load can take up to 30 seconds while the server wakes up.</span>
        </div>
      </div>
    )
  }

  // ---- 2) the load failed and we have nothing to show ----
  if (!data && error) {
    // 404 = no such site, 403 = it belongs to someone else. Either way we say "not found",
    // so we do not reveal to a stranger that the site exists.
    if (error.status === 404 || error.status === 403) {
      return (
        <div className="sd">
          {back}
          <div className="card mon-empty" role="alert">
            <h1 className="sd-notfound">Site not found</h1>
            <p className="muted">This monitor does not exist, or it is not in your account.</p>
            <Link to="/monitors" className="btn btn-dark">
              Back to all monitors
            </Link>
          </div>
        </div>
      )
    }
    const offline = error.status === 0
    return (
      <div className="sd">
        {back}
        <div className="card mon-empty" role="alert">
          <h1 className="sd-notfound">{offline ? "Can't reach the server" : 'Something went wrong'}</h1>
          <p className="muted">
            {offline
              ? 'Check your internet connection. If it is fine, the server may still be waking up. Try again in a few seconds.'
              : error.message}
          </p>
          <button type="button" className="btn btn-dark" onClick={retry}>
            Try again
          </button>
        </div>
      </div>
    )
  }

  const { site, totalChecks, uptimePercentage, averageResponseTimeMs, recentHistory } = data
  const latest = recentHistory[0] // newest check, or undefined when there are none yet
  const status = latest ? latest.status : 'pending'
  const summary = buildSummary(site.name, recentHistory, uptimePercentage)
  // The bars read oldest -> newest, but the server sends newest first, so flip them.
  const ticks = buildTicks([...recentHistory].reverse().map((check) => check.status))

  return (
    <div className="sd">
      {back}

      <div className="sd-head">
        <div className="sd-head-text">
          <div className="sd-title-row">
            <h1 className="mon-title">{site.name}</h1>
            <span className={`pill ${STATUS_CLASS[status]}`}>{STATUS_LABEL[status]}</span>
          </div>
          <a className="site-url mono" href={site.url} target="_blank" rel="noopener noreferrer">
            {site.url}
          </a>
        </div>
        <a className="btn btn-line sd-open" href={site.url} target="_blank" rel="noopener noreferrer">
          Open site
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
          </svg>
        </a>
      </div>

      {/* We kept the old numbers on screen, but the latest refresh failed. */}
      {error && (
        <div className="banner mon-gap" role="alert">
          {error.status === 0 ? "Can't reach the server. Showing the last information we had." : error.message}{' '}
          <button type="button" className="mon-link" onClick={load}>
            Try again
          </button>
        </div>
      )}

      {/* Answer first: one sentence that says if the site is OK right now. */}
      <div className={`sd-sum sd-sum-${summary.kind}`} role="status">
        <div>
          <strong>{summary.title}</strong>
          <span>{summary.text}</span>
        </div>
      </div>

      <div className="sd-kpis">
        <div className="card kpi">
          <b>{formatUptime(uptimePercentage)}</b>
          <span>Uptime</span>
        </div>
        <div className="card kpi">
          <b>{formatMs(averageResponseTimeMs)}</b>
          <span>Average response</span>
        </div>
        <div className="card kpi">
          <b>{totalChecks}</b>
          <span>Total checks</span>
        </div>
        <div className="card kpi">
          <b className="kpi-small">{timeAgo(latest?.checkedAt)}</b>
          <span>Last checked</span>
        </div>
      </div>

      <section className="card sd-section" aria-labelledby="sd-bars-title">
        <h2 id="sd-bars-title">Last 20 checks</h2>
        <div className="ticks" role="img" aria-label={`Last ${recentHistory.length} checks: ${recentHistory.filter((c) => c.status === 'up').length} up, ${recentHistory.filter((c) => c.status === 'down').length} down`}>
          {ticks.map((state, index) => (
            <span key={index} className={`tick tick-${state}`} />
          ))}
        </div>
        <p className="muted sd-caption">Oldest on the left, newest on the right. Green = the site answered. Red = it did not.</p>
      </section>

      <section className="card sd-section" aria-labelledby="sd-chart-title">
        <h2 id="sd-chart-title">Response time</h2>
        <ResponseChart history={recentHistory} size={isPhone ? CHART_PHONE : CHART} />
        {recentHistory.length >= 2 && (
          <p className="muted sd-caption">Lower is better. A red cross means the check failed.</p>
        )}
      </section>

      <section className="card sd-section" aria-labelledby="sd-table-title">
        <h2 id="sd-table-title">Recent checks</h2>
        {recentHistory.length === 0 ? (
          <p className="muted">No checks yet. The first one happens within 5 minutes.</p>
        ) : (
          // The wrapper lets the table scroll sideways on a small phone instead of squashing.
          <div className="sd-table-wrap">
            <table className="sd-table">
              <thead>
                <tr>
                  <th scope="col">Time</th>
                  <th scope="col">Result</th>
                  <th scope="col">Response</th>
                </tr>
              </thead>
              <tbody>
                {recentHistory.map((check) => (
                  <tr key={check.id}>
                    <th scope="row">{new Date(check.checkedAt).toLocaleString()}</th>
                    <td>
                      <span className={`pill ${STATUS_CLASS[check.status]}`}>{STATUS_LABEL[check.status]}</span>
                    </td>
                    <td className="mono">{check.status === 'down' ? 'No response' : formatMs(check.responseTimeMs)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="sd-foot">
        <span className="muted">Checks run every 5 minutes. This page refreshes by itself.</span>
        {confirmDelete ? (
          <div className="sd-confirm">
            <span>Delete this site and its history?</span>
            <button type="button" className="btn btn-line btn-danger" onClick={handleDelete} disabled={deleting}>
              {deleting ? 'Deleting...' : 'Yes, delete'}
            </button>
            <button type="button" className="btn btn-line" onClick={() => setConfirmDelete(false)} disabled={deleting}>
              Keep
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="btn btn-line btn-danger"
            onClick={() => {
              setDeleteError('')
              setConfirmDelete(true)
            }}
          >
            Delete this site…
          </button>
        )}
      </div>
      {deleteError && (
        <p className="err" role="alert">
          {deleteError}
        </p>
      )}
    </div>
  )
}
