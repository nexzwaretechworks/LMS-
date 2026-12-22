# ALS Super Admin portal

Phase 1 frontend for Athena Learning Solutions. It runs entirely on mock data: there is no backend, real sign-in, email, SMS or payment. A "Demo data" badge is always visible.

## Setup

Needs Node 20 or later.

```bash
npm install
npm run dev        # http://localhost:5173
```

| Command             | What it does                                                                                         |
| ------------------- | ---------------------------------------------------------------------------------------------------- |
| `npm run build`     | Type check and production build into `dist/`                                                         |
| `npm run preview`   | Serve the production build on http://localhost:4173                                                  |
| `npm run typecheck` | TypeScript, strict                                                                                   |
| `npm run lint`      | ESLint, no warnings allowed                                                                          |
| `npm test`          | Vitest unit, mock API and component tests                                                            |
| `npm run test:e2e`  | Builds the app and runs Playwright in the installed Microsoft Edge (`PW_CHANNEL=chrome` uses Chrome) |
| `npm run format`    | Prettier                                                                                             |

## Demo accounts

| User ID      | Password    | Result                        |
| ------------ | ----------- | ----------------------------- |
| `ALS-SA-001` | `Admin@123` | Opens the dashboard           |
| `ALS-SA-002` | `Temp@123`  | Must set a new password first |

Changes are kept in the browser's localStorage. **Settings › Reset demo data** restores the samples, including passwords.

To see the error state of a page, add `?mockError=1` to its address. Retry then loads the data; `?mockError=always` keeps failing.

## Routes

| Path                                                      | Page                                                                                                      |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `/login`                                                  | Sign in, forgot password, first password change                                                           |
| `/dashboard`                                              | Dashboard                                                                                                 |
| `/schools`, `/schools?tab=admins`                         | All schools, School Admins (add, edit, move, activate, permissions)                                       |
| `/schools?tab=admins&admin=:adminId`, `&admin=new`        | School Admin drawer, Add School Admin                                                                     |
| `/schools?tab=admin-permissions`                          | Permission grid for every School Admin                                                                    |
| `/schools/new`                                            | Add School, 5 steps, draft kept on the device                                                             |
| `/schools/:schoolId`                                      | School details, 8 tabs                                                                                    |
| `/creators`, `/creators?tab=permissions`                  | Content Creators, permission grid                                                                         |
| `/creators?tab=content`, `/creators?tab=activity`         | Content counts per creator, creator activity                                                              |
| `/creators/new`, `/creators/:creatorId`                   | Add Creator, creator drawer                                                                               |
| `/curriculum`                                             | Board, syllabus version, class, subject, chapters                                                         |
| `/library`                                                | Content Library and review                                                                                |
| `/packages`, `/packages/new`, `/packages/:packageId/edit` | Product Packages                                                                                          |
| `/subscriptions`                                          | Subscriptions                                                                                             |
| `/gamification`                                           | Templates, XP, badges and levels, competitions, treasure                                                  |
| `/assessments`                                            | Overview, question bank, exam settings                                                                    |
| `/reports`                                                | Reports and CSV export                                                                                    |
| `/users`                                                  | User Management and activity log                                                                          |
| `/notifications`                                          | Announcements and alerts                                                                                  |
| `/settings/:section`                                      | `profile`, `security`, `branding`, `academic`, `notifications`, `roles`, `audit`, `integrations`, `reset` |

Tabs, filters, search and page numbers are kept in the address.

## Structure and connecting a backend

```
page -> modules/<name>/service.ts -> services/apiClient.ts -> fetch /api/... -> MSW (src/mocks) -> store/demoDb.ts
```

Pages only call their module's `service.ts`. To use a real API, set `VITE_USE_MOCKS=false` and `VITE_API_BASE_URL` (see `.env.example`). The API must offer the same paths and the shapes in `src/types`. If its paths differ, change only the `service.ts` files.

Business rules that are still undecided (who creates students, the publishing rule, the creator role's name, price text, default seats and plan length) are editable in **Settings › Roles and permissions**. Their starting values are in `src/config/policies.ts`.

## School Admin and Content Creator access

Super Admin manages both account types from the existing screens:

- **School Management › School Admins**: add an admin to any school, edit their details, move them to another school, activate or deactivate, reset the password, resend the invitation, and switch single permissions. Search, school and status filters live in the address.
- **School Management › Admin Permissions**: every admin against every permission.
- **Content Creators**: the existing list, Add Creator wizard and drawer, plus school levels, edit details, resend invitation, permission switches, **Content tracking** (created, edited, drafts, submitted, changes requested, published) and **Activity**. Filters: status, school level and board.
- **Dashboard › Accounts and access**: total, active and inactive School Admins, total and active creators, pending creator invitations, recent account activity, and quick actions.

### Permissions

| Account         | Group            | Key         | Label                          |
| --------------- | ---------------- | ----------- | ------------------------------ |
| School Admin    | School portal    | `dashboard` | Dashboard access               |
|                 |                  | `teachers`  | Teacher management             |
|                 |                  | `students`  | Student management             |
|                 |                  | `classes`   | Class management               |
|                 |                  | `reports`   | Reports access                 |
|                 |                  | `settings`  | School settings                |
| Content Creator | Content workflow | `courses`   | Create content                 |
|                 |                  | `edit`      | Edit content                   |
|                 |                  | `drafts`    | Save drafts                    |
|                 |                  | `submit`    | Submit for approval            |
|                 |                  | `publish`   | Publish content                |
|                 |                  | `library`   | View content library           |
|                 | Content types    | `media`     | Upload videos and resources    |
|                 |                  | `games`     | Configure games                |
|                 |                  | `quizzes`   | Create quizzes and assessments |

The keys and labels come from the shared ALS contract, `../../shared/als-content/src/access.ts`, which the School Admin and Content Creator portals use too. The catalogs here are `src/modules/school-admins/permissions.ts` and `src/modules/content-creators/permissions.ts`. They add only the grouping and the help text.

- **Content Creator portal.** It checks all nine permissions under its own names (`CONTENT_CREATOR_APP_KEYS`: `courses` is `createCourses`, `edit` is `editContent`, and so on).
- **School Admin portal.** It checks all six.

Both read the signed-in account's permissions from `GET /me/access` (mock today). They hide menu items, show **Access denied** for typed URLs, and disable actions. See their own docs: Content Creator `README.md` › Super Admin permissions, and School Admin `docs/access.md`.

`publish` cannot be newly granted while **Settings › Roles and permissions** says approval is required. It can always be switched off.

School levels (Primary School, Middle School, High School, Higher Secondary) come from the shared ALS contract in `../../shared/als-content` (`SCHOOL_LEVELS`). A creator's levels are derived from their allocated classes, so the stored allocation stays board, classes and subjects.

### Account and permission endpoints

New paths the backend must offer (pages call them only through the `service.ts` files listed):

| Method and path                       | Body or result                                         | Service                            |
| ------------------------------------- | ------------------------------------------------------ | ---------------------------------- |
| `GET /school-admins`                  | `SchoolAdminView[]`, now with `permissions`            | `modules/school-admins/service`    |
| `GET /school-admins/next-id?school=`  | `{ id }`                                               | `modules/school-admins/service`    |
| `POST /school-admins`                 | `CreateSchoolAdminInput` → `{ id, temporaryPassword }` | `modules/school-admins/service`    |
| `GET /school-admins/:id`              | `SchoolAdminDetail` (with account activity)            | `modules/school-admins/service`    |
| `PUT /school-admins/:id`              | `UpdateSchoolAdminInput` (name, email, mobile, school) | `modules/school-admins/service`    |
| `PUT /school-admins/:id/permissions`  | `SchoolAdminPermissions`, every key required           | `modules/school-admins/service`    |
| `PUT /creators/:id`                   | `UpdateCreatorInput` (name, email, mobile)             | `modules/content-creators/service` |
| `PUT /creators/:id/permissions`       | `Permissions`, now 9 keys, every key required          | `modules/content-creators/service` |
| `POST /users/:role/:id/resend-invite` | `role` is `school_admin` or `creator`                  | `services/accounts`                |

`GET /creators` now also returns `levels` and `contentStats`, and `GET /dashboard` returns `accounts`. Activity entries for account changes carry `account` (`school_admin` or `creator`) and, for admins, `adminId`. Rules the mock already applies and the backend should keep: unique email across all accounts; a school's only admin cannot be moved away; an admin of a suspended school cannot be activated; an invitation can only be resent before it is accepted.

Moving an admin keeps their ID, although IDs are built from the first school (`ALS-SCH-0004-ADM02`). The backend team should decide whether admin IDs stop naming the school.

### What is simulated

- Accounts, permissions and activity are demo data in this browser's localStorage. Opening the portal after this change replaces stored demo data with a fresh seed once (storage version 2).
- No invitation, email or password is sent. Temporary passwords are random text that signs in nowhere.
- Nothing is synchronized. Switching a permission off here does not change the School Admin or Content Creator portals, because each is a separate app with its own demo data. Each portal can try permission combinations on its own: School Admin has mock accounts mirroring this seed, and Content Creator has a dev-only simulator. Enforcement belongs to the ALS backend.
- The seeded School Admin Vignesh Raj (Oakridge Academy) has Student management and School settings off, matching his activity history.
- Content tracking counts this portal's content library only. Drafts made in the Content Creator portal do not appear until both use the backend.

## Test results

Run on 22 December 2026, Windows 11, Microsoft Edge, against the production build.

| Check                             | Result        |
| --------------------------------- | ------------- |
| Type check, lint, Prettier, build | Pass          |
| Vitest                            | 31 of 31 pass |
| Playwright                        | 39 of 39 pass |

School Admin and creator access is covered by `src/mocks/access.test.ts` (12 API tests) and `e2e/access.spec.ts` (4 browser tests).

| Acceptance check                                                | Evidence                                                     |
| --------------------------------------------------------------- | ------------------------------------------------------------ |
| 1. Both accounts sign in, wrong details are rejected            | `acceptance.spec.ts`                                         |
| 2. Add School creates linked records in all four places         | `acceptance.spec.ts`                                         |
| 3. Add Creator stores allocation and permissions                | `acceptance.spec.ts`                                         |
| 4. Approved content can be packaged, assigning updates the plan | `acceptance.spec.ts`                                         |
| 5. Links, tabs, filters, paging and row actions work            | `navigation.spec.ts` opened 113 addresses; `actions.spec.ts` |
| 6. Disabled actions explain why                                 | `navigation.spec.ts`                                         |
| 7. Build, types, lint and tests pass                            | Table above                                                  |

Every browser test also fails on any console error or warning, except the browser's own log line for a request a test makes fail on purpose. Automated axe scans (WCAG 2.1 A and AA) found no problems on the pages and dialogs tested. No page scrolled sideways at 360, 820 or 1200 px.

Not tested: Safari, Firefox, real phones, and screen readers.

## Known limitations

- **Not secure by design.** Sign-in is simulated, and demo passwords sit in localStorage. Never enter real credentials or personal data.
- **Logo and mascot** were cut out of the approved login image because no original files were supplied. They look soft when enlarged. Replace the files in `public/brand/`.
- **Uploads** keep only the file name. **PDF export** is disabled. **CSV export** creates a real file.
- **Counts come from the sample records** (8 schools, 14 content items), so cards agree with the lists they open. They differ from the larger figures in the design images.
- **Teacher and student totals** are stored per school. Only a few sample people exist for each.
- **Engagement figures** on the dashboard are invented and scale with the date range.
- **`npm audit` reports 2 issues** (1 high, 1 moderate) in React Router 6. The fix needs version 7, but version 6 was specified. After sign-in the app only follows paths inside itself, and it does not use server rendering.
- **The mock API needs a service worker**, so the app must be opened on localhost or over HTTPS.

## Next steps

1. Confirm the open decisions in Settings › Roles and permissions, and the pricing and competition rules.
2. Supply the original logo and mascot files.
3. Build the API. It must enforce sign-in, roles and school boundaries itself; hiding a button is not access control.
4. Decide on the move to React Router 7.
5. Test with a screen reader and on real phones and Safari.
