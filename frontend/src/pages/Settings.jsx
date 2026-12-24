import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { apiFetch } from '../api/client'
import { useAuth } from '../auth/useAuth'
import PasswordField from '../components/PasswordField'
import { getTheme, setTheme } from '../theme/theme'
import './Settings.css'

// The Settings page: your details, light/dark theme, password, and deleting the account.
// Each card saves on its own and shows its own message, so a mistake in one never wipes the others.
export default function Settings() {
  const { user, updateUser, logout } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    document.title = 'Settings – PulseCheck'
  }, [])

  // ---- Profile card ----
  const [name, setName] = useState(user?.name || '')
  const [email, setEmail] = useState(user?.email || '')
  const [profilePassword, setProfilePassword] = useState('')
  const [profileMsg, setProfileMsg] = useState(null) // { ok: true|false, text }
  const [profileBusy, setProfileBusy] = useState(false)
  const emailChanged = email.trim().toLowerCase() !== (user?.email || '').toLowerCase()

  async function saveProfile(event) {
    event.preventDefault()
    setProfileMsg(null)
    if (!name.trim()) return setProfileMsg({ ok: false, text: 'Name cannot be empty.' })
    if (emailChanged && !profilePassword) {
      return setProfileMsg({ ok: false, text: 'Enter your current password to change your email.' })
    }
    setProfileBusy(true)
    try {
      const body = { name: name.trim(), email: email.trim() }
      if (emailChanged) body.currentPassword = profilePassword
      const result = await apiFetch('/api/account', { method: 'PATCH', body })
      updateUser(result.user)
      setName(result.user.name)
      setEmail(result.user.email)
      setProfilePassword('')
      setProfileMsg({ ok: true, text: 'Saved.' })
    } catch (err) {
      setProfileMsg({ ok: false, text: err.message })
    } finally {
      setProfileBusy(false)
    }
  }

  // ---- Theme card ----
  const [theme, setThemeState] = useState(getTheme)
  function chooseTheme(next) {
    setTheme(next)
    setThemeState(next)
  }

  // ---- Password card ----
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [passwordMsg, setPasswordMsg] = useState(null)
  const [passwordBusy, setPasswordBusy] = useState(false)

  async function savePassword(event) {
    event.preventDefault()
    setPasswordMsg(null)
    if (!currentPassword) return setPasswordMsg({ ok: false, text: 'Enter your current password.' })
    if (newPassword.length < 8) return setPasswordMsg({ ok: false, text: 'The new password must be at least 8 characters.' })
    setPasswordBusy(true)
    try {
      await apiFetch('/api/account/password', { method: 'PUT', body: { currentPassword, newPassword } })
      setCurrentPassword('')
      setNewPassword('')
      setPasswordMsg({ ok: true, text: 'Password changed.' })
    } catch (err) {
      setPasswordMsg({ ok: false, text: err.message })
    } finally {
      setPasswordBusy(false)
    }
  }

  // ---- Delete account (the box that opens on top of the page) ----
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [siteCount, setSiteCount] = useState(null) // how many websites will go too (shown in the box)
  const [typed, setTyped] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState(false)
  const openerRef = useRef(null)

  async function openDelete() {
    setTyped('')
    setDeleteError('')
    setSiteCount(null)
    setDeleteOpen(true)
    try {
      const summary = await apiFetch('/api/sites/summary')
      setSiteCount(summary.totals.sites)
    } catch {
      // The box still works without the number; it then says "all your websites".
    }
  }

  function closeDelete() {
    if (deleting) return
    setDeleteOpen(false)
    openerRef.current?.focus() // put the keyboard focus back on the button that opened the box
  }

  async function confirmDelete(event) {
    event.preventDefault()
    if (typed !== 'DELETE') return
    setDeleteError('')
    setDeleting(true)
    try {
      await apiFetch('/api/account', { method: 'DELETE', body: { confirm: 'DELETE' } })
      logout() // the account no longer exists, so forget the saved login
      navigate('/', { replace: true })
    } catch (err) {
      setDeleteError(err.message)
      setDeleting(false)
    }
  }

  // Escape closes the box.
  useEffect(() => {
    if (!deleteOpen) return undefined
    function onKey(event) {
      if (event.key === 'Escape' && !deleting) {
        setDeleteOpen(false)
        openerRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [deleteOpen, deleting])

  const websitesText =
    siteCount === null ? 'all your websites' : `${siteCount} ${siteCount === 1 ? 'website' : 'websites'}`

  return (
    <div className="set">
      <h1 className="set-title">Settings</h1>

      <form className="card set-card" onSubmit={saveProfile} noValidate>
        <div>
          <h2>Profile</h2>
          <p className="muted">Your name and the email you log in with. Down and back-up alerts are sent to this email too.</p>
        </div>
        <div className="set-two">
          <div className="field">
            <label htmlFor="set-name">Name</label>
            <input id="set-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" />
          </div>
          <div className="field">
            <label htmlFor="set-email">Login and alert email</label>
            <input
              id="set-email"
              className="input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
            />
          </div>
        </div>
        {/* Only shown when the email was edited: changing it needs the current password. */}
        {emailChanged && (
          <div className="set-one">
            <PasswordField
              id="set-profile-password"
              label="Current password (needed to change your email)"
              value={profilePassword}
              onChange={(e) => setProfilePassword(e.target.value)}
              autoComplete="current-password"
            />
          </div>
        )}
        <div className="set-actions">
          <button type="submit" className="btn btn-dark" disabled={profileBusy}>
            {profileBusy ? 'Saving...' : 'Save changes'}
          </button>
          <Message msg={profileMsg} />
        </div>
      </form>

      <section className="card set-card" aria-labelledby="set-theme-h">
        <div>
          <h2 id="set-theme-h">Theme</h2>
          <p className="muted">Pick how PulseCheck looks. Your choice is remembered on this device.</p>
        </div>
        <div className="set-themes" role="radiogroup" aria-label="Theme">
          {[
            { id: 'light', label: 'Light' },
            { id: 'dark', label: 'Dark' },
          ].map((option) => (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={theme === option.id}
              className={`set-theme${theme === option.id ? ' on' : ''}`}
              onClick={() => chooseTheme(option.id)}
            >
              <span className={`set-swatch set-swatch-${option.id}`} aria-hidden="true" />
              <b>{option.label}</b>
              {theme === option.id && <span className="muted"> · selected</span>}
            </button>
          ))}
        </div>
      </section>

      <form className="card set-card" onSubmit={savePassword} noValidate>
        <div>
          <h2>Password</h2>
          <p className="muted">Use at least 8 characters.</p>
        </div>
        <div className="set-two">
          <PasswordField
            id="set-current"
            label="Current password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            autoComplete="current-password"
          />
          <PasswordField
            id="set-new"
            label="New password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            autoComplete="new-password"
            placeholder="At least 8 characters"
          />
        </div>
        <div className="set-actions">
          <button type="submit" className="btn btn-line" disabled={passwordBusy}>
            {passwordBusy ? 'Changing...' : 'Change password'}
          </button>
          <Message msg={passwordMsg} />
        </div>
      </form>

      <section className="card set-card set-danger" aria-labelledby="set-del-h">
        <div>
          <h2 id="set-del-h">Delete my account</h2>
          <p className="muted">
            This permanently deletes your account, your websites and all their check history. It cannot be undone.
          </p>
        </div>
        <div>
          <button ref={openerRef} type="button" className="btn btn-line btn-danger" onClick={openDelete}>
            Delete my account…
          </button>
        </div>
      </section>

      {deleteOpen && (
        <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && closeDelete()}>
          <form className="card modal" role="dialog" aria-modal="true" aria-labelledby="del-title" onSubmit={confirmDelete}>
            <h2 id="del-title">Delete your account?</h2>
            <p>
              This will permanently delete your account, <b>{websitesText}</b> and all their check history. We cannot
              recover them.
            </p>
            <div className="field">
              <label htmlFor="del-confirm">
                Type <b>DELETE</b> to confirm
              </label>
              <input
                id="del-confirm"
                className="input"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder="DELETE"
                autoFocus
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
              />
            </div>
            {deleteError && (
              <p className="err" role="alert">
                {deleteError}
              </p>
            )}
            <div className="modal-actions">
              <button type="button" className="btn btn-line" onClick={closeDelete} disabled={deleting}>
                Cancel
              </button>
              <button type="submit" className="btn btn-delete" disabled={typed !== 'DELETE' || deleting}>
                {deleting ? 'Deleting...' : 'Delete everything'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

// "Saved." in green or an error in red, announced to screen readers when it appears.
function Message({ msg }) {
  if (!msg) return null
  return (
    <span className={msg.ok ? 'set-ok' : 'err'} role={msg.ok ? 'status' : 'alert'}>
      {msg.text}
    </span>
  )
}
