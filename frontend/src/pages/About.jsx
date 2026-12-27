import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import Logo from '../components/Logo'
import { CONTACT_EMAIL, GITHUB_URL } from '../siteConfig'
import './Privacy.css' // About, Terms and Privacy share the same one-column "document" look

// A short, honest page about what PulseCheck is. Everything here must stay true to the code.
export default function About() {
  useEffect(() => {
    document.title = 'About – PulseCheck'
  }, [])

  // A real mailto link only works with a real address, so the placeholder stays plain text.
  const contact = CONTACT_EMAIL.includes('@') ? <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> : CONTACT_EMAIL

  return (
    <div className="pv">
      <header className="pv-top">
        <Logo />
      </header>

      <main className="pv-col">
        <h1>About PulseCheck</h1>
        <p>
          PulseCheck is a simple website monitor. You add the address of a website, and we check it every 5 minutes. If it
          stops working we email you, and we email you again when it is back.
        </p>

        <h2>Why it exists</h2>
        <p>
          Websites go down quietly, and the owner is often the last to find out. PulseCheck was built to answer one question
          without any setup: is my site working right now?
        </p>

        <h2>Who built it</h2>
        <p>
          PulseCheck was designed and built by Sakshi Sinha, a final-year computer science student in India, as a full-stack
          project: the pages you see, the server behind them, the database and the deployment. It is a student project, run on
          free hosting, and not a company.
        </p>

        <h2>How it works</h2>
        <ul>
          <li>You add a website with a name and its address.</li>
          <li>A background job opens each website every 5 minutes and records whether it answered and how fast.</li>
          <li>You see the result as a status, an uptime percentage, the last 20 checks and a response-time chart.</li>
          <li>When a site changes from up to down, or back, we send one email. We never email you for every check.</li>
          <li>If you want, you can switch on a public status page for a site, so anyone can see whether it is up.</li>
        </ul>

        <h2>Good to know</h2>
        <ul>
          <li>
            The server runs on a free plan that goes to sleep when nobody uses it. While it sleeps, checks pause, and the first
            page you open afterwards can take up to 30 seconds. PulseCheck is great for learning and small projects, but do not
            depend on it as your only alarm for something critical.
          </li>
          <li>We check only that the address answers. We cannot tell whether every page of your site works.</li>
        </ul>

        <h2>The code</h2>
        <p>
          The source code is public on <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">GitHub</a>.
        </p>

        <h2>Contact</h2>
        <p>Questions or feedback: {contact}.</p>

        <p className="pv-note muted">
          Read our <Link to="/terms">Terms of use</Link> and <Link to="/privacy">Privacy policy</Link>.
        </p>
      </main>
    </div>
  )
}
