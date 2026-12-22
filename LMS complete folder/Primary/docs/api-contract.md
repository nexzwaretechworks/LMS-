# ALS Primary portal: API contract (frontend view)

This is what the Primary student portal (Classes 1–5) expects from the backend. The machine-readable source of truth is the Zod schemas in [`packages/api-client/src/schemas.ts`](../packages/api-client/src/schemas.ts): every response is validated against them, and a response that does not match is treated as a `contract` error, not displayed. The in-browser mock (`apps/web/src/mocks/handlers.ts`) implements all of it and can be used as a reference implementation.

Items marked **(new)** were added while building the portal and need backend agreement.

## 1. Conventions

| Topic | Rule |
|---|---|
| Base URL | `VITE_API_BASE_URL` (live build). All paths below start with `/api`. |
| Auth | `Authorization: Bearer <access token>`. The token is kept in memory only (never in storage, never logged). |
| Refresh | `POST /api/auth/refresh` with an httpOnly refresh cookie (`credentials: 'include'`) → `{ token }`. On a 401 the client refreshes once, retries once, and only then signs the child out. Concurrent 401s share one refresh. |
| Identity | Role, school (`tenantId`), class (`enrolledGrade`) and entitlements (`features`) come from `GET /api/me`. The UI hides things for convenience only; **every endpoint must enforce access itself**. |
| Dates | ISO 8601 with offset (`2026-11-20T10:00:00+05:30`). Shown in the browser's time zone (IST in the schools). |
| Ids | Opaque strings. The client URL-encodes them. |
| Writes that must not repeat | Quiz/exam submit, assignment hand-in and progress events carry an `idempotencyKey`; the same key must return the first result. |
| Logout | `POST /api/auth/logout` revokes the refresh cookie. The client also clears every cached response. |

### Errors

Body: `{ "error": { "code": string, "message": string }, "subscriptionExpired"?: boolean }`. The message may be shown to the child, so keep it short and friendly.

| Status | `kind` in the client | What the child sees |
|---|---|---|
| 401 (after refresh failed) | `unauthorized` | Login page, "Your session ended. Please sign in again." |
| 403 | `forbidden` | "You can't open this page" (another school's or class's data). |
| 402, 423, or `subscriptionExpired: true` | `subscription_expired` | "Your school's access has paused" on every route. |
| 404 | `not_found` | "We couldn't find that". |
| 409 | `conflict` | e.g. exam already submitted. |
| 400, 422 | `invalid` | The server's message, with Try again. |
| 429 | `rate_limited` | "Let's take a little break" (Ask Lumi: "That's all for today!"). |
| 5xx | `server` | "Something went wrong" + Try again (retried automatically up to 2 times first). |
| network failure | `offline` | "You're offline" + Try again. At start-up this does **not** sign the child out. |

## 2. Endpoints

### Session

| Method | Path | Body → Response |
|---|---|---|
| POST | `/api/auth/login` | `{ schoolId, userId, password }` → `{ token, user, role, tenantId, enrolledGrade, mustChangePassword }` |
| POST | `/api/auth/refresh` | cookie → `{ token }` |
| POST | `/api/auth/logout` | → `{ ok: true }` |
| POST | `/api/auth/change-password` | `{ currentPassword, newPassword }` → `{ ok: true }`. Rules: ≥ 8 characters, a letter and a number, not the current one. Clears `mustChangePassword`. |
| GET | `/api/me` | `{ user, role, tenantId, tenantName, enrolledGrade, mustChangePassword, subscriptionExpired, features: { lumiVoice, lumiPhoto } }`. Allowed for expired schools (so the paused screen can name the school). |
| GET / PUT | `/api/me/preferences` | `{ sound, textSize: normal\|large\|extra-large, readAloud, reducedMotion, leaderboardOptOut }`. Defaults: sound **off**. Allowed for expired schools. |

Band routing: `enrolledGrade` 1–5 → `/student/primary`, 6–8 → `/student/middle`, and so on.

### Dashboard and learning content

| Method | Path | Notes |
|---|---|---|
| GET | `/api/student/summary` | Home dashboard (greeting, stars, points, streak, overall progress, today's plan, due work, next live class, subject progress, week streak). |
| GET | `/api/student/subjects` | The child's subjects with `progressPercent`. |
| GET | `/api/subjects/:id/chapters` | Chapters with `status` (`completed`, `in_progress`, `not_started`, `locked`). |
| GET | `/api/chapters/:id/journey` | The 5-step journey (theory, video, game, challenge, treasure) with step status. |
| GET | `/api/lessons/:id` | Theory, video (`url`, `resumeAtSec`), game and challenge questions, resources, `bookmarked`. |
| PUT | `/api/lessons/:id/bookmark` | `{ bookmarked }` |

**Video.** `video.url` is a URL the browser can play: an MP4 file or an HLS (`.m3u8`) stream. HLS is played with hls.js where the browser has no native HLS. Signed, short-lived URLs are fine; the client never caches media. No video provider SDK is used.

### Progress and learning events (M11)

| Method | Path | Notes |
|---|---|---|
| POST | `/api/progress/events` | The client sends only two events: `lesson.completed` `{ lessonId, step, idempotencyKey }` and `video.progress` `{ lessonId, position, duration, idempotencyKey }` (every ~12 s while playing, and when the child leaves the page mid-video). Response: `{ accepted, xpAwarded, videoCompleted?, journey? }`. |
| GET | `/api/progress/me` | Overall %, chapters/quizzes/assignments/live counts, per-subject progress (`avgQuizScore` is **null before the first quiz**), streak (`days`, `week`, `todayChecklist[{ kind, label, done }]`), `activity` (newest first, ≤ 20), `insights`, **(new)** `milestone: { percent: 25\|50\|75\|100, reachedAt } \| null`. |
| GET | `/api/progress/report?period=weekly\|monthly\|term` **(new)** | `{ period, subjectScores[{ subjectId, name, theme, percent \| null }], overallScore \| null, changeVsLastPeriod \| null }`. Average of graded quiz, exam and assignment scores in the period. `null` means "nothing marked yet / nothing to compare with"; the UI then shows an empty state or leaves the comparison out. |

**Server-derived events.** `attempt.submitted`, `assignment.submitted`, `live.attended` and `xp.awarded` are derived by the server from the submit/join calls. The frontend never sends XP, points, badges or scores; it only displays what the server returns.

### Quizzes

| Method | Path | Notes |
|---|---|---|
| GET | `/api/quizzes?subject=` | Quiz list with `status` (`available`, `completed`, `locked`). |
| POST | `/api/quizzes/:id/attempts` | Starts an attempt; questions **without** answers. |
| PUT | `/api/attempts/:id/answers/:questionId` | `{ optionId }` → `{ correct, correctOptionId, explanation }` (checked on the server). |
| POST | `/api/attempts/:id/submit` | `{ idempotencyKey }` → result. |
| GET | `/api/attempts/:id`, `/api/attempts/mine` | Result; history. |

### Exams (native, M3)

| Method | Path | Notes |
|---|---|---|
| GET | `/api/exams/mine` | `status`: `upcoming`, `open`, `in_progress`, `submitted`, `result_published`, `missed`. |
| POST | `/api/exams/:id/attempts` | Starts or resumes; returns `serverEndsAt` (the timer follows the server clock). |
| GET | `/api/exam-attempts/:id` | Saved answers for resume. |
| PUT | `/api/exam-attempts/:id/answers/:questionId` | Autosave `{ optionId }` → `{ questionId, savedAt }`. |
| POST | `/api/exam-attempts/:id/submit` | Single hand-in, idempotent. A second submit → 409. |
| GET | `/api/exams/:id/result` | Only once the teacher publishes. |

### Assignments and uploads

| Method | Path | Notes |
|---|---|---|
| GET | `/api/assignments/mine?status=` | Teacher-assigned work only (no daily compulsory homework). |
| GET | `/api/assignments/:id` | |
| POST | `/api/uploads/sign` | `{ purpose: assignment\|lumi-audio\|lumi-image, fileName, contentType, size }` → `{ uploadUrl, uploadId, method, headers }`. The browser then PUTs the file straight to `uploadUrl` (with progress). The server must re-check type and size. |
| POST | `/api/assignments/:id/submissions` | `{ uploadIds, answers, idempotencyKey }`. One hand-in. |
| GET | `/api/submissions/:id` | Status, marks and feedback once graded. |

Client-side checks (convenience only): JPEG/PNG/WebP/PDF, ≤ 10 MB, ≤ 3 files for assignments; JPEG/PNG/WebP ≤ 8 MB for Lumi photos; voice ≤ 30 s.

### Live classes

| Method | Path | Notes |
|---|---|---|
| GET | `/api/live-sessions/mine` | Only the child's class. `recordingId` is set **only** when the teacher has approved the recording. |
| POST | `/api/live-sessions/:id/join` | → `{ joinUrl }`, opened in a new tab (provider-neutral). Joining more than 10 minutes early, or after the class ended → 409 with a friendly message. |
| POST | `/api/live-sessions/:id/reminder` | `{ on }` |
| GET | `/api/recordings/mine` | Approved recordings with resources. |

### Ask Lumi (M4)

| Method | Path | Notes |
|---|---|---|
| POST | `/api/ai/lumi/messages` | `{ conversationId?, mode, text? (≤ 500), audioUploadId?, imageUploadId? }` → `{ conversationId, messageId, answer, sources[{ lessonId, title, subjectName }], flagged, remainingToday, transcript, visual }`. `answer` is plain text with at most **bold** and `-`/`1.` lists; the client renders it with HTML disabled. `visual` is `rain-cycle`, `photosynthesis` or `null` (unknown values are ignored). Daily cap → 429. Unsafe questions → `flagged: true`, no answer, and the server tells the teacher. |
| POST | `/api/ai/lumi/escalate` | "Ask my teacher" → `{ ticketId, status: 'sent' }`. |
| GET | `/api/ai/lumi/conversations` | List (no messages). |
| GET | `/api/ai/lumi/conversations/:id` **(new)** | One conversation with its messages; another student's → 404. |
| DELETE | `/api/ai/lumi/conversations` **(new)** | Deletes all of the child's conversations → `{ deleted }`. |
| POST | `/api/ai/lumi/feedback` **(new)** | `{ messageId, helpful }` → `{ ok: true }`. |
| POST | `/api/ai/lumi/notes/saved` **(new)** | `{ lessonId }` → `{ saved: true }` ("Save to My Learning"). |
| GET | `/api/ai/lumi/insights`, `/study-plan`, `/notes?lessonId=`, `/practice?lessonId=` | |

Voice and photo are shown only when both `me.features.lumiVoice` / `lumiPhoto` and the build flags are on.

### Achievements, certificates, portfolio

| Method | Path | Notes |
|---|---|---|
| GET | `/api/gamification/me` | Points, stars, level, badges, streak, class rank, virtual-only rewards (no redemption). |
| GET | `/api/leaderboard/class` | **Class only**, first name + initial, opted-out students hidden from others. |
| GET | `/api/certificates/mine` | |
| GET | `/api/certificates/verify/:code` | Public (no auth). Masked name; revoked/unknown → `{ valid: false, reason }`. |
| GET | `/api/portfolio/me` | `completedLessons`, `submissions`, `certificates`, read-only. **(new)** every lesson and submission carries `grade` (the class it was done in), so a promoted student (Class 6) can still see their Primary work. Must be allowed for any band. |

### Notifications (M5)

| Method | Path | Notes |
|---|---|---|
| GET | `/api/notifications` | `[{ id, kind, title, body, createdAt, read, link }]`. `link` is relative to the portal (`/assignments/a1`). Polled every 60 s. |
| POST | `/api/notifications/:id/read` | |
| POST | `/api/notifications/read-all` **(new)** | Marks every notification read. |

## 3. What the frontend never does

- Store the access token anywhere but memory, or log it.
- Cache API responses, uploads, videos or recordings in the service worker (app shell and built theme art only).
- Decide scores, XP, badges, access or entitlements.
- Render user or AI text as HTML.

## 4. Mock-only switches (for reviewers and tests)

`?mock-latency=0`, `?mock-reset=1`, `?mock-offline=1`, `?mock-grade-delay=N`, `?mock-live-now=1`, `?mock-lumi-limit=N`, `?mock-fail=<path>:<times>` (500s), and the Mock API panel (offline, latency, reset data, end session → 401). None of this exists in a live build.
