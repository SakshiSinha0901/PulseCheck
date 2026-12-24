import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import Logo from '../components/Logo'
import './NotFound.css'

// Shown for any web address that does not match a page (see the "*" route in App.jsx).
export default function NotFound() {
  const { isLoggedIn } = useAuth()

  // Each page sets its own title in the browser tab.
  useEffect(() => {
    document.title = 'Page not found – PulseCheck'
  }, [])

  return (
    <div className="nf">
      <header className="nf-top">
        <Logo />
      </header>

      <main className="nf-main">
        <p className="nf-code">Error 404</p>
        <h1>That page doesn&rsquo;t exist.</h1>
        <p className="muted nf-text">The link may be old or mistyped. Nothing is wrong with your websites.</p>
        <div className="nf-buttons">
          {/* Logged-in people go back to their Monitors; visitors go to the home page. */}
          {isLoggedIn ? (
            <>
              <Link className="btn btn-dark" to="/monitors">Go to Monitors</Link>
              <Link className="btn btn-line" to="/">Back to home</Link>
            </>
          ) : (
            <Link className="btn btn-dark" to="/">Back to home</Link>
          )}
        </div>
      </main>
    </div>
  )
}
