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
        <p className="nf-code mono">404</p>
        <h1>Page not found</h1>
        <p className="muted">We could not find the page you were looking for. The address may be mistyped, or the page may have moved.</p>
        <div className="nf-buttons">
          <Link className="btn btn-dark" to="/">Go to the home page</Link>
          {/* Only people who are logged in have a Monitors page to go to. */}
          {isLoggedIn && <Link className="btn btn-line" to="/monitors">Open Monitors</Link>}
        </div>
      </main>
    </div>
  )
}
