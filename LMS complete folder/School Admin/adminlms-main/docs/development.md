# Development

The Admin portal is a static site (vanilla HTML, CSS and TypeScript, no framework or bundler).
The TypeScript compiler turns the sources into the plain browser scripts that the HTML pages load.

```
npm install          # installs the TypeScript compiler (the only dependency)
npm start            # builds, serves the site and opens http://localhost:5173/ (the School Admin Login page)
                     #   other port: $env:PORT=8080; npm start (PowerShell) or PORT=8080 npm start (bash)
npm run serve        # serves without building or opening a browser
npm run build        # refreshes src/app/access-keys.ts from ../../shared, then src/ -> js/*.js and scorm-sw.js
npm run sync:access  # only refreshes src/app/access-keys.ts (see docs/access.md)
npm run build:watch  # rebuilds js/ on change while developing
npm run typecheck    # type-check only, no output
npm test             # builds, then runs the unit tests
npm run test:e2e     # builds, then runs the browser tests (needs Chrome or Edge)
npm run clean        # removes the generated files
```

Deploy the site root **after** `npm run build`: `index.html`, `scorm-player.html`, `css/`, `assert/`,
`js/` and `scorm-sw.js`. The generated `js/` folder and `scorm-sw.js` are not kept in version control.

## Source layout

| Source | Output | Notes |
| --- | --- | --- |
| `src/app/*.ts` | `js/*.js` | Classic `<script>` files that share globals, loaded in the order listed in `index.html` and `scorm-player.html`. Built with `tsconfig.json` (DOM types). |
| `src/sw/scorm-sw.ts` | `scorm-sw.js` | SCORM preview service worker. Built with `tsconfig.sw.json` (WebWorker types). It must stay at the site root so it can control `./scorm-content/`. |
| `src/types/*.d.ts` | — | Shared ambient types: domain models (`models.d.ts`), SCORM (`scorm.d.ts`) and browser globals such as `window.DB`, `window.Store` and `window.LU_CONFIG` (`globals.d.ts`). |

`access-keys.ts` is **generated** by `scripts/sync-access.mjs` from the shared ALS permission
definitions (`../../shared/als-content/src/access.ts`); do not edit it. `permissions.ts` is the account
permission service (see [access.md](access.md)).

`catalog.ts`, `scorm.ts`, `access-keys.ts` and `permissions.ts` also assign `module.exports` when Node loads them, so the unit tests can
`require()` them from the build output.

## Entry page and demo session

`/` on the dev server is the School Admin Login page (`login.html`). The dashboard is `index.html`.
Signing in is frontend-only: `src/app/login.ts` checks only empty fields and the email format, stores a
flag in `sessionStorage` (`als.schoolAdmin.session`, no password) and opens `index.html#/dashboard`.
`src/app/session.ts` (loaded in the `<head>` of `index.html`) sends visitors without that flag to
`login.html`, and the top-bar **Log out** button clears it. While the flag exists, `login.html` goes straight
to the dashboard. The session ends when the browser tab closes. This is a demo gate, not security: replace
it with real authentication when a backend exists. On hosts that serve `index.html` for `/`, the guard still
sends signed-out visitors to the login page first.


## Account permissions

The dashboard shows only what the signed-in School Admin's Super Admin permissions allow. Menu items
are hidden, typed URLs show Access Denied, and a suspended account is blocked. The permissions come
from mock accounts keyed by the login email until a backend exists. Details, demo accounts and backend
requirements: [access.md](access.md).
