import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import Logo from './Logo'
import './AppShell.css'

// The frame around every page you see AFTER logging in:
//  - on a computer: a dark sidebar on the left (logo, page links, who is logged in, Log out)
//  - on a phone: a slim dark bar on top (logo + Log out) and a dark tab bar along the bottom
//    with the same page links, easy to reach with a thumb.
// To add a page to the menu later, add one line to NAV_LINKS.
const NAV_LINKS = [
  { to: '/monitors', label: 'Monitors', icon: 'M3 12h4l2-6 4 12 2-6h6' },
  { to: '/status-pages', label: 'Status pages', icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z' },
  { to: '/settings', label: 'Settings', icon: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM8 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4z' },
]

// One menu icon (the same drawing is used in the sidebar and the phone tab bar).
function NavIcon({ path }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  )
}

export default function AppShell() {
  const { user, logout } = useAuth()

  return (
    <div className="shell">
      <a className="shell-skip" href="#main">Skip to content</a>

      <aside className="shell-side">
        <Logo to="/monitors" onDark />

        <nav className="shell-nav" aria-label="Main">
          {NAV_LINKS.map((link) => (
            <NavLink key={link.to} to={link.to}>
              <NavIcon path={link.icon} />
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="shell-user">
          {/* The Privacy page is a public page (it also works when logged out), so it sits here as a
              plain link instead of a menu item. It is hidden on phones; the footer has it there. */}
          <Link to="/privacy" className="shell-legal">
            Privacy policy
          </Link>
          <Link to="/terms" className="shell-legal">
            Terms of use
          </Link>
          <div className="shell-who">
            <strong>{user?.name}</strong>
            <span>{user?.email}</span>
          </div>
          <button type="button" className="shell-out" onClick={logout}>
            Log out
          </button>
        </div>
      </aside>

      <main id="main" className="shell-main">
        <Outlet />
        <footer className="shell-foot">
          <Link to="/privacy">Privacy policy</Link>
          <Link to="/terms">Terms of use</Link>
          <Link to="/about">About</Link>
        </footer>
      </main>

      {/* Phone only (hidden on computers by the CSS): the bottom tab bar. */}
      <nav className="shell-tabs" aria-label="Main (phone)">
        {NAV_LINKS.map((link) => (
          <NavLink key={link.to} to={link.to}>
            <NavIcon path={link.icon} />
            {link.label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
