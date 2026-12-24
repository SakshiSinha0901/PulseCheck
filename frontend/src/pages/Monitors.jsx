import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../api/client'
import { useAuth } from '../auth/useAuth'
import {
  STATUS_CLASS,
  STATUS_LABEL,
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
  const { user } = useAuth()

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
        <div className="card mon-empty" role="alert">
          <h2>{offline ? "Can't reach the server" : 'Something went wrong'}</h2>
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

  const { totals, sites } = data

  return (
    <div className="mon">
      <div className="mon-head">
        <div>
          <h1 className="mon-title">Monitors</h1>
          <p className="mon-sub">Every site is checked every 5 minutes.</p>
        </div>
        {!formOpen && sites.length > 0 && (
          <button type="button" className="btn btn-dark" onClick={openForm}>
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

      {sites.length > 0 && (
        <div className="mon-stats">
          <div className="card stat">
            <b>{totals.sites}</b>
            <span>Websites</span>
          </div>
          <div className="card stat stat-up">
            <b>{totals.up}</b>
            <span>Up</span>
          </div>
          <div className="card stat stat-down">
            <b>{totals.down}</b>
            <span>Down</span>
          </div>
          <div className="card stat stat-pend">
            <b>{totals.pending}</b>
            <span>Waiting</span>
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
            Add your first website. PulseCheck will check it every 5 minutes and email {user?.email || 'you'} when it
            stops working, and again when it is back.
          </p>
          <button type="button" className="btn btn-dark" onClick={openForm}>
            Add your first website
          </button>
        </div>
      )}

      {sites.length > 0 && (
        <ul className="site-list">
          {sites.map((site) => {
            const asking = confirmId === site.id
            const deleting = deletingId === site.id
            return (
              <li key={site.id} className="card site">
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

                <dl className="site-stats">
                  <div>
                    <dt>Uptime</dt>
                    <dd>{formatUptime(site.uptimePercentage)}</dd>
                  </div>
                  <div>
                    <dt>Response</dt>
                    <dd>{formatMs(site.lastResponseTimeMs)}</dd>
                  </div>
                  <div>
                    <dt>Last checked</dt>
                    <dd>{timeAgo(site.lastCheckedAt)}</dd>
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
