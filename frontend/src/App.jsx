import { Route, Routes } from 'react-router-dom'
import ProtectedRoute from './auth/ProtectedRoute'
import AppShell from './components/AppShell'
import WakingBanner from './components/WakingBanner'
import About from './pages/About'
import AuthPage from './pages/AuthPage'
import Landing from './pages/Landing'
import Monitors from './pages/Monitors'
import NotFound from './pages/NotFound'
import Privacy from './pages/Privacy'
import PublicStatusList from './pages/PublicStatusList'
import Settings from './pages/Settings'
import SiteDetail from './pages/SiteDetail'
import Terms from './pages/Terms'
import StatusPages from './pages/StatusPages'
import StatusPublic from './pages/StatusPublic'

// The map of the website: which address shows which page.
// Pages inside <ProtectedRoute> need a login.
export default function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<AuthPage kind="login" />} />
        <Route path="/signup" element={<AuthPage kind="signup" />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/about" element={<About />} />
        {/* The public list of shared sites (exactly /status). It does not clash with /status/<code> below. */}
        <Route path="/status" element={<PublicStatusList />} />
        {/* The public status page: no login, no sidebar. Anyone with the link can open it. */}
        <Route path="/status/:slug" element={<StatusPublic />} />
        <Route element={<ProtectedRoute />}>
          {/* Every logged-in page is drawn inside the AppShell (sidebar / top bar). */}
          <Route element={<AppShell />}>
            <Route path="/monitors" element={<Monitors />} />
            <Route path="/monitors/:id" element={<SiteDetail />} />
            <Route path="/status-pages" element={<StatusPages />} />
            <Route path="/settings" element={<Settings />} />
          </Route>
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
      <WakingBanner />
    </>
  )
}
