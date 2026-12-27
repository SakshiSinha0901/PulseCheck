import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../api/client'
import { STATUS_CLASS, STATUS_LABEL, buildTicks, formatUptime, timeAgo } from './monitorsHelpers'
import { buildPublicLink, copyToClipboard, describeTicks, shortLink } from './statusHelpers'
import './StatusPages.css'

// "Status pages" (inside the AppShell, login needed). Every website you monitor can have a public,
// read-only page. It is PRIVATE until you switch sharing on here; switching it off makes the link
// stop working straight away. All the work is done by the server (GET/PUT /api/status-pages).
// Below your own sites there is a second section: status pages other people shared with you, which you
// saved by pasting their link (GET/POST/DELETE /api/saved-status-pages). There is no public directory:
// you only see pages whose link you were given.

// The saved pages are re-read quietly every 30 seconds (the checker runs every 5 minutes).
const REFRESH_MS = 30000
export default function StatusPages() {
  const [sites, setSites] = useState(null) // the list from the server; null = still loading
  const [error, setError] = useState(null) // error of the first load
  const [actionError, setActionError] = useState('')
  const [busyId, setBusyId] = useState(null) // the site whose switch is being saved
  const [copied, setCopied] = useState(null) // { id, ok } for the "Copied" message
  const copyTimer = useRef(null)

  // ---- the "saved by link" section ----
  const [saved, setSaved] = useState(null) // list from the server; null = not loaded yet
  const [savedError, setSavedError] = useState(null)
  const [linkText, setLinkText] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [saveNote, setSaveNote] = useState('')
  const [confirmId, setConfirmId] = useState(null) // the saved item whose "Remove?" question is open
  const [removingId, setRemovingId] = useState(null)
  const [removeError, setRemoveError] = useState('')

  const load = useCallback(async () => {
    try {
      const data = await apiFetch('/api/status-pages')
      setSites(data.sites)
      setError(null)
    } catch (err) {
      setError(err)
    }
  }, [])

  useEffect(() => {
    document.title = 'Status pages – PulseCheck'
    const first = setTimeout(load, 0) // "right away", but after the page has been drawn once
    return () => {
      clearTimeout(first)
      clearTimeout(copyTimer.current)
    }
  }, [load])

  const loadSaved = useCallback(async () => {
    try {
      const data = await apiFetch('/api/saved-status-pages')
      setSaved(data.items)
      setSavedError(null)
    } catch (err) {
      setSavedError(err)
    }
  }, [])

  // Load the saved pages once, then quietly refresh every 30 seconds while the page is visible.
  useEffect(() => {
    const first = setTimeout(loadSaved, 0)
    const timer = setInterval(() => {
      if (!document.hidden) loadSaved()
    }, REFRESH_MS)
    return () => {
      clearTimeout(first)
      clearInterval(timer)
    }
  }, [loadSaved])

  // Save a page someone shared: the server accepts a full link or just the code and checks it.
  async function handleSave(event) {
    event.preventDefault()
    setSaveError('')
    setSaveNote('')
    if (!linkText.trim()) return setSaveError('Paste the status page link first.')

    setSaving(true)
    try {
      await apiFetch('/api/saved-status-pages', { method: 'POST', body: { link: linkText.trim() } })
      setLinkText('')
      setSaveNote('Saved. It now shows in the list below.')
      await loadSaved()
    } catch (err) {
      setSaveError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleRemove(id) {
    setRemoveError('')
    setRemovingId(id)
    try {
      await apiFetch(`/api/saved-status-pages/${id}`, { method: 'DELETE' })
      setConfirmId(null)
      await loadSaved()
    } catch (err) {
      setRemoveError(err.message)
      if (err.status === 404) loadSaved() // already gone: just refresh the list
    } finally {
      setRemovingId(null)
    }
  }

  function retry() {
    setError(null)
    setSites(null)
    load()
  }

  // Switch sharing on or off for one site, then replace that row with what the server says.
  async function toggle(site) {
    setActionError('')
    setBusyId(site.id)
    try {
      const result = await apiFetch(`/api/status-pages/${site.id}`, {
        method: 'PUT',
        body: { enabled: !site.isPublic },
      })
      setSites((list) => list.map((row) => (row.id === site.id ? { ...row, isPublic: result.isPublic, slug: result.slug } : row)))
    } catch (err) {
      setActionError(err.status === 404 ? 'That website no longer exists. The list was refreshed.' : err.message)
      if (err.status === 404) load()
    } finally {
      setBusyId(null)
    }
  }

  async function copy(site) {
    const link = buildPublicLink(site.slug, window.location.origin)
    const ok = await copyToClipboard(link)
    // If the browser refused to copy, select the link so the visitor can press Ctrl+C / long-press.
    if (!ok) document.getElementById(`sp-link-${site.id}`)?.select()
    setCopied({ id: site.id, ok })
    clearTimeout(copyTimer.current)
    copyTimer.current = setTimeout(() => setCopied(null), 2500)
  }

  // ---- 1) first load still running ----
  if (!sites && !error) {
    return (
      <div className="sp">
        <h1 className="sp-title">Status pages</h1>
        <div className="wake" role="status" style={{ marginTop: 24 }}>
          <i aria-hidden="true" />
          <span>Loading your status pages... The first load can take up to 30 seconds while the server wakes up.</span>
        </div>
      </div>
    )
  }

  // ---- 2) the first load failed ----
  if (!sites && error) {
    const offline = error.status === 0
    return (
      <div className="sp">
        <h1 className="sp-title">Status pages</h1>
        <div className="card sp-error" role="alert">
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

  return (
    <div className="sp">
      <h1 className="sp-title">Status pages</h1>
      <h2 className="sp-h2">Your websites</h2>
      <p className="sp-intro muted">
        Share a read-only page for any website you monitor. Anyone with the link can open it without logging in. It shows only
        the site name, its address, its status, uptime and recent checks, and nothing about your account. A page stays private
        until you switch sharing on.
      </p>

      {actionError && (
        <div className="banner sp-gap" role="alert">
          {actionError}
        </div>
      )}

      {sites.length === 0 ? (
        <div className="card sp-empty">
          <h2>No status pages yet</h2>
          <p className="muted">Add your first website on the Monitors page. Then come back here to share its status page.</p>
          <Link className="btn btn-dark" to="/monitors">
            Go to Monitors
          </Link>
        </div>
      ) : (
        <>
          <ul className="card sp-list">
            {sites.map((site) => {
              const link = site.isPublic && site.slug ? buildPublicLink(site.slug, window.location.origin) : null
              const justCopied = copied && copied.id === site.id
              return (
                <li key={site.id} className="sp-row">
                  <div className="sp-main">
                    <strong id={`sp-name-${site.id}`}>{site.name}</strong>
                    <span className="sp-url mono">{site.url}</span>
                  </div>

                  <span className={`pill ${STATUS_CLASS[site.currentStatus]}`}>{STATUS_LABEL[site.currentStatus]}</span>

                  {/* A real button with role="switch": keyboard users can press Space or Enter on it, and
                      screen readers say "on" or "off". The words On / Off next to it mean the colour is never the only signal. */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={site.isPublic}
                    aria-labelledby={`sp-share-${site.id} sp-name-${site.id}`}
                    className="sp-switch"
                    onClick={() => toggle(site)}
                    disabled={busyId === site.id}
                  >
                    <span id={`sp-share-${site.id}`} className="sp-switch-label">
                      Share publicly
                    </span>
                    <span className="sp-track" aria-hidden="true">
                      <span className="sp-knob" />
                    </span>
                    <span className="sp-state" aria-hidden="true">
                      {site.isPublic ? 'On' : 'Off'}
                    </span>
                  </button>

                  {link ? (
                    <div className="sp-share">
                      <input
                        id={`sp-link-${site.id}`}
                        className="sp-link mono"
                        value={shortLink(link)}
                        readOnly
                        aria-label={`Public link for ${site.name}`}
                        onFocus={(event) => event.target.select()}
                      />
                      <div className="sp-acts">
                        <button type="button" className={`btn ${justCopied && copied.ok ? 'btn-done' : 'btn-line'}`} onClick={() => copy(site)}>
                          {justCopied ? (copied.ok ? 'Copied' : 'Select and copy') : 'Copy link'}
                        </button>
                        <a className="btn btn-line" href={link} target="_blank" rel="noopener noreferrer">
                          Open
                          <span className="sp-sr"> (opens in a new tab)</span>
                        </a>
                      </div>
                      <span className="sp-sr" role="status">
                        {justCopied ? (copied.ok ? 'Link copied' : 'Could not copy. The link is selected.') : ''}
                      </span>
                    </div>
                  ) : (
                    <p className="sp-private muted">Private. Only you can see this website.</p>
                  )}
                </li>
              )
            })}
          </ul>
          <p className="sp-note muted">
            Links use a random code, so nobody can guess another site&rsquo;s page. Switching sharing off makes the link stop
            working straight away.
          </p>
        </>
      )}

      {/* ---- Status pages other people shared with you ---- */}
      <section className="sp-saved" aria-labelledby="sp-saved-title">
        <h2 id="sp-saved-title" className="sp-h2">
          Saved status pages
        </h2>
        <p className="sp-intro muted">
          Did someone send you a link to their status page? Paste it here to keep it in your account. You only see a page
          while its owner keeps sharing it.
        </p>

        <form className="card sp-save-form" onSubmit={handleSave} noValidate>
          <div className="field">
            <label htmlFor="sp-save-link">Paste a status page link</label>
            <input
              id="sp-save-link"
              className={`input${saveError ? ' bad' : ''}`}
              value={linkText}
              onChange={(e) => setLinkText(e.target.value)}
              placeholder="https://.../status/..."
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              aria-describedby={saveError ? 'sp-save-error' : undefined}
            />
          </div>
          <button type="submit" className="btn btn-dark" disabled={saving}>
            {saving ? 'Saving...' : 'Save'}
          </button>
          {saveError && (
            <p id="sp-save-error" className="err sp-save-wide" role="alert">
              {saveError}
            </p>
          )}
          {saveNote && !saveError && (
            <p className="sp-save-wide sp-ok" role="status">
              {saveNote}
            </p>
          )}
        </form>

        {removeError && (
          <div className="banner sp-gap" role="alert">
            {removeError}
          </div>
        )}

        {!saved && !savedError && (
          <div className="wake" role="status">
            <i aria-hidden="true" />
            <span>Loading your saved pages...</span>
          </div>
        )}
        {!saved && savedError && (
          <div className="banner" role="alert">
            {savedError.status === 0 ? "Can't reach the server." : savedError.message}{' '}
            <button type="button" className="sp-link-btn" onClick={loadSaved}>
              Try again
            </button>
          </div>
        )}
        {saved && saved.length === 0 && (
          <div className="card sp-empty sp-empty-small">
            <p className="muted">
              Nothing saved yet. When someone sends you the link to their status page, paste it above and it will show up
              here.
            </p>
          </div>
        )}
        {saved && saved.length > 0 && (
          <ul className="sp-grid">
            {saved.map((item) => {
              const asking = confirmId === item.id
              const removing = removingId === item.id
              // The "Remove?" question is the same for both kinds of card.
              const removeButtons = asking ? (
                <>
                  <span className="sp-ask">Remove this saved page?</span>
                  <button type="button" className="btn btn-line btn-danger" onClick={() => handleRemove(item.id)} disabled={removing}>
                    {removing ? 'Removing...' : 'Yes, remove'}
                  </button>
                  <button type="button" className="btn btn-line" onClick={() => setConfirmId(null)} disabled={removing}>
                    Keep
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="btn btn-line"
                  onClick={() => {
                    setRemoveError('')
                    setConfirmId(item.id)
                  }}
                  aria-label={item.available ? `Remove saved page ${item.name}` : 'Remove this saved page'}
                >
                  Remove
                </button>
              )

              // The owner stopped sharing: a calm card, and the server sent no details at all.
              if (!item.available) {
                return (
                  <li key={item.id} className="card sp-saved-card sp-saved-gone">
                    <strong>This page is no longer shared</strong>
                    <p className="muted">The owner switched sharing off, so it cannot be shown. You can remove it from your list.</p>
                    <div className="sp-saved-actions">{removeButtons}</div>
                  </li>
                )
              }

              return (
                <li key={item.id} className={`card sp-saved-card${item.currentStatus === 'down' ? ' sp-saved-down' : ''}`}>
                  <div className="sp-saved-top">
                    <div className="sp-main">
                      <strong>{item.name}</strong>
                      {item.url && <span className="sp-url mono">{item.url}</span>}
                    </div>
                    <span className={`pill ${STATUS_CLASS[item.currentStatus]}`}>{STATUS_LABEL[item.currentStatus]}</span>
                  </div>

                  {/* The newest 20 checks, oldest on the left. Same bars as the Monitors page. */}
                  <div className="ticks" role="img" aria-label={describeTicks(item.recentChecks)}>
                    {buildTicks(item.recentChecks).map((status, index) => (
                      <span key={index} className={`tick tick-${status}`} />
                    ))}
                  </div>

                  <dl className="sp-saved-stats">
                    <div>
                      <dt>Uptime</dt>
                      <dd>{formatUptime(item.uptimePercentage)}</dd>
                    </div>
                    <div>
                      <dt>Last checked</dt>
                      <dd>{timeAgo(item.lastCheckedAt)}</dd>
                    </div>
                  </dl>

                  <div className="sp-saved-actions">
                    {!asking && (
                      <Link className="btn btn-line" to={`/status/${item.slug}`}>
                        Open
                        <span className="sp-sr"> {item.name}</span>
                      </Link>
                    )}
                    {removeButtons}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
