# Account permissions (Super Admin → School Admin)

Super Admin grants each School Admin six permissions. This portal reads them for the signed-in
account and uses them to shape the menu, the pages and some actions.

> These checks are only for the demo. They change what the screen shows, not what an account may
> do. Real authorization must be enforced by the future centralized ALS backend on every request.

## Permission keys

The keys and labels come from the shared ALS contract, `../../shared/als-content/src/access.ts`
(`SCHOOL_ADMIN_PERMISSION_KEYS`, `SCHOOL_ADMIN_PERMISSION_LABELS`). Super Admin uses the same file.
This portal has no bundler, so `scripts/sync-access.mjs` copies them into the generated classic
script `src/app/access-keys.ts` (global `ALS_ACCESS`). Never edit that file by hand.

- `npm run build` regenerates it first.
- `npm run typecheck` fails if it is out of date.
- If the `shared` folder is not next to this project (for example, the portal was copied on its own), the committed file is kept and a warning is printed.

| Key         | Label              | What it controls here                                                                     |
| ----------- | ------------------ | ----------------------------------------------------------------------------------------- |
| `dashboard` | Dashboard access   | Dashboard (`#/dashboard`)                                                                 |
| `teachers`  | Teacher management | Users page, **Teachers** tab                                                              |
| `students`  | Student management | Users page, **Students** tab, the dashboard's quick "Add Student", the top-bar user search |
| `classes`   | Class management   | Academic Setup, Classes, Create Class (`#/academic`, `#/academic/classes`, `#/academic/create-class`) |
| `reports`   | Reports access     | Reports & Analytics (`#/reports`)                                                         |
| `settings`  | School settings    | School Profile, System Settings, Roles & Permissions, and the Users page's **Admins** tab |

How the rules work:

- **Users page.** It opens with Teacher management or Student management. Each tab needs its own permission.
- **Pages with no permission.** Parent Connect, Content Library (including upload and approvals), Learning & Activities, Communication, Subscription and Audit History have no permission of their own. They stay open to every active School Admin.
- **Where the rules live.** `ROUTE_PERMISSIONS` and `USER_TAB_PERMISSIONS` in `src/app/permissions.ts`.

Decisions to confirm with the product owner:

- the Admins tab and School Profile both follow School settings;
- the unlisted pages stay open.

## Behaviour

- **Menu.** Items the account may not open are hidden.
- **Typed URL.** A page the account may not open shows an **Access denied** screen in the normal layout. It names the missing permission and links to the first page the account may open.
- **Links inside pages.** A link or button that leads to a denied page stays visible. It is disabled (`aria-disabled`), dimmed, shows the reason on hover, and shows a toast on click.
- **Landing page.** With Dashboard access off, `#/dashboard` (and an empty or unknown address) goes to the first page in menu order that the account may open.
- **Suspended account.** It sees an **Account suspended** screen with no menu, and a **Sign out** button.
- **Before permissions load.** The page shows "Loading your permissions…". Nothing is shown before the permissions are known.
- **Refresh.** Permissions are read on every page load and again when the window regains focus. When they change, the menu and the page are redrawn.
- **Storage.** Nothing about permissions is written to `localStorage` or `sessionStorage`. The demo session flag (`als.schoolAdmin.session`) still holds only the email and the sign-in time.

## Permission service: `src/app/permissions.ts`

The service is a global, `AdminAccess`, that is kept apart from the UI. `app.ts` only calls:

- `load()`
- `canOpen(route, permissions)`
- `canUseUserTab(tab, permissions)`
- `firstAllowed(order, permissions)`
- `required(route)`
- `labelsFor(keys)`

`load()` returns the shared `SchoolAdminAccess` shape:

```json
{
  "role": "school_admin",
  "accountId": "ALS-SCH-0007-ADM01",
  "name": "Vignesh Raj",
  "email": "vignesh.r@oakridge.demo",
  "status": "active",
  "permissions": { "dashboard": true, "teachers": true, "students": false, "classes": true, "reports": true, "settings": false },
  "updatedAt": "2026-12-01T09:00:00.000Z",
  "schoolId": "ALS-SCH-0007",
  "schoolName": "Oakridge Academy"
}
```

`status` is `active`, `invited` or `suspended`. Answers are validated, and anything missing or
malformed denies:

- a permission that is not exactly `true` is off;
- unknown keys are dropped;
- an unknown status counts as suspended.

### Today: mock accounts (temporary, frontend only)

With `LU_CONFIG.accessApiBaseUrl` empty (the default in `src/app/config.ts`), `load()` looks up the
email typed at login in `MOCK_ACCOUNTS`. Any password works, as before.

| Email                       | Permissions                                   | Notes                                   |
| --------------------------- | --------------------------------------------- | --------------------------------------- |
| `lakshmi.n@greenfield.demo` | all                                           | Super Admin demo seed                   |
| `joseph.d@stmarys.demo`     | all except School settings                    | Super Admin demo seed                   |
| `vignesh.r@oakridge.demo`   | all except Student management, School settings | Super Admin demo seed                 |
| `deepa.s@brightfuture.demo` | (suspended)                                   | Super Admin demo seed                   |
| `kavitha.r@sunrise.demo`, `farhan.a@lotus.demo`, `suresh.b@riverdale.demo`, `anitha.m@vidyamandir.demo` | all | Super Admin demo seed |
| `admin.all@als.demo`        | all                                           | preset for testing                      |
| `admin.none@als.demo`       | none                                          | preset for testing                      |
| `admin.teachers@als.demo`   | Teacher management only                       | preset for testing                      |
| `admin.reports@als.demo`    | Dashboard access, Reports access              | preset for testing                      |
| `admin.suspended@als.demo`  | (suspended)                                   | preset for testing                      |
| any other email             | all                                           | keeps the original demo working         |

The seeded rows copy the Super Admin demo's starting data. **Changes made in the Super Admin demo do
not reach this portal**: the two demos keep separate data in separate browser storage, and there is no
shared server. Treat these accounts as temporary demo data, to be deleted when the backend exists.

### Later: the ALS backend

Set `accessApiBaseUrl` in `src/app/config.ts` (for example `https://api.als.example/v1`). `load()` then
calls `GET {accessApiBaseUrl}/me/access` with the session cookie (`credentials: 'include'`) and:

- shows the portal for a valid `SchoolAdminAccess` answer;
- treats `403` as suspended;
- shows an error screen with **Sign out** for any other failure.

The mock directory is then unused and can be removed.

## What the backend must provide

1. **Real sign-in.** It replaces the demo session flag in `login.ts` and `session.ts`.
2. **`GET /me/access`.** It returns the signed-in School Admin's `SchoolAdminAccess` (shape above), `401` when signed out, and `403` with a message when suspended.
3. **Enforcement on every endpoint.** For example:
   - listing or changing students needs `students`;
   - listing or changing teachers needs `teachers`;
   - class and section endpoints need `classes`;
   - report endpoints need `reports`;
   - school profile, settings and admin-user endpoints need `settings`.

   A request without the permission gets `403`. The checks in this portal are not a substitute.
4. **Propagation.** When Super Admin changes an account (`PUT /school-admins/:id/permissions`, activate or deactivate), the backend stores it. This portal picks it up:
   - on the next page load or window focus;
   - immediately on the server side, because every request is checked against the stored permissions.

   Pushing changes to open tabs (for example with server-sent events) is optional.

## Tests

- **Unit tests** (`tests/unit/access.test.mjs`, `npm test`):
  - keys and labels match the shared package;
  - the generated file is up to date;
  - untrusted input is denied by default;
  - mock accounts;
  - every route rule;
  - Users tabs;
  - landing page.
- **Browser tests** (`tests/e2e/access.e2e.mjs`, `npm run test:e2e`):
  - all permissions on;
  - an unlisted email (original demo);
  - all off (menu, landing page, typed URLs, Access Denied, title, no sideways scroll);
  - Teacher management only;
  - the seeded Vignesh account;
  - locked in-page links;
  - suspended account and sign-out;
  - nothing stored.

  `LU_TEST_VIEWPORT=390,844` (phone) and `820,1180` (tablet) run the same checks at other sizes.
