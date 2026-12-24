import { Route, Routes } from 'react-router-dom'
import ProtectedRoute from './auth/ProtectedRoute'
import AppShell from './components/AppShell'
import WakingBanner from './components/WakingBanner'
import AuthPage from './pages/AuthPage'
import Landing from './pages/Landing'
import TempMonitors from './pages/TempMonitors'

// The map of the website: which address shows which page.
// Pages inside <ProtectedRoute> need a login. Temporary pages are replaced in later steps.
export default function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<AuthPage kind="login" />} />
        <Route path="/signup" element={<AuthPage kind="signup" />} />
        <Route element={<ProtectedRoute />}>
          {/* Every logged-in page is drawn inside the AppShell (sidebar / top bar). */}
          <Route element={<AppShell />}>
            <Route path="/monitors" element={<TempMonitors />} />
          </Route>
        </Route>
        <Route path="*" element={<p style={{ padding: 48 }}>Page not found.</p>} />
      </Routes>
      <WakingBanner />
    </>
  )
}
