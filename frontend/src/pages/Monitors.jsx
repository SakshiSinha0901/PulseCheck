import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../api/client'
import {
  STATUS_CLASS,
  STATUS_LABEL,
  buildDownSummary,
  buildTicks,
  formatClock,
  formatMs,
  formatUptime,
  normalizeSiteUrl,
  timeAgo,
} from './monitorsHelpers'
import './Monitors.css'

// The checker looks at every site every 5 minutes, so asking the server more often than
// every 30 seconds would not show anything new.
const REFRESH_MS = 30000

export default function Monitors() {
  const [data, setData] = useState(null) // { totals, sites } from GET /api/sites/summary
  const [error, setError] = useState(null) // the error from the last load, if it failed

  const [formOpen, setFormOpen] = useState(false)
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const [confirmId, setConfirmId] = useState(null) // the site whose "Delete?" question is open
  const [deletingId, setDeletingId] = useState(null)
  const [actionError, setActionError] = useState('')

  const load = useCallback(async () => {
    try {
      setData(await apiFetch('/api/sites/summary'))
      setError(null)
    } catch (err) {
      setError(err)
    }
  }, [])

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

  function retry() {
    setError(null)
    setData(null)
    load()
  }

  function openForm() {
    setFormError('')
    setFormOpen(true)
  }

  function closeForm() {
    setFormOpen(false)
    setName('')
    setAddress('')
    setFormError('')
  }

  async function handleAdd(event) {
    event.preventDefault()
    setFormError('')

    const trimmedName = name.trim()
    if (!trimmedName) return setFormError('Give the website a name, for example "My portfolio".')
    const checked = normalizeSiteUrl(address)
    if (checked.error) return setFormError(checked.error)

    setSaving(true)
    try {
      await apiFetch('/api/sites', { method: 'POST', body: { name: trimmedName, url: checked.url } })
      closeForm()
      await load()
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id) {
    setActionError('')
    setDeletingId(id)
    try {
      await apiFetch(`/api/sites/${id}`, { method: 'DELETE' })
      setConfirmId(null)
      await load()
    } catch (err) {
      setActionError(err.message)
    } finally {
      setDeletingId(null)
    }
  }

  // ---- 1) first load still running ----
  if (!data && !error) {
    return (
      <div className="mon">
        <h1 className="mon-title">Monitors</h1>
        <div className="wake" role="status" style={{ marginTop: 24 }}>
          <i aria-hidden="true" />
          <span>Loading your monitors... The first load can take up to 30 seconds while the server wakes up.</span>
        </div>
      </div>
    )
  }

  // ---- 2) the first load failed, so there is nothing to show ----
  if (!data && error) {
    const offline = error.status === 0
    return (
      <div className="mon">
        <h1 className="mon-title">Monitors</h1>
        <div className="card mon-error" role="alert">
          <h2>{offline ? "We can't reach the server" : 'Something went wrong'}</h2>
          {offline ? (
            <>
              <p>
                This usually fixes itself. Our free server goes to sleep when nobody uses it, and waking it can take up to
                30 seconds.
              </p>
              <p className="muted">Your websites are safe. Nothing was deleted.</p>
            </>
          ) : (
            <p>{error.message}</p>
          )}
          <div>
            <button type="button" className="btn btn-dark" onClick={retry}>
              Try again
            </button>
          </div>
        </div>
      </div>
    )
  }

  const { totals, sites } = data
  const downSummary = buildDownSummary(sites)

  return (
    <div className="mon">
      <div className="mon-head">
        <div>
          <h1 className="mon-title">Monitors</h1>
          <p className="mon-sub">
            {sites.length > 0
              ? `${totals.sites} ${totals.sites === 1 ? 'website' : 'websites'} · checked every 5 minutes · times shown in your local time`
              : 'Times are shown in your local time.'}
          </p>
        </div>
        {!formOpen && sites.length > 0 && (
          <button type="button" className="btn btn-dark" onClick={openForm}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
            Add website
          </button>
        )}
      </div>

      {/* We kept the old list on screen, but the latest refresh failed. */}
      {error && (
        <div className="banner mon-gap" role="alert">
          {error.status === 0 ? "Can't reach the server. Showing the last information we had." : error.message}{' '}
          <button type="button" className="mon-link" onClick={load}>
            Try again
          </button>
        </div>
      )}
      {actionError && (
        <div className="banner mon-gap" role="alert">
          {actionError}
        </div>
      )}

      {/* Red box that says which sites are down right now. */}
      {downSummary && (
        <div className="mon-down" role="alert">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 8v5M12 16.5v.01" />
            <circle cx="12" cy="12" r="9" />
          </svg>
          <div>
            <strong>{downSummary.title}</strong>
            <p>{downSummary.text}</p>
          </div>
        </div>
      )}

      {formOpen && (
        <form className="card mon-form" onSubmit={handleAdd} noValidate>
          <div className="field">
            <label htmlFor="site-name">Name</label>
            <input
              id="site-name"
              className={`input${formError && !name.trim() ? ' bad' : ''}`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="My portfolio"
              maxLength={80}
              autoFocus
            />
          </div>
          <div className="field">
            <label htmlFor="site-url">Website address</label>
            <input
              id="site-url"
              className="input"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="https://example.com"
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
            />
          </div>
          {formError && (
            <p className="err mon-form-wide" role="alert">
              {formError}
            </p>
          )}
          <div className="mon-form-actions mon-form-wide">
            <button type="submit" className="btn btn-dark" disabled={saving}>
              {saving ? 'Adding...' : 'Add website'}
            </button>
            <button type="button" className="btn btn-line" onClick={closeForm} disabled={saving}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {sites.length === 0 && !formOpen && (
        <div className="card mon-empty">
          <h2>No websites yet</h2>
          <p className="muted">
            Add your first website and we will check it within 5 minutes. You will get an email if it ever goes down.
          </p>
          <button type="button" className="btn btn-dark" onClick={openForm}>
            Add your first website
          </button>
        </div>
      )}

      {sites.length > 0 && (
        <ul className="site-grid">
          {sites.map((site) => {
            const asking = confirmId === site.id
            const deleting = deletingId === site.id
            const ticks = buildTicks(site.recentChecks)
            const isDown = site.currentStatus === 'down'
            return (
              <li key={site.id} className={`card site${isDown ? ' site-is-down' : ''}`}>
                <div className="site-top">
                  <div className="site-main">
                    <strong>
                      {/* Opens the detail page for this site (chart + recent checks). */}
                      <Link className="site-name-link" to={`/monitors/${site.id}`}>
                        {site.name}
                      </Link>
                    </strong>
                    <a className="site-url mono" href={site.url} target="_blank" rel="noopener noreferrer">
                      {site.url}
                    </a>
                  </div>
                  <span className={`pill ${STATUS_CLASS[site.currentStatus]}`}>{STATUS_LABEL[site.currentStatus]}</span>
                </div>

                {/* The newest 20 checks, oldest on the left. Green = up, red = down, grey = no check yet. */}
                <div className="ticks" role="img" aria-label={tickDescription(site.recentChecks)}>
                  {ticks.map((status, index) => (
                    <span key={index} className={`tick tick-${status}`} />
                  ))}
                </div>

                <dl className="site-stats">
                  <div>
                    <dt>Uptime</dt>
                    <dd>{formatUptime(site.uptimePercentage)}</dd>
                  </div>
                  <div>
                    <dt>Avg response</dt>
                    <dd>{formatMs(site.averageResponseTimeMs)}</dd>
                  </div>
                  <div>
                    <dt>{isDown && site.downSince ? 'Down since' : 'Last checked'}</dt>
                    <dd>
                      {isDown && site.downSince
                        ? formatClock(site.downSince)
                        : timeAgo(site.lastCheckedAt)}
                    </dd>
                  </div>
                </dl>

                <div className="site-actions">
                  {asking ? (
                    <>
                      <span className="site-ask">Delete this site and its history?</span>
                      <button
                        type="button"
                        className="btn btn-line btn-danger"
                        onClick={() => handleDelete(site.id)}
                        disabled={deleting}
                      >
                        {deleting ? 'Deleting...' : 'Yes, delete'}
                      </button>
                      <button type="button" className="btn btn-line" onClick={() => setConfirmId(null)} disabled={deleting}>
                        Keep
                      </button>
                    </>
                  ) : (
                    <>
                      <Link className="btn btn-line" to={`/monitors/${site.id}`}>
                        Details
                      </Link>
                      <button
                        type="button"
                        className="btn btn-line"
                        onClick={() => {
                          setActionError('')
                          setConfirmId(site.id)
                        }}
                        aria-label={`Delete ${site.name}`}
                      >
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

// Words for screen readers, because the bars are only colours: "Last 20 checks: 18 up, 2 down".
function tickDescription(recentChecks) {
  if (!recentChecks || recentChecks.length === 0) return 'No checks yet'
  const down = recentChecks.filter((status) => status === 'down').length
  return `Last ${recentChecks.length} checks: ${recentChecks.length - down} up, ${down} down`
}
