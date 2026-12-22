# @als/content: shared ALS academic-content contract

**Status: frontend only.** There is no backend and no database. This package defines what the frontends agree on, so that ONE centralized backend can later serve every ALS application without major frontend changes.

Today every application still runs on its **own local mock data**. Nothing is synchronized between separately hosted applications: a course published in Content Creator does **not** appear in any LMS until the backend exists.

---

## 1. Architecture

```
                    ┌──────────────────────── ONE centralized ALS backend (future) ─────────────────────┐
                    │  base URL = VITE_ALS_API_BASE_URL, e.g. https://api.als.example/api                │
                    │  authoring endpoints (/courses…)        delivery endpoints (/content/published-…)  │
                    └───────────────▲──────────────────────────────────────────▲─────────────────────────┘
                                    │                                          │
  Content Creator (hosted separately)                ALS Main Website (central host, localhost:5180)
  Create · Edit · Save draft · Publish               /primary/  /middle/  /high-school/  /higher-secondary/
  src/services/http.ts + courses/service.ts          each LMS: src/content/index.ts  (level-locked service)
                    │                                          │
                    └──────────── both import @als/content ────┘   (this folder: models, ids, endpoints, client)
```

* **Content Creator** writes content (authoring model: `Course`).
* **Each LMS** reads only **published** content of **its own school level** (delivery model: `PublishedCourse`).
* The backend turns one into the other with the rule in `src/publish.ts` (`toPublishedCourse`).

## 2. Files

| File | What it defines |
|---|---|
| `src/levels.ts` | School levels, classes, `levelForClass()`, class ids `class-1`…`class-12` |
| `src/subjects.ts` | Subject registry: id, code, display name, aliases |
| `src/ids.ts` | Id formats (`CRS-`, `CH-`, `LSN-`, `SYL-…`) and helpers |
| `src/models.ts` | Authoring model (Content Creator), request bodies, visibility, delivery model (LMS) |
| `src/publish.ts` | Authoring → delivery rule (which version an LMS may see) |
| `src/endpoints.ts` | **The only place endpoint paths are written** |
| `src/config.ts` | `VITE_ALS_API_BASE_URL` → `'mock'` or `'api'` mode |
| `src/client.ts` | `createContentApi({ baseUrl })`: typed fetch client for all content endpoints |
| `src/delivery.ts` | `ContentSource` (mock / http) and `createLevelContentService()` for LMSs |
| `src/mockBuilders.ts` | **Mock only**: turns an LMS's local demo data into `PublishedCourse`s |
| `src/access.ts` | Account permissions: School Admin and Content Creator keys and labels, Content Creator's own names for them, the `GET /me/access` answer shape (§10) |
| `test/` | Contract tests (`node test/run.mjs`) |

No dependencies. Apps import it as `@als/content` (Vite alias + `tsconfig` `paths`; Middle: `tsconfig` `paths`, which esbuild also reads).

| App | Alias set in | Content code |
|---|---|---|
| Content Creator | `vite.config.ts`, `tsconfig.app.json` | `src/types/index.ts` (re-exports the model), `src/services/http.ts`, `src/modules/courses/service.ts` |
| Primary | `apps/web/vite.config.ts`, `apps/web/tsconfig.json` | `apps/web/src/content/` |
| Middle | `tsconfig.json` | `src/content/` |
| High School | `vite.config.ts`, `tsconfig.json` | `src/content/` |
| Higher Secondary | `vite.config.ts`, `tsconfig.json` | `src/content/` |
| Super Admin | `vite.config.ts`, `tsconfig.app.json` | School levels (`src/modules/content-creators/levels.ts`); permission keys and labels (`src/types/index.ts`, `src/modules/*/permissions.ts`) |
| Content Creator (access) | as above | `src/types/index.ts` (permission names and labels), `src/services/access.ts`, `src/mocks/handlers.ts` (`GET /me/access`) |
| School Admin | none: no bundler | `scripts/sync-access.mjs` copies the School Admin keys and labels into the generated `src/app/access-keys.ts` |

## 3. Configuration: one backend address

| Variable | Value | Effect |
|---|---|---|
| `VITE_ALS_API_BASE_URL` | unset (today) | **mock** mode: each app uses its own mock data / mock API |
| `VITE_ALS_API_BASE_URL` | `https://api.als.example/api` | **api** mode: content calls go to the backend |

The base URL **includes `/api`**; endpoint paths below are relative to it.

* **Content Creator**: set it in `.env` / the host's build environment. When set, the in-browser mock API (MSW) is not started.
* **Primary**: `VITE_ALS_API_BASE_URL`, or, in its existing live mode (`VITE_API_MODE=live`), `VITE_API_BASE_URL` + `/api` (Primary's own `VITE_API_BASE_URL` is the server root because its paths start with `/api`).
* **Middle** (plain script bundle, no Vite env): `window.ALS_ENV = { VITE_ALS_API_BASE_URL: "…" }` before `dist/bundle.js` loads.
* **High School, Higher Secondary**: `VITE_ALS_API_BASE_URL`.

No component contains a backend URL. All requests use `credentials: 'include'` (cookie session on the shared backend); `createContentApi({ headers })` can add an `Authorization` header instead.

## 4. Identifiers

| Thing | Format | Example | Notes |
|---|---|---|---|
| School level | `primary` · `middle` · `high` · `higher-secondary` | `middle` | Same ids as Primary's `Band` and the main website |
| Class | number 1–12 / id `class-N` | `7` / `class-7` | Level by class: 1–5 primary, 6–8 middle, 9–10 high, 11–12 higher-secondary |
| Subject | lowercase id + uppercase code | `maths` / `MATH` | Registry in `src/subjects.ts`; names like "Mathematics", "Maths" resolve to `maths` |
| Syllabus chapter | `SYL-<CODE>-<CLASS>-<NN>` | `SYL-MATH-4-06` | Content Creator's existing format |
| Course | `CRS-` + ≥4 digits | `CRS-0001` | One course covers ONE syllabus chapter |
| Course chapter (section) | `CH-` + ≥4 digits | `CH-0001` | |
| Lesson | `LSN-` + ≥4 digits | `LSN-0001` | Lesson types: `theory` `video` `resource` `game` `quiz` |

Hierarchy: **level › class › subject › syllabus chapter (= course) › course chapters › lessons**.

The backend issues ids in these formats. The LMS portals still use their own local ids (`ch-1`, `maths`, …) inside their screens; their mock content sources map them to these formats.

## 5. Status and visibility

Course workflow status (Content Creator, unchanged): `Draft` → `Submitted` → `In review` → `Changes requested` → `Published`.

| Visibility | Statuses | Who may see it |
|---|---|---|
| `draft` | Draft, Submitted, In review, Changes requested | Content Creator (its author), reviewers |
| `published` | Published | LMS portals (students), plus authoring side |

* Publishing is `POST /courses/:id/submit`. If the creator has the `publishDirectly` permission it is published at once; otherwise it goes to review and is published on approval.
* `version` is the working version; `liveVersion` is the version currently published.
* **Editing a published course** (`POST /courses/:id/new-version`) creates a new working version (`Draft`). The LMS keeps seeing the **live version** (`versions[]` entry with `status: 'Published'` and its `snapshot`) until the new version is published. The old published entry then becomes `Superseded`.
* The backend's delivery endpoints must **never** return draft content. The LMS services additionally drop anything that is not `visibility: 'published'` of their own level.

## 6. Endpoints

Errors: non-2xx with JSON `{ "message": string, "details"?: any }`. Content Creator shows `message` to the user.

### 6.1 Authoring (Content Creator → backend)

These are the calls Content Creator makes **today**; its mock API answers them. Shapes: `src/models.ts`. `CourseSummary` = `Course` + `lessonCount, completeLessons, completeness, games, quizzes, latestSubmissionId?, openComments` (see Content Creator `src/types/api.ts`).

| Feature | Method + path | Body | Returns |
|---|---|---|---|
| List my courses | `GET /courses` | | `CourseSummary[]` (all statuses) |
| Open a course | `GET /courses/:id` | | `CourseSummary` |
| **Create** | `POST /courses` | `CreateCourseInput` | `CourseSummary` (Draft, v1) |
| **Edit / Save draft** | `PATCH /courses/:id` | `UpdateCourseInput` | `CourseSummary` |
| Duplicate | `POST /courses/:id/duplicate` | | `CourseSummary` |
| Delete (drafts) | `DELETE /courses/:id` | | `{}` |
| Start next version | `POST /courses/:id/new-version` | | `CourseSummary` |
| Restore a version | `POST /courses/:id/restore` | `{ version }` | `CourseSummary` |
| **Publish** | `POST /courses/:id/submit` | `{ note }` | `{ submission, course }` |
| Withdraw submission | `POST /courses/:id/withdraw` | | `CourseSummary` |

The creator's identity is a mock header today (`x-creator-id`, set by Content Creator's mock sign-in). The backend should use its real session instead and ignore that header.

### 6.2 Delivery (LMS → backend): new, to be implemented

| Feature | Method + path | Returns |
|---|---|---|
| Published courses of a level | `GET /content/published-courses?level=<level>&classId=<class-N>&subjectId=<id>` (`classId`, `subjectId` optional) | `PublishedCourse[]` |
| One published course | `GET /content/published-courses/:id` | `PublishedCourse`, **404** if it has no published version |

Rules: filter by `level` (required) and the optional filters; only published versions (`toPublishedCourse` in `src/publish.ts`); a student should only receive their own level and class (enforce with the student's session on the server; the frontend filters are a second check, not security).

Example `PublishedCourse` (from Primary's mock source):

```json
{
  "id": "CRS-0101001", "version": 1, "visibility": "published",
  "level": "primary", "classNo": 1, "classId": "class-1",
  "subjectId": "maths", "subject": "Mathematics", "board": "CBSE",
  "syllabusChapterId": "SYL-MATH-1-01", "syllabusChapterNumber": 1,
  "title": "Numbers and Place Value", "description": "…",
  "chapters": [
    { "id": "CH-010100101", "number": 1, "title": "…",
      "lessons": [ { "id": "LSN-01010010101", "type": "theory", "title": "…", "estMinutes": 10 } ] }
  ],
  "publishedAt": "2026-06-01T00:00:00.000Z"
}
```

### 6.3 Other Content Creator endpoints (not yet in this contract)

Content Creator's mock API also answers these. They are Content-Creator-only for now and keep their existing shapes (Content Creator `src/types`): `/auth/*`, `/me`, `/preferences`, `/sessions`, `/activity`, `/curriculum`, `/templates`, `/allocation-requests`, `/submissions` (+ comment reply/resolve), `/games`, `/quizzes`, `/questions` (+ CSV import), `/media`, `/notifications`, `/dashboard`, `/analytics`, `/search`. `POST /submissions/:id/simulate-decision` is a **mock-only** reviewer simulator; the backend replaces it with the real review workflow (School Admin / Super Admin side).

## 7. What is mock and what is ready

| App / feature | Today (mock) | Ready for the backend |
|---|---|---|
| Content Creator: Create, Edit, Save draft, Publish, versions, withdraw | Answered by its in-browser mock API (MSW, `src/mocks`), stored in the browser | Paths from `CONTENT_ENDPOINTS`, base URL from `VITE_ALS_API_BASE_URL`, model from this package. Set the variable → calls go to the backend, MSW is not started |
| Content Creator: games, quizzes, question bank, media, reviews, analytics, auth | Mock API | Same `http.ts` base URL switch; paths still inside Content Creator's services (§6.3) |
| Primary LMS screens | Its own mock API (MSW) and seed | Unchanged; Primary's own `@als/api-client` already has a live mode |
| Middle, High School, Higher Secondary LMS screens | Their own local demo data | Unchanged |
| LMS content services (`src/content/index.ts` in each LMS) | Serve that LMS's **own** demo content in the shared structure (Primary: 125 courses / 500 lessons, Classes 1–5; Middle: 22 courses, Class 7 only; High School: 132, Classes 9–10; Higher Secondary: 304, Classes 11–12) | Set `VITE_ALS_API_BASE_URL` → the same service calls the delivery endpoints. Level lock and published-only filter stay |

**Not done yet, on purpose:** the LMS **screens** do not read from their content service yet. They render exactly as before from their existing local data, so nothing was redesigned. Middle, High School and Higher Secondary have no lesson-level demo data in their local syllabus lists, so their mock courses have chapters but no lessons.

## 8. Switching an app to the backend

1. Backend implements §6.1 (authoring) and §6.2 (delivery) with the shapes in `src/models.ts`, the ids in §4 and the visibility rule in §5 / `src/publish.ts`.
2. Set `VITE_ALS_API_BASE_URL` for the app (§3) and rebuild.
3. LMS screens: replace reads of local subject/chapter data with the app's content service, e.g. `await middleContent.listCourses({ classId: 'class-7', subjectId: 'science' })`, screen by screen.
4. Remove an app's mock source once its screens no longer need it.

## 9. Tests

```bash
node test/run.mjs            # contract tests (levels, subjects, ids, visibility, endpoints, client, level isolation)
npm run typecheck            # uses a TypeScript already in the LMS folder; strictest settings of any consuming app
```

Changing the model: edit `src/models.ts` here (never a copy in an app), run the tests, then typecheck every consuming app.

## 10. Account permissions (`src/access.ts`)

Super Admin grants permissions per account. The School Admin and Content Creator portals read them
for the signed-in account. `src/access.ts` is the one definition all three use, and the keys in it
are the **wire format**: the backend stores and returns exactly these.

| Account | Keys |
|---|---|
| School Admin | `dashboard`, `teachers`, `students`, `classes`, `reports`, `settings` |
| Content Creator | `courses`, `media`, `games`, `quizzes`, `publish`, `edit`, `drafts`, `submit`, `library` |

Content Creator code uses its own older names for the same permissions:

- `courses` → `createCourses`
- `media` → `uploadMedia`
- `games` → `configureGames`
- `quizzes` → `quizzes`
- `publish` → `publishDirectly`
- `edit` → `editContent`
- `drafts` → `saveDrafts`
- `submit` → `submitForApproval`
- `library` → `viewLibrary`

`CONTENT_CREATOR_APP_KEYS` holds this mapping. `toContentCreatorPermissions` and
`fromContentCreatorPermissions` convert in each direction.

**`GET /me/access`** (`ACCESS_ENDPOINTS.me()`) returns the signed-in account's `AccessProfile`:

- a `SchoolAdminAccess` or a `CreatorAccess`;
- `role`, `accountId`, `name`, `email`, `status` (`active` | `invited` | `suspended`);
- `permissions` with every key of the role;
- `updatedAt`;
- for School Admins, also `schoolId` and `schoolName`.

It answers `401` when signed out and `403` with a message when suspended. Read untrusted answers with
`readPermissionSet()`: unknown keys are dropped and anything that is not exactly `true` is false.

**How a Super Admin change reaches each portal (once the backend exists).**

1. Super Admin saves the change (`PUT /school-admins/:id/permissions`, `PUT /creators/:id/permissions`). The backend stores it.
2. The backend checks every School Admin and Content Creator request against the stored permissions. The change applies to the next request at once, whatever the portal shows.
3. Each portal re-reads `GET /me/access` on page load and when the window regains focus. Content Creator also re-reads it after any `403`. Its menu and pages then update. Pushing changes to open tabs is optional.

**Today (mock).** The three portals keep separate demo data, so nothing is synchronized:

- **Super Admin** edits its own browser storage.
- **Content Creator** answers `/me/access` from its own mock API. A dev-only panel on My Allocation simulates changes.
- **School Admin** looks up mock accounts by the login email. They mirror Super Admin's seed.

Frontend checks only shape the UI. Real authorization must be enforced by the backend.
