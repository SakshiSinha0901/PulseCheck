import { Route, Routes } from 'react-router-dom'
import ProtectedRoute from './auth/ProtectedRoute'
import AppShell from './components/AppShell'
import WakingBanner from './components/WakingBanner'
import AuthPage from './pages/AuthPage'
import Landing from './pages/Landing'
import Monitors from './pages/Monitors'
import NotFound from './pages/NotFound'
import Privacy from './pages/Privacy'
import Settings from './pages/Settings'
import SiteDetail from './pages/SiteDetail'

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
        <Route element={<ProtectedRoute />}>
          {/* Every logged-in page is drawn inside the AppShell (sidebar / top bar). */}
          <Route element={<AppShell />}>
            <Route path="/monitors" element={<Monitors />} />
            <Route path="/monitors/:id" element={<SiteDetail />} />
            <Route path="/settings" element={<Settings />} />
          </Route>
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
      <WakingBanner />
    </>
  )
}
