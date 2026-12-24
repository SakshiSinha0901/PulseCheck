import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import Logo from './Logo'
import './AppShell.css'

// The frame around every page you see AFTER logging in:
//  - on a computer: a dark sidebar on the left (logo, page links, who is logged in, Log out)
//  - on a phone: a slim dark bar on top (logo + Log out). With only one section there is
//    nothing to switch between, so no bottom tab bar is needed yet.
// To add a page to the menu later (Status pages, Settings), add one line to NAV_LINKS.
const NAV_LINKS = [{ to: '/monitors', label: 'Monitors', icon: 'M3 12h4l2-6 4 12 2-6h6' }]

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
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={link.icon} />
              </svg>
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="shell-user">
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
      </main>
    </div>
  )
}
