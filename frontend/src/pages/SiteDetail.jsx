import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { apiFetch } from '../api/client'
import { STATUS_CLASS, STATUS_LABEL, formatMs, formatUptime, timeAgo } from './monitorsHelpers'
import { CHART, buildChart, chartSummary, toPath } from './siteDetailHelpers'
import './Monitors.css' // re-use the stat-card look (.mon-stats, .stat) instead of copying it
import './SiteDetail.css'

// The checker looks at each site every 5 minutes, so asking more often than every 30 seconds
// would not show anything new.
const REFRESH_MS = 30000

// The line chart, drawn by hand as an SVG picture (no chart library needed).
function ResponseChart({ history }) {
  // A line needs at least two points, so with fewer checks we explain instead of drawing.
  if (history.length < 2) {
    return (
      <p className="muted sd-chart-empty">
        The chart appears after two checks. PulseCheck checks every 5 minutes.
      </p>
    )
  }

  const { segments, dots, downs, ticks, baseline } = buildChart(history)
  return (
    <svg
      className="sd-chart"
      viewBox={`0 0 ${CHART.width} ${CHART.height}`}
      role="img"
      aria-label={chartSummary(history)}
    >
      {/* light guide lines + the ms numbers on the left */}
      {ticks.map((tick) => (
        <g key={tick.ms}>
          <line x1={CHART.left} x2={CHART.width - CHART.right} y1={tick.y} y2={tick.y} className="sd-grid" />
          <text x={CHART.left - 8} y={tick.y + 4} textAnchor="end" className="sd-axis">
            {tick.ms} ms
          </text>
        </g>
      ))}

      {/* "old" and "new" labels so it is clear which way time runs */}
      <text x={CHART.left} y={CHART.height - 8} className="sd-axis">
        Older
      </text>
      <text x={CHART.width - CHART.right} y={CHART.height - 8} textAnchor="end" className="sd-axis">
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

  function retry() {
    setError(null)
    setData(null)
    load()
  }

  const back = (
    <Link to="/monitors" className="sd-back">
      ← All monitors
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

  return (
    <div className="sd">
      {back}

      <div className="sd-head">
        <div className="sd-head-text">
          <h1 className="mon-title">{site.name}</h1>
          <a className="site-url mono" href={site.url} target="_blank" rel="noopener noreferrer">
            {site.url}
          </a>
        </div>
        <span className={`pill ${STATUS_CLASS[status]}`}>{STATUS_LABEL[status]}</span>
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

      <div className="mon-stats">
        <div className="card stat">
          <b>{formatUptime(uptimePercentage)}</b>
          <span>Uptime</span>
        </div>
        <div className="card stat">
          <b>{formatMs(averageResponseTimeMs)}</b>
          <span>Average response</span>
        </div>
        <div className="card stat">
          <b>{totalChecks}</b>
          <span>Total checks</span>
        </div>
        <div className="card stat">
          <b className="sd-small">{timeAgo(latest?.checkedAt)}</b>
          <span>Last checked</span>
        </div>
      </div>

      <section className="card sd-section" aria-labelledby="sd-chart-title">
        <h2 id="sd-chart-title">Response time</h2>
        <ResponseChart history={recentHistory} />
        {recentHistory.length >= 2 && (
          <p className="muted sd-caption">Last {recentHistory.length} checks. A red cross means the check failed.</p>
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
                  <th scope="col">Status</th>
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
                    <td className="mono">{formatMs(check.responseTimeMs)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
