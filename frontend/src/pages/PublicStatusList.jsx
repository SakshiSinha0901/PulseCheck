import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../api/client'
import { useAuth } from '../auth/useAuth'
import Logo from '../components/Logo'
import { buildPublicLink, copyToClipboard } from './statusHelpers'
import './PublicStatusList.css'

// "Public status pages" (/status): the list of every website whose owner switched sharing on.
// Anyone can open it, logged in or not, so it sits outside the login check and outside the AppShell.
// The server sends only { slug, name, url } for each site (GET /api/status?q=...).
export default function PublicStatusList() {
  const { isLoggedIn } = useAuth()
  const [pages, setPages] = useState(null) // the list from the server; null = loading
  const [error, setError] = useState(null) // error of the last load
  const [typed, setTyped] = useState('') // what is in the search box right now
  const [searched, setSearched] = useState('') // the search that the list on screen belongs to
  const [copied, setCopied] = useState(null) // { slug, ok } for the "Copied" message
  const copyTimer = useRef(null)
  const lastRequest = useRef(0) // numbers the requests, so a slow old answer cannot replace a newer one

  const load = useCallback(async (query) => {
    const mine = ++lastRequest.current
    try {
      // auth:false = do not send a login token. This page needs none, and it must work for visitors.
      const data = await apiFetch(`/api/status?q=${encodeURIComponent(query)}`, { auth: false })
      if (mine !== lastRequest.current) return
      setPages(data.pages)
      setError(null)
    } catch (err) {
      if (mine !== lastRequest.current) return
      setError(err)
    }
  }, [])

  // Load once when the page opens. (Searching loads again from the form below.)
  useEffect(() => {
    document.title = 'Public status pages – PulseCheck'
    const first = setTimeout(() => load(''), 0) // "right away", but after the page has been drawn once
    return () => {
      clearTimeout(first)
      clearTimeout(copyTimer.current)
    }
  }, [load])

  function search(query) {
    setPages(null) // shows the loading message again
    setError(null)
    setSearched(query)
    load(query)
  }

  function handleSubmit(event) {
    event.preventDefault()
    search(typed.trim())
  }

  function clearSearch() {
    setTyped('')
    search('')
  }

  async function copy(slug) {
    const ok = await copyToClipboard(buildPublicLink(slug, window.location.origin))
    setCopied({ slug, ok })
    clearTimeout(copyTimer.current)
    copyTimer.current = setTimeout(() => setCopied(null), 2000)
  }

  return (
    <div className="pd">
      <header className="pd-top">
        <Logo />
        <nav className="pd-nav" aria-label="Account">
          {isLoggedIn ? (
            <Link className="btn btn-dark" to="/monitors">
              Open Monitors
            </Link>
          ) : (
            <>
              <Link className="btn btn-line" to="/login">
                Log in
              </Link>
              <Link className="btn btn-dark" to="/signup">
                Sign up
              </Link>
            </>
          )}
        </nav>
      </header>

      <main className="pd-main">
        <h1>Public status pages</h1>
        <p className="muted pd-intro">
          Websites whose owners chose to share their status. Anyone can see this list, with or without an account.
        </p>

        <form className="pd-search" onSubmit={handleSubmit} role="search">
          <div className="field">
            <label htmlFor="pd-q">Search by name or address</label>
            <input
              id="pd-q"
              type="search"
              className="input"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              maxLength={80}
              placeholder="For example: portfolio"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
            />
          </div>
          <button type="submit" className="btn btn-dark">
            Search
          </button>
        </form>

        {/* loading */}
        {!pages && !error && (
          <div className="wake" role="status">
            <i aria-hidden="true" />
            <span>Loading... The first load can take up to 30 seconds while the server wakes up.</span>
          </div>
        )}

        {/* the load failed */}
        {!pages && error && (
          <section className="card pd-error" role="alert">
            <h2>{error.status === 0 ? "We can't reach the server" : 'Something went wrong'}</h2>
            {error.status === 0 ? (
              <p>
                This usually fixes itself. Our free server goes to sleep when nobody uses it, and waking it can take up to 30
                seconds.
              </p>
            ) : (
              <p>{error.message}</p>
            )}
            <div>
              <button type="button" className="btn btn-dark" onClick={() => search(searched)}>
                Try again
              </button>
            </div>
          </section>
        )}

        {/* nothing shared yet, or nothing matches the search */}
        {pages && pages.length === 0 && (
          <section className="card pd-empty">
            {searched ? (
              <>
                <h2>No status page matches &ldquo;{searched}&rdquo;</h2>
                <p className="muted">Try a shorter word, or look at the whole list.</p>
                <button type="button" className="btn btn-line" onClick={clearSearch}>
                  Show all
                </button>
              </>
            ) : (
              <>
                <h2>Nobody has shared a status page yet.</h2>
                <p className="muted">
                  When an owner switches sharing on for a website, its name and address show up here for everyone.
                </p>
              </>
            )}
          </section>
        )}

        {pages && pages.length > 0 && (
          <>
            <p className="pd-count muted" role="status">
              {searched
                ? `${pages.length} ${pages.length === 1 ? 'result' : 'results'} for "${searched}"`
                : `${pages.length} ${pages.length === 1 ? 'status page' : 'status pages'}`}
            </p>
            <ul className="pd-grid">
              {pages.map((page) => {
                const justCopied = copied && copied.slug === page.slug
                return (
                  <li key={page.slug} className="card pd-card">
                    <div className="pd-card-text">
                      <strong>{page.name}</strong>
                      {page.url && <span className="pd-url mono">{page.url}</span>}
                    </div>
                    <div className="pd-actions">
                      <button
                        type="button"
                        className={`btn ${justCopied && copied.ok ? 'btn-done' : 'btn-line'}`}
                        onClick={() => copy(page.slug)}
                        aria-label={`Copy link to the status page of ${page.name}`}
                      >
                        {justCopied ? (copied.ok ? 'Copied' : 'Copy failed') : 'Copy link'}
                      </button>
                      <Link className="btn btn-line" to={`/status/${page.slug}`} aria-label={`Open the status page of ${page.name}`}>
                        Open
                      </Link>
                    </div>
                    {/* Read out politely by screen readers when the link was copied. */}
                    <span className="pd-sr" role="status">
                      {justCopied ? (copied.ok ? 'Link copied' : 'Could not copy the link') : ''}
                    </span>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </main>

      <footer className="pd-foot">
        <span>
          Powered by <Link to="/">PulseCheck</Link>
        </span>
        <Link to="/privacy">Privacy</Link>
      </footer>
    </div>
  )
}
