# PulseCheck

PulseCheck is a website uptime monitor. You add the websites you care about, it checks them automatically every 5 minutes, keeps a history, and emails you when one goes down and again when it comes back.

**Live:** https://pulse-check-virid.vercel.app/
**API server:** https://pulsecheck-joxa.onrender.com

> The API runs on Render's free plan, which pauses a service after about 15 minutes without visits. The first request after a pause can take up to 30 seconds, and while the server is paused the 5-minute checker is paused too. See "Known limits" below.

## What it does

- Sign up and log in (passwords are stored as bcrypt hashes, login uses JWT tokens that last 7 days).
- Add a website with a name and address, see all your websites as boxes with their current status, a strip of the last 20 checks, uptime and average response time, and delete one (its check history goes with it).
- Settings: change your name, email or password, switch between light and dark, and delete your whole account (type DELETE to confirm).
- Open a website's detail page: uptime, average response time, a response-time chart of the last 20 checks and a table of recent checks.
- A background job checks every website every 5 minutes.
- An email is sent when a website goes down and another when it recovers, not one per check. Emails are sent through the Brevo API.
- Works on phone and desktop. Public Landing and Privacy pages and a proper 404 page.

## Tech stack

- **Frontend:** React, Vite, React Router, plain CSS variables (light and dark theme)
- **Backend:** Node.js, Express, Prisma, PostgreSQL
- **Auth:** JWT login tokens, bcrypt password hashing
- **Checker:** node-cron schedule, axios requests
- **Alerts:** Brevo transactional email API, called over HTTPS with axios (Render's free plan blocks the old SMTP ports, so Gmail/Nodemailer could not be used online)
- **Deploy:** Render (backend), Vercel (frontend), Neon (database)

## Project structure

```
PulseCheck/
├── backend/    Express server, database schema, checker, email alerts
└── frontend/   React website
```

## Running it on your computer

Open two terminals.

```powershell
# Terminal 1: the server
cd backend
npm install
npm run dev

# Terminal 2: the website
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

The website runs at http://localhost:5173 and talks to the server at http://localhost:5000.
Private values live in `.env` files, which are never committed. Each folder has a `.env.example` showing which values are needed
(database address, a JWT secret, the Brevo API key and sender address, and `FRONTEND_URL` on the live server).

## How it was built

Each step was built, tested in the browser, committed and pushed before the next one started.
The plan was reordered after a design review (see "Design v2" below).

| Step | What | Status |
|------|------|--------|
| 1 | Website project (Vite, React, React Router) | Done |
| 2 | Design tokens, fonts and light/dark theme switch | Done |
| 3 | API helper, login state, protected routes, "waking server" message | Done |
| 4 | Sign up and Log in pages | Done |
| 5 | First online deploy on Vercel (CORS tightened to the live site, page-refresh rewrite) | Done |
| 6 | App shell: dark sidebar on desktop, slim top bar on phone | Done |
| 7 | Monitors page with empty and "Can't reach the server" states, plus a backend summary route | Done |
| 8 | Site detail page (stats, response-time chart, recent checks) | Done |
| 9 | Landing page with the scroll-built example card | Done |
| 10 | Privacy page and a proper 404 page | Done |
| 11 | Alert emails through Brevo | Done |

### Pages

| Page | Status |
|---|---|
| Landing | Built |
| Sign up | Built |
| Log in | Built |
| Monitors | Built |
| Site detail | Built |
| Privacy | Built |
| 404 | Built |
| Status pages list (switch sharing on or off, copy and open the public link) | Built |
| Public status page (`/status/<random code>`, no login; logged-in visitors get a "Save to my account" button) | Built |
| Saved status pages (second section of the Status pages list) | Built |
| Settings (name and email, theme, password, delete account) | Built |
| Terms, About | Not built |

## Design v2 (after the design review)

The first design was reviewed against the website design principles (score 7.5 out of 10). These gaps were fixed in a new design, drawn for both web and phone:

- **Who it is for and proof:** an audience line and a proof line on the Landing page.
- **Trust:** a real footer with About, Privacy, Terms and a contact email.
- **Privacy:** a privacy line on Sign up, and "Delete my account" in Settings with a type-DELETE confirmation.
- **Readability:** body text 16px, labels at least 13px, every tap area at least 44px.
- **Layers:** one card crosses from the top of the Landing page into the next section.
- **Search:** a title for each page, and a plain-text FAQ.
- **Measuring:** one goal number, signups per week (a privacy-friendly visitor counter comes in step 12).
- **Quiet screens:** empty state, "Can't reach the server" and 404.
- **Skipped on purpose:** the free "check my site" sample on the Landing page.
- **Motion:** the Landing page's one motion job is "show the product": the example Monitors card builds itself as you scroll. The headline and buttons never move. It is off on phones and for people who ask their device for less motion.

### Design items that are still only a design

The Design v2 drawings also include Terms and About pages, a visitor counter and a separate "alert email" that differs from the login email. None of these are built yet (alerts go to the login email).

The status-page drawings show two things that are deliberately not built: a status page that is created automatically for every site (here a page is private until its owner switches sharing on), and the line "The owner has been notified" on the down banner (the page does not know whether an alert email was really delivered). Incident history, subscribers, custom domains and a 90-day uptime chart are not in the drawings and are not built either.

## Backend status

Done: signup and login, add / list / delete sites, a summary route for the Monitors page (with the last 20 checks, average response and outage start), per-site stats, the automatic checker every 5 minutes, down and recovery alert emails, and account routes (`PATCH /api/account`, `PUT /api/account/password`, `DELETE /api/account` which also removes the user's sites and check history in one all-or-nothing step).
Status pages: `GET /api/status-pages` and `PUT /api/status-pages/:siteId` (login needed, ownership checked, answers 404 for other people's sites) switch sharing on and off, and `GET /api/status/:slug` is the one public route (no login, read-only, no owner details, plain 404 when the code is unknown or sharing is off). Two new columns on `MonitoredSite` (`statusPublic`, default false, and a unique random `statusSlug`) hold this.

**Saved status pages ("save by link"):** there is deliberately no public list of everybody's shared sites. Instead a logged-in person pastes a link (or just the code) into the second section of the Status pages list, or presses "Save to my account" on a public page, and it is kept in their own account. Routes (all need login, ownership checked, 400 or 404 for mistakes, never 401): `POST /api/saved-status-pages` (saving twice is fine, your own site is refused), `GET /api/saved-status-pages` (newest first; if the owner switched sharing off an item comes back as only `{ id, available: false }`), `DELETE /api/saved-status-pages/:id`. A new table `SavedStatusPage` (user + site, unique together, deleted together with either) holds it. Deleting a site or an account removes those rows first.

**Running the migrations:** after pulling, run `cd backend && npx prisma migrate deploy` (it applies `20261227120000_add_status_page_sharing` and `20261228120000_add_saved_status_pages`) and then `npx prisma generate`, and restart the backend. Render runs `prisma migrate deploy` by itself on every deploy. Existing sites stay private.

## Known limits

- **The free server sleeps.** Render's free plan pauses the API after about 15 minutes with no visits, and the 5-minute checker pauses with it. A real launch would use an always-on plan or an external pinger.
- **Alert emails come from a single verified Gmail sender address** on Brevo's free plan (300 emails a day). Production services authenticate their own domain (SPF and DKIM) so mail providers trust the sender and messages are less likely to land in spam.
- **The contact email on the Landing footer and Privacy page** is still the placeholder `[contact email]` (`CONTACT_EMAIL` in `Landing.jsx` and `Privacy.jsx`).
- The Add website form refuses `localhost` addresses, but the server does not yet check addresses itself, so someone calling the API directly could still add an address that points to a private network. Server-side address checks are a planned hardening step.
