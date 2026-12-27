import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import Logo from '../components/Logo'
import { CONTACT_EMAIL } from '../siteConfig'
import './Privacy.css' // About, Terms and Privacy share the same one-column "document" look

// Plain-language terms for a free student project. If the app changes (new features, new limits),
// this text must be updated too, otherwise it stops being true.
export default function Terms() {
  useEffect(() => {
    document.title = 'Terms of use – PulseCheck'
  }, [])

  const contact = CONTACT_EMAIL.includes('@') ? <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> : CONTACT_EMAIL

  return (
    <div className="pv">
      <header className="pv-top">
        <Logo />
      </header>

      <main className="pv-col">
        <h1>Terms of use</h1>
        <p className="muted">Last updated: 28 December 2026</p>
        <p>
          These are the rules for using PulseCheck. By creating an account or using the service you agree to them. They are
          written in plain words on purpose.
        </p>

        <h2>What PulseCheck is</h2>
        <p>
          PulseCheck is a free website monitor made as a student project. It checks the websites you add and emails you when
          they go down or come back. It is provided for learning and for small personal projects.
        </p>

        <h2>Your account</h2>
        <ul>
          <li>Give a real email address, because that is where your alerts go.</li>
          <li>Keep your password to yourself. You are responsible for what happens under your account.</li>
          <li>You can delete your account at any time in Settings. That deletes your websites and their check history.</li>
        </ul>

        <h2>What you may monitor</h2>
        <ul>
          <li>Only add websites that you own, or that you have permission to monitor.</li>
          <li>
            Do not use PulseCheck to overload, attack or probe a website. We check each site once every 5 minutes, and you
            may not try to change that, for example by adding the same site many times.
          </li>
          <li>Do not add addresses that contain passwords or secret tokens. Use a normal public address instead.</li>
          <li>Do not use the service for anything illegal.</li>
        </ul>

        <h2>Public status pages</h2>
        <p>
          If you switch sharing on for a website, its name and address appear in a public list and anyone can open its status
          page. You decide what to share, and you must only share things you are allowed to make public. Switching sharing off
          removes it again.
        </p>

        <h2>No guarantees</h2>
        <ul>
          <li>
            The service is provided “as is”, with no promise that it is always available or that every check or email will
            happen. It runs on free hosting that can sleep, which pauses checks.
          </li>
          <li>An alert email can be delayed, filtered as spam or not delivered. Do not rely on PulseCheck alone for anything critical.</li>
          <li>We are not responsible for losses caused by a website being down, or by an alert that did not arrive.</li>
        </ul>

        <h2>Stopping or changing the service</h2>
        <p>
          We may change, pause or stop the service, or remove an account that breaks these rules, at any time. If these terms
          change, we will update the date at the top of this page.
        </p>

        <h2>Contact</h2>
        <p>Questions about these terms: {contact}.</p>

        <p className="pv-note muted">
          Also read our <Link to="/privacy">Privacy policy</Link> and <Link to="/about">About page</Link>. This page is a
          plain-language summary for a student project and is not legal advice.
        </p>
      </main>
    </div>
  )
}
