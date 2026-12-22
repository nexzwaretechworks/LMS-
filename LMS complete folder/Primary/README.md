# ALS Primary student portal (Classes 1–5)

The Primary student portal of ALS (Athena Learning Solutions), a multi-tenant school LMS. It is built from the approved Primary demo and keeps its look. **Frontend only**: every backend call goes through `packages/api-client` and, by default, is answered by an in-browser mock server (MSW).

## Quick start

```bash
npm install
npm run dev          # http://localhost:5173 (mock API)
```

Sign in with a mock student:

| Who | School ID | Student ID | Password | Shows |
|---|---|---|---|---|
| Aarav (demo student) | ALS001 | S1001 | Learn@123 | Class 3A, full data |
| Diya | ALS001 | S1002 | Welcome1 | Must change password first |
| Meera | ALS001 | S1006 | Learn@123 | Class 6: Middle placeholder with read-only Primary history |
| Ishaan | ALS002 | S2001 | Learn@123 | Another school (403s on School A data; Lumi voice off) |
| Rohan | ALS003 | S3001 | Learn@123 | Expired school (paused screen) |

The **Mock API** button (bottom left) can simulate an offline API, toggle 300–800 ms latency, reset the data, or end the session (next call → 401). URL switches: `?mock-latency=0`, `?mock-reset=1`, `?mock-offline=1`, `?mock-live-now=1`, `?mock-lumi-limit=N`, `?mock-grade-delay=N`, `?mock-fail=/api/path:N`.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with the mock API. |
| `npm run build` | Type-check and build (mock mode) to `apps/web/dist`. |
| `npm run build:live` | Live build (`vite --mode live`) to `apps/web/dist-live`: no mock code or mock files, PWA service worker on. Set `VITE_API_BASE_URL`. |
| `npm run typecheck` | `tsc` for the app, packages, tests and configs. |
| `npm run lint` | ESLint (bans `innerHTML`, `dangerouslySetInnerHTML`, `insertAdjacentHTML`, `console.log` in app code). |
| `npm test` | Vitest unit and component tests. |
| `npm run test:e2e` | Playwright end-to-end tests and visual regression (starts the dev server if needed). |
| `npx playwright test tests/visual --update-snapshots` | Re-approve visual baselines after an intended visual change. |
| `npm run size` | Builds and measures the first load (budget 3 MB). |
| `npm run pwa:check` | Checks the live build's PWA (run `npm run build:live` first). |

Environment (live build): `VITE_API_MODE=live`, `VITE_API_BASE_URL=https://…`, optional `VITE_FLAG_LUMI_VOICE=off`, `VITE_FLAG_LUMI_PHOTO=off`.

## Layout

```
apps/web/                         Vite + React 18 + TypeScript (strict)
  src/app/                        session, route guards, router, offline banner, install prompt, mock panel
  src/modules/auth/               login, change password, blocked pages (paused / no access / offline), band placeholder
  src/modules/public/             certificate verify page (no login)
  src/modules/student/primary/    the Primary portal: one lazy route per view, nested routes per screen
    pages/  layout/  components/  theme/ (CSS scoped under .theme-primary)  assets/ (WebP)  fx/  state/
  src/mocks/                      MSW mock server: seed data, handlers, settings (mock mode only)
  public/                         manifest, icons, MSW worker and mock media (the last two are dropped from live builds)
packages/api-client/              Zod schemas (the contract), fetch client, TanStack Query hooks
packages/shared-types/            bands and routing helpers
tests/e2e/                        Playwright end-to-end specs
tests/visual/                     visual regression (3 viewports) + the approved demo's reference screenshots
tests/unit/                       Vitest
docs/                             api-contract.md, gap-status.md, primary-audit.md
scripts/                          dev and check scripts (size, PWA, icons, screenshots)
```

Stack: React 18, TypeScript strict, Vite, React Router (lazy routes), TanStack Query, Zustand, React Hook Form + Zod, MSW, Vitest + Testing Library, Playwright. No Tailwind or component library: the demo's CSS is ported and scoped under `.theme-primary`.

## Security model

- Role, school, class and entitlements come from `GET /api/me`. The UI only hides things for convenience; the API must enforce access. 401/402/403/423/429/5xx/offline each have a friendly screen (see `docs/api-contract.md`).
- The access token lives in memory only, is never logged, and logout clears every cached response.
- User and AI text is rendered as text. Ask Lumi's answers use `SafeMarkdown` (bold and lists only, no HTML). This fixes the demo's chat XSS (`app.js:2254`), and the linter blocks raw HTML.
- The service worker caches the app shell and built theme art only, never API responses, uploads, videos or recordings.

## Docs

- [`docs/api-contract.md`](docs/api-contract.md): endpoints, errors, events, what is new and needs backend agreement.
- [`docs/gap-status.md`](docs/gap-status.md): gap report checklist (C1–C17, M1–M16) with evidence.
- [`docs/primary-audit.md`](docs/primary-audit.md): audit of the original demo, including the defects found and how each was handled.

## Intentional differences from the demo

Branding (ALS / Ask Lumi), a class-only leaderboard, live classes that open the provider in a new tab, and no zoom-to-fit, as the master prompt allows. Beyond those:

- New screens with no demo equivalent: Exams, Notifications, Profile and settings, Portfolio.
- An Exams item and an account row (avatar + bell) in the sidebar.
- Small link rows on the Ask Lumi, Achievements and Progress hubs, which reach screens the demo had no way to reach.
- Progress screens 5–9 are styled; the demo shipped them without CSS (audit §5.4).
- The fox mascot is replaced by the ALS hedgehog (requested by the product owner). One pose, `assets/characters/hedgehog-mascot.webp`, is used everywhere the demo had one of 11 fox poses; the CSS class names still say `fox`.
- The book logo is replaced by the round ALS badge (sidebar, phone header, sign-in page, favicon and install icons). The source is `scripts/brand/als-badge-512.png`; `node scripts/make-pwa-icons.mjs` rebuilds the icons from it.
- Corner mascots no longer cover controls on phones.
- On phones (≤600px) the layouts that the demo's own 390px screenshots cut off on the right (Progress stats, Live rows, Ask Lumi help/plan/notes/practice, the assignment table, lesson footers) reflow into one column, or scroll inside their card for tables. Desktop and tablet are unchanged.

All of this is listed in `docs/gap-status.md` and `docs/primary-audit.md`.

## Out of scope (Phase 1)

AR/VR, Indian-language voice, AI content studio, avatars, reward redemption, ERP, attendance, timetable, daily compulsory homework, student-to-student messaging, camera analysis, and mobile offline downloads (the Flutter app).
