import { useEffect } from 'react'
import Logo from '../components/Logo'
import './Privacy.css'

// TODO before launch: put the real contact email here, after you decide which address to publish.
// While it is still the placeholder below, the page shows it as plain text instead of a link.
const CONTACT_EMAIL = '[contact email]'

// This page says what the app REALLY does. If the code changes (a new tool, a new kind of data),
// this text must be updated too, otherwise the policy stops being true.
export default function Privacy() {
  // Each page sets its own title in the browser tab.
  useEffect(() => {
    document.title = 'Privacy policy – PulseCheck'
  }, [])

  // A real mailto link only works with a real address, so the placeholder stays plain text.
  const contact = CONTACT_EMAIL.includes('@') ? <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> : CONTACT_EMAIL

  return (
    <div className="pv">
      <header className="pv-top">
        <Logo />
      </header>

      <main className="pv-col">
        <h1>Privacy policy</h1>
        <p className="muted">Last updated: 28 December 2026</p>
        <p>
          PulseCheck watches websites for you. To do that we have to store a small amount of information. This page explains
          what we store, why, who helps us run the service, and how you can ask us to remove your data.
        </p>

        <h2>What we collect</h2>
        <ul>
          <li>Your name and your email address, which you type in when you create an account.</li>
          <li>
            Your password, but never as plain text. We store only a scrambled version (a “bcrypt hash”) that cannot be turned
            back into your real password. Not even we can read it.
          </li>
          <li>The websites you add: the web address and the name you give each one.</li>
          <li>
            The result of every check we run on your websites: whether the site was up or down, how many milliseconds it took
            to answer, and the date and time of the check.
          </li>
        </ul>

        <h2>What we do with it</h2>
        <ul>
          <li>Every 5 minutes we open each website you added and record the result of that check.</li>
          <li>
            We send an email to your account address when a website goes down, and another when it is back up. We do not email
            you for every single check.
          </li>
          <li>We use your name in those emails to greet you, and your email address to log you in and to send them.</li>
          <li>We do not show ads, we do not sell your data, and we do not share it with anyone for marketing.</li>
        </ul>

        <h2>Public status pages (only if you switch them on)</h2>
        <ul>
          <li>Your websites are private by default. Nobody else can see them.</li>
          <li>
            If you switch on sharing for a website in “Status pages”, anyone who has its link can see, without logging in,
            that website’s name, its address (without any password, “?” part or “#” part), whether it is up or down, its uptime
            and average response time, and the time and result of its last 20 checks.
          </li>
          <li>
            A logged-in person who has a shared link can save that page in their own account. We then store only the link
            between their account and the page (not a copy of it). If the owner stops sharing, it disappears for them too, and
            deleting your account removes any pages you saved.
          </li>
          <li>The link contains a long random code, so it cannot be guessed. It never shows your name or your email address.</li>
          <li>
            If you switch sharing off, the link stops working straight away. Deleting the website or your account also removes
            it. Anyone who already copied the information while it was shared keeps their copy, which we cannot take back.
          </li>
        </ul>

        <h2>Who helps us run the service</h2>
        <p>PulseCheck is a small project, so it runs on services from other companies. Your data passes through them:</p>
        <ul>
          <li>Vercel hosts the website you see in your browser.</li>
          <li>Render runs our server, the part that does the checking and sends alerts.</li>
          <li>Neon hosts the database where your account, websites and check results are stored.</li>
          <li>Brevo sends our alert emails, so it receives your email address and the text of each alert.</li>
          <li>
            Google Fonts supplies the typefaces used on our pages, so your browser contacts Google to download them, the same
            as on most websites.
          </li>
        </ul>
        <p>Traffic between your browser and our servers uses HTTPS.</p>

        <h2>What stays in your browser</h2>
        <ul>
          <li>
            When you log in, a login token (a pass that proves who you are, valid for 7 days) and your name and email are kept
            in your browser’s local storage. This is so you do not have to log in on every visit. Logging out removes them.
          </li>
          <li>Your light or dark theme choice is also kept in local storage.</li>
          <li>
            We do not use analytics or tracking tools, and we do not set tracking cookies. The only things we save in your
            browser are the ones listed here.
          </li>
        </ul>

        <h2>How long we keep your data</h2>
        <ul>
          <li>We keep your account, websites and check results until you or we delete them. There is no automatic expiry yet.</li>
          <li>If you delete a website in PulseCheck, its whole check history is deleted with it.</li>
          <li>
            You can delete your whole account yourself in Settings (“Delete my account”). That removes your account, your
            websites and all their check history from our database straight away.
          </li>
        </ul>

        <h2>Your choices</h2>
        <p>You can ask us at any time to show you the data we hold about you. You can correct your name, email and password in Settings, and delete your account there too. For anything else, email {contact}.</p>

        <h2>Contact</h2>
        <p>Questions about this page or about your data: {contact}.</p>

        <p className="pv-note muted">
          PulseCheck is a student project, built and run by one person. This page is written in plain language to be honest
          about what the app does. It is not a legal contract.
        </p>
      </main>
    </div>
  )
}
