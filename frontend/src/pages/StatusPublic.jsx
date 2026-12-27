import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { apiFetch } from '../api/client'
import { useAuth } from '../auth/useAuth'
import { PulseIcon } from '../components/Logo'
import { buildTicks, formatClock, formatMs, formatUptime } from './monitorsHelpers'
import { buildBarTips, buildHeadline, describeBars } from './statusHelpers'
import './StatusPublic.css'

// The checker looks at every site every 5 minutes, so asking more often than every 30 seconds shows nothing new.
const REFRESH_MS = 30000

// The PUBLIC status page: /status/<random code>. Anyone with the link can open it, logged in or not,
// so it sits outside the login check and outside the AppShell (the sidebar). It only reads data
// (GET /api/status/<code>) and the server only answers for sites whose owner switched sharing on.
export default function StatusPublic() {
  const { slug } = useParams()
  const { isLoggedIn } = useAuth()
  const [page, setPage] = useState(null) // what the server sent; null = nothing to show
  const [error, setError] = useState(null) // error of the last load, if it failed
  const [loaded, setLoaded] = useState(false) // true once the first answer (good or bad) has arrived

  // "Save to my account" (only for logged-in visitors). We remember WHICH page was saved, so the
  // "Saved" state belongs to this link and not to whatever page is open next.
  const [savedSlug, setSavedSlug] = useState(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  const load = useCallback(async () => {
    try {
      // auth:false = do not send a login token. This page needs none, and it must work for visitors.
      setPage(await apiFetch(`/api/status/${encodeURIComponent(slug)}`, { auth: false }))
      setError(null)
    } catch (err) {
      // 404 = wrong link, or the owner switched sharing off: stop showing any old data.
      if (err.status === 404) setPage(null)
      setError(err)
    } finally {
      setLoaded(true)
    }
  }, [slug])

  // Load once when the page opens, then quietly refresh every 30 seconds while it is visible.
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

  // Each page sets its own title in the browser tab.
  useEffect(() => {
    document.title = page ? `${page.name} status – PulseCheck` : 'Status page – PulseCheck'
  }, [page])

  // Keep this page in the visitor's own Status pages list. Unlike the page's own data fetch (auth:false),
  // this request DOES send the login token, because only a logged-in person can save.
  async function savePage() {
    setSaveError('')
    setSaving(true)
    try {
      await apiFetch('/api/saved-status-pages', { method: 'POST', body: { link: slug } })
      setSavedSlug(slug)
    } catch (err) {
      setSaveError(err.message) // for example "That is your own website, so it is already in your list above."
    } finally {
      setSaving(false)
    }
  }

  function retry() {
    setError(null)
    setLoaded(false)
    load()
  }

  const notFound = error && error.status === 404
  const headline = page ? buildHeadline(page) : null

  return (
    <div className="stp">
      <div className="stp-col">
        <header className="stp-bar">
          <span className="stp-mark">
            <span className="stp-logo">
              <PulseIcon />
            </span>
            Status page
          </span>
          {page && page.lastCheckedAt && (
            <span>
              Last updated <span className="mono">{formatClock(page.lastCheckedAt)}</span>
            </span>
          )}
        </header>

        <main className="stp-main">
          {/* first load still running */}
          {!loaded && (
            <div className="wake" role="status">
              <i aria-hidden="true" />
              <span>Loading this status page... The first load can take up to 30 seconds while the server wakes up.</span>
            </div>
          )}

          {/* wrong link or sharing switched off */}
          {loaded && notFound && (
            <section className="card stp-lost">
              <h1>This status page doesn&rsquo;t exist</h1>
              <p className="muted">The link may have a typo, or the owner may have stopped sharing this page.</p>
              <Link className="btn btn-dark" to="/">
                Go to PulseCheck
              </Link>
            </section>
          )}

          {/* the first load failed and there is nothing to show */}
          {loaded && error && !notFound && !page && (
            <section className="card stp-lost stp-offline" role="alert">
              <h1>{error.status === 0 ? "We can't reach the server" : 'Something went wrong'}</h1>
              {error.status === 0 ? (
                <p className="muted">
                  This usually fixes itself. Our free server goes to sleep when nobody uses it, and waking it can take up to 30
                  seconds.
                </p>
              ) : (
                <p className="muted">{error.message}</p>
              )}
              <button type="button" className="btn btn-dark" onClick={retry}>
                Try again
              </button>
            </section>
          )}

          {page && (
            <>
              {/* we kept the old information on screen, but the latest refresh failed */}
              {error && !notFound && (
                <div className="banner stp-gap" role="alert">
                  {error.status === 0 ? "Can't reach the server. Showing the last information we had." : error.message}{' '}
                  <button type="button" className="stp-link-btn" onClick={load}>
                    Try again
                  </button>
                </div>
              )}

              <h1 className="stp-name">{page.name}</h1>
              {page.url && <p className="stp-url mono">{page.url}</p>}

              <section className={`card stp-banner stp-banner-${headline.tone}`} role="status" aria-live="polite">
                <span className="stp-dot" aria-hidden="true" />
                <div>
                  <h2>{headline.title}</h2>
                  <p>{headline.text}</p>
                </div>
              </section>

              <div className="stp-stats">
                <div className="card stp-stat">
                  <strong>{formatUptime(page.uptimePercentage)}</strong>
                  <span className="muted">Uptime · all checks so far</span>
                </div>
                <div className="card stp-stat">
                  <strong>{formatMs(page.averageResponseTimeMs)}</strong>
                  <span className="muted">Average response time</span>
                </div>
              </div>

              <section className="card stp-checks" aria-labelledby="stp-checks-title">
                <div className="stp-checks-head">
                  <h2 id="stp-checks-title">Last 20 checks</h2>
                  <span className="muted">One bar every 5 minutes</span>
                </div>
                {/* The newest 20 checks, oldest on the left. Same bars as the Monitors page. */}
                <div className="ticks stp-ticks" role="img" aria-label={describeBars(page.recentChecks)}>
                  {(() => {
                    const tips = buildBarTips(page.recentChecks)
                    return buildTicks(page.recentChecks.map((check) => check.status)).map((status, index) => (
                      <span key={index} className={`tick tick-${status}`} title={tips[index]} />
                    ))
                  })()}
                </div>
                {page.recentChecks.length > 0 && (
                  <div className="stp-ends mono">
                    <span>{formatClock(page.recentChecks[0].checkedAt)}</span>
                    <span>{formatClock(page.recentChecks[page.recentChecks.length - 1].checkedAt)}</span>
                  </div>
                )}
                {/* A small key, so the bars are explained in words and not only by colour. */}
                <ul className="stp-legend">
                  <li>
                    <i className="tick-up" aria-hidden="true" />
                    Up
                  </li>
                  <li>
                    <i className="tick-down" aria-hidden="true" />
                    Down
                  </li>
                  <li>
                    <i className="tick-none" aria-hidden="true" />
                    Not checked yet
                  </li>
                </ul>
              </section>

              {/* Saving: only for people who are logged in. Logged-out visitors just see this page, and a quiet login link. */}
              <div className="stp-save">
                {isLoggedIn ? (
                  savedSlug === slug ? (
                    <p className="stp-save-done" role="status">
                      <strong>Saved.</strong> It is in your <Link to="/status-pages">Status pages</Link> list.
                    </p>
                  ) : (
                    <>
                      <button type="button" className="btn btn-line" onClick={savePage} disabled={saving}>
                        {saving ? 'Saving...' : 'Save to my account'}
                      </button>
                      <span className="muted">Keeps this page in your Status pages list.</span>
                    </>
                  )
                ) : (
                  <Link className="stp-login" to="/login">
                    Log in to save this page
                  </Link>
                )}
              </div>
              {saveError && (
                <p className="err stp-save-error" role="alert">
                  {saveError}
                </p>
              )}
            </>
          )}
        </main>

        <footer className="stp-foot">
          <span>{page ? 'Checked every 5 minutes · times in your local time' : ''}</span>
          <span>
            Powered by <Link to="/">PulseCheck</Link> · <Link to="/signup">Monitor your own site free</Link> ·{' '}
            <Link to="/privacy">Privacy</Link>
          </span>
        </footer>
      </div>
    </div>
  )
}
