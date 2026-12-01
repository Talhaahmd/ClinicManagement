# ClinicFlow

**Your clinic. One system. Complete control.**

ClinicFlow is a clinic management SaaS concept: a premium marketing site, an Instagram-only login and signup experience, and a complete **demo portal** for running a clinic day to day — patients, doctors, appointments, a calendar, Instagram leads, finances, staff, reports and settings.

> **This is a demo.** Instagram sign-in and the Instagram/Zernio integration are **placeholders**. Nothing connects to Instagram, Zernio or any server. The portal runs on **fictional sample data stored in your browser**. Don't enter real patient information.

![ClinicFlow landing page](docs/screenshots/landing-hero.jpg)

## What's inside

| Area | What it does |
| --- | --- |
| **Marketing site** (`/`) | Animated splash, immersive masked-image sections, product modules, Instagram-to-CRM and finance previews. |
| **Login / Signup** (`/login`, `/signup`) | Instagram is the only option. The service layer is a clearly marked placeholder, so real OAuth can be added later without touching the screens. |
| **Dashboard** | Today's schedule, revenue and appointment charts, doctor availability, recent patients and leads, "needs attention" list, quick actions. |
| **Patients** | Searchable, sortable, paginated CRM; profiles with appointments, medical records (entered by staff), payments and notes. |
| **Doctors** | Cards and profiles with per-day schedules, breaks, fees, assigned patients and revenue. |
| **Appointments & Calendar** | Six-step booking with real availability and double-booking prevention; month, week and day views; agenda list on phones. |
| **Instagram Leads, Lead Inbox, Integration** | Lead pipeline, simulated inbox, lead → patient conversion with duplicate checks, and the Zernio setup page (always **Not Connected**). |
| **Finance** | Overview, payments (transactions and open balances) and expenses with consistent revenue, expense and net-income maths. |
| **Staff, Reports, Settings, Onboarding** | Team and roles (not enforced), derived reports, clinic settings, resumable onboarding. |

### Screenshots

| | |
| --- | --- |
| ![Dashboard](docs/screenshots/dashboard.jpg) <br> **Dashboard** | ![Calendar](docs/screenshots/calendar-week.jpg) <br> **Week calendar** |
| ![Patients](docs/screenshots/patients.jpg) <br> **Patient CRM** | ![Finance](docs/screenshots/finance.jpg) <br> **Financial overview** |
| ![Appointment detail](docs/screenshots/appointment-detail.jpg) <br> **Appointment detail** | ![Lead inbox](docs/screenshots/lead-inbox.jpg) <br> **Lead inbox (mock data)** |
| ![Signup](docs/screenshots/signup.jpg) <br> **Instagram-only signup** | ![Onboarding](docs/screenshots/onboarding.jpg) <br> **Onboarding** |

<p>
  <img src="docs/screenshots/dashboard-mobile.jpg" alt="Dashboard on mobile" width="240">
  <img src="docs/screenshots/calendar-mobile.jpg" alt="Calendar agenda on mobile" width="240">
  <img src="docs/screenshots/login-mobile.jpg" alt="Login on mobile" width="240">
</p>

## Getting started

Requires Node.js 20+.

```bash
npm install
npm run dev
```

Open <http://localhost:5178> (or the address Vite prints).

- **Marketing site:** `/`
- **Portal:** go to `/login` and select **Continue with Instagram**, or open `/app/dashboard` and choose **Enter Demo Mode**.
- **Onboarding preview:** `/onboarding/clinic`

```bash
npm run build     # type-check + production build
npm run preview   # serve the production build
```

## Demo Mode (important)

Authentication isn't connected, so the portal is reachable **only in development** through Demo Mode. It is **not a sign-in** — no identity exists.

- In `npm run dev`, the Instagram button opens the demo portal. The screen says so.
- In a **production build the portal is not included at all**: `/app/*` and `/onboarding/*` redirect to `/login`, and the Instagram button reports that Instagram isn't configured.
- Logging out of the demo clears only the demo session flag.

## Mock backend

All portal screens read and write one shared store in `src/services/mockBackend/`, persisted to `localStorage` under `clinicflow_mock_db_v1`. A seed generates 8 doctors, 42 patients, ~300 appointments, 17 leads, ~190 payments, 15 expenses and 7 staff relative to today's date, internally consistent (no overlapping bookings, payments only on completed visits, and so on).

- **Reset Demo Data** (Settings → Demo Data) gives an empty clinic. **Restore Seed Data** brings the sample clinic back.
- Money rules: *revenue* = recorded payments; a *charge* exists once an appointment is **Completed**; *outstanding* = charges − payments per appointment; advance payments never offset other visits.
- Bookings are validated on every save against working hours, breaks, buffer, existing appointments and the patient's own schedule.
- All names, phone numbers and Instagram handles are fictional.

## Connecting real Instagram sign-in later

Everything goes through `src/services/authService.ts`, which contains marked `TODO(integration)` sections for the Instagram app ID, redirect URI, authorization URL, callback and token exchange, session cookies and user profile.

- **Never** put an app secret, access token or Zernio API key in frontend code or a `VITE_*` variable — Vite bundles those into public JavaScript.
- Token exchange, sessions and any Zernio calls must run on a **server** you control.
- Zernio's documented flow connects Instagram accounts to your Zernio workspace; it is not a login system. Treat sign-in (Instagram OAuth) and data import (Zernio, server-side) as separate steps.
- Copy `.env.example` to `.env.local` (git-ignored) for local settings. Nothing reads them yet.

## Tech stack

React 19 · Vite 6 · TypeScript (strict) · Tailwind CSS 4. No UI or icon libraries — icons are inline SVG, and routing is a small History API router in `src/router.tsx`.

## Project structure

```
src/
  App.tsx                    Marketing site
  Root.tsx, router.tsx       Routing (portal is dev-only)
  pages/, components/auth/   Login, signup, callback, legal placeholders
  services/authService.ts    Instagram auth placeholder + integration notes
  services/mockBackend/      Store, seed data, and one service per domain
  app/                       Portal: layout, shared UI, forms, drawers, pages
docs/screenshots/            Images used in this README
```

## Known limitations

- Sign-in, Instagram/Zernio and message sending are not implemented.
- Staff roles are stored but not enforced.
- Browser storage is not a secure place for real patient records.
- Terms of Service and Privacy Policy pages are placeholders and need real text.
- Photos are loaded from Unsplash; check their licences before commercial use.
