import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../api/client'
import { STATUS_CLASS, STATUS_LABEL } from './monitorsHelpers'
import { buildPublicLink, copyToClipboard, shortLink } from './statusHelpers'
import './StatusPages.css'

// "Status pages" (inside the AppShell, login needed). Every website you monitor can have a public,
// read-only page. It is PRIVATE until you switch sharing on here; switching it off makes the link
// stop working straight away. All the work is done by the server (GET/PUT /api/status-pages).
export default function StatusPages() {
  const [sites, setSites] = useState(null) // the list from the server; null = still loading
  const [error, setError] = useState(null) // error of the first load
  const [actionError, setActionError] = useState('')
  const [busyId, setBusyId] = useState(null) // the site whose switch is being saved
  const [copied, setCopied] = useState(null) // { id, ok } for the "Copied" message
  const copyTimer = useRef(null)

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
      <p className="sp-intro muted">
        Share a read-only page for any website you monitor. Anyone with the link can open it without logging in. It shows only
        the site name, its address, its status, uptime and recent checks, and nothing about your account. A page stays private
        until you switch sharing on.
      </p>
      <p className="sp-all">
        <Link className="btn btn-line" to="/status">
          See all public status pages
        </Link>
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

                  {/* Consent text: always visible next to the switch (never a tooltip), so nobody shares by accident. */}
                  <p className="sp-consent">
                    {site.isPublic
                      ? 'Shared: everyone can see this website’s name and address in the public list.'
                      : 'If you switch this on, this website’s name and address appear in a public list that everyone can see.'}
                  </p>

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
    </div>
  )
}
