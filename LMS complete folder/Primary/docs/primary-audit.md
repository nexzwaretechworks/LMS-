# Stage 0 audit: original Primary demo (Classes 1–5)

Source audited (read-only): `primaryschoollms-main/` — `index.html` (3,016 lines), `css/style.css` (17,304 lines), `js/app.js` (2,401 lines), `assets/` (564 files, 115 MB). No build step, no framework, single page with views toggled by CSS class.

Reference screenshots: `tests/visual/reference/` — produced by `npm run capture:reference` (66 screens × 3 viewports × 2 modes = 396 PNGs).

| Folder | What it is |
|---|---|
| `reference/{desktop,tablet,mobile}/` | Full-page, with the zoom-to-fit hack **disabled**. This is the parity baseline for the new build (removing the hack is an agreed change). |
| `reference/original-zoom/{desktop,tablet,mobile}/` | Viewport-only, exactly as the demo ships, zoom hack active. For the record only. |

Viewports: desktop 1440×900, tablet 1024×768, mobile 390×844. `Math.random` is seeded so quiz option order is stable.

## 1. Screen → route map

Original navigation is `switchView(id)` plus per-flow `setXScreen(n)`; there is no URL routing (only `#hash` links that are `preventDefault`-ed). In the new build every screen has a URL. Sub-screen numbers below are the original `data-*-screen` values.

| # | Original view / sub-screen | Screen ID (reference PNG) | New route (under `/student/primary`) |
|---|---|---|---|
| 1 | `view-home` dashboard + right stats panel | `home` | `/` |
| 2 | `view-learning-subjects` | `learning` | `/learning` |
| 3 | `view-chapter-list` (wooden ladder) | `chapter-list` | `/learning/:subjectId` |
| 4 | `view-chapter-journey` stages 1/3/5/7/9 | `journey-1…9` | `/learning/:subjectId/:chapterId` (stage now comes from the journey API) |
| 5 | `view-theory-lesson` (stage 2) | `theory` | `/lesson/:lessonId/theory` |
| 6 | `view-video-lesson` (stage 4) | `video` | `/lesson/:lessonId/video` |
| 7 | `view-game-practice` (stage 6) | `game` | `/lesson/:lessonId/game` |
| 8 | `view-class-challenge` (stage 8) | `challenge` | `/lesson/:lessonId/challenge` |
| 9 | `view-quiz` 1 Quizzes hub | `quiz-1` | `/quizzes` |
| | 2 Choose a subject | `quiz-2` | `/quizzes/subjects?mode=` |
| | 3 Chapter list | `quiz-3` | `/quizzes/subjects/:subjectId` |
| | 4 Instructions | `quiz-4` | `/quizzes/:quizId` |
| | 5 Question player | `quiz-5` | `/quizzes/:quizId/play` |
| | 6 Correct feedback | `quiz-6` | (state inside player) |
| | 7 Wrong feedback | `quiz-7` | (state inside player) |
| | 8 Result | `quiz-8` | `/quizzes/attempts/:attemptId` |
| | 9 My results (history) | `quiz-9` | `/quizzes/results` |
| 10 | `view-assignments` 1 Hub | `assignments-1` | `/assignments` |
| | 2 Select subject | `assignments-2` | `/assignments/subjects` |
| | 3 Chapter list | `assignments-3` | `/assignments/subjects/:subjectId` |
| | 4 Assignment details | `assignments-4` | `/assignments/:assignmentId` |
| | 5 Answer questions | `assignments-5` | `/assignments/:assignmentId/work` |
| | 6 Ready to submit | `assignments-6` | `/assignments/:assignmentId/submit` |
| | 7 Submitted | `assignments-7` | `/assignments/:assignmentId/submitted` |
| | 8 Result | `assignments-8` | `/assignments/:assignmentId/result` |
| | 9 My assignments table | `assignments-9` | `/assignments/mine` |
| 11 | `view-live-classes` 1 Hub | `live-1` | `/live` |
| | 2 Upcoming | `live-2` | `/live/upcoming` |
| | 3 Class details | `live-3` | `/live/:sessionId` |
| | 4 Pre-join checklist | `live-4` | `/live/:sessionId/prepare` |
| | 5 Fake classroom (whiteboard) | `live-5` | **removed** — join opens `joinUrl` in a new tab |
| | 6 Fake classroom (chat / screen share) | `live-6` | **removed** (student screen-share + open chat) |
| | 7 Class completed | `live-7` | `/live/:sessionId/completed` |
| | 8 Recording + resources | `live-8` | `/live/recordings/:recordingId` |
| | 9 My classes (history) | `live-9` | `/live/mine` |
| 12 | `view-progress` 1 Hub | `progress-1` | `/progress` |
| | 2 Overall | `progress-2` | `/progress/overall` |
| | 3 Subject progress | `progress-3` | `/progress/subjects` |
| | 4 One subject | `progress-4` | `/progress/subjects/:subjectId` |
| | 5 Performance report | `progress-5` | `/progress/report` |
| | 6 Learning streak | `progress-6` | `/progress/streak` |
| | 7 Activity | `progress-7` | `/progress/activity` |
| | 8 Insights | `progress-8` | `/progress/insights` |
| | 9 Milestone celebration | `progress-9` | `/progress/milestone` |
| 13 | `view-achievements` 1 Hub | `achievements-1` | `/achievements` |
| | 2 Badge categories | `achievements-2` | `/achievements/categories` |
| | 3 Badge grid (filters) | `achievements-3` | `/achievements/badges?cat=&filter=` |
| | 4 Badge detail | `achievements-4` | `/achievements/badges/:badgeId` |
| | 5 My points / level | `achievements-5` | `/achievements/points` |
| | 6 Certificates | `achievements-6` | `/achievements/certificates` |
| | 7 Leaderboard (My Class / My School / All) | `achievements-7` | `/achievements/leaderboard` — **class only** |
| | 8 Milestones / rewards | `achievements-8` | `/achievements/milestones` (virtual only) |
| | 9 Summary | `achievements-9` | `/achievements/summary` |
| 14 | `view-ai-buddy` 1 Hub | `ask-lumi-1` | `/ask-lumi` |
| | 2 Help options | `ask-lumi-2` | `/ask-lumi/help` |
| | 3 Chat (ask a doubt) | `ask-lumi-3` | `/ask-lumi/chat` |
| | 4 Explain a concept | `ask-lumi-4` | `/ask-lumi/chat?mode=explain` |
| | 5 Practice questions | `ask-lumi-5` | `/ask-lumi/practice` |
| | 6 Quick notes | `ask-lumi-6` | `/ask-lumi/notes` |
| | 7 Study plan | `ask-lumi-7` | `/ask-lumi/plan` |
| | 8 Conversation history | `ask-lumi-8` | `/ask-lumi/history` |
| | 9 Insights | `ask-lumi-9` | `/ask-lumi/insights` |
| — | Global: sidebar, mobile header + drawer, modal, home right panel (class pill, bell, profile, My Progress, My Streak, My Achievements) | in `home` + every screen | layout |

New screens with no original (Stage 4): `/exams/*`, `/notifications`, `/profile`, `/portfolio`, `/login` (shared), `/certificates/verify/:code` (public).

## 2. Interactions inventory (from `js/app.js`)

| Area | Behaviour in demo | Line(s) | Fate in new build |
|---|---|---|---|
| Sound | Web Audio synth: `chime`, `celebration`, `pop`, `click`. Plays on almost every click; **on by default**. | 31–100 | Kept in `fx/sound.ts`; **off until the child turns it on**; obeys prefs. |
| Confetti | 40 DOM particles, rAF animation. | 105–155 | Kept in `fx/confetti.ts`; skipped when reduced motion. |
| Routing | `switchView` toggles `.active`, toggles `.subview-active` (right panel only on Home), sets sidebar active pill. | 161–223 | React Router; same classes. |
| Nav | Two duplicate click handlers on each nav link + delegated handler (each click handled twice). | 225–268 | Single `<NavLink>`. |
| `data-route` | Generic delegated navigation. | 271–288 | `<Link>`. |
| Mobile drawer | Hamburger, backdrop, close, sound toggle syncing an emoji. | 331–402 | Kept. |
| Home islands | Modals with hard-coded text, treasure → confetti. | 552–580 | Data from `/api/student/summary` + journey. |
| Fox / treehouse | Random quote modals, confetti; treehouse modal promises "trade your badges" (out of scope). | 599–637 | Fox quotes kept (personalised); treehouse copy changed (no trading). |
| Bell | Modal with 3 hard-coded notifications. | 658–664 | Real notifications page + unread badge. |
| Journey | 9-stage state machine; islands unlock by **button clicks**; debug stage pills + reset button. | 704–1113 | Lock state from `GET /api/chapters/{id}/journey`; completion posts progress events; debug pills removed. |
| Video | Fake progress bar ticking on a timer. | 793–835 | Real player (HLS.js / native), `video.progress` events, resume. |
| Game / challenge | One hard-coded question each. | 837–928 | From lesson API. |
| Quiz engine | 3 hard-coded banks, client-side scoring, local 10-min timer, history in **localStorage** (`lu_quiz_history_v1`) seeded with fake rows. | 1118–1606 | Questions, timing, scores from API; history from `GET /api/attempts/mine`. |
| Assignments | 5 typed-answer questions scored client-side; no upload. | 1612–1859 | File/photo upload via signed URL with progress; To do / Submitted / Graded; marks + feedback from API. |
| Live | Fake classroom with mic/cam/hand toggles, student screen share and open chat. | 1861–1915 | Join API → `joinUrl` in a new tab; camera off by default in checklist. |
| Progress | Static screens. | 1917–1959 | From `/api/progress/me`. |
| Achievements | Badges, certs drawn on `<canvas>`, 3-scope leaderboard. | 1961–2198 | From gamification API; class-only leaderboard; cert QR + verify page. |
| AI chat | Canned reply; **user text inserted with `innerHTML` unescaped (XSS)**. | 2244–2275 (bug at 2254) | Ask Lumi via API; all text rendered as text. |
| Second chat | Older chat form (`chatInputForm`) — elements not present in current HTML, dead code. | 479–546 | Dropped. |
| Fit-to-frame | MutationObserver + CSS `zoom` down to 0.6 on screens > 992 px. | 2313–2393 | **Removed**; proper responsive layout. |

## 3. Hard-coded values (all must come from the API)

- Student: "Aarav", "Aarav S.", "Aarav K." (mobile alt — inconsistent), avatar, "Class 3", 320 stars / "320 Points" / "1,250 Points" (three different point totals), 5-day streak (and "7" on progress-6), 12 badges (home) vs "4 of 8 badges" (achievements), 65% overall vs 80% / 81% / 83% / 85% elsewhere.
- Teacher: "Ms. Priya" (home join modal) vs "Ms. Nandhini" (live screens) — inconsistent.
- Subjects: Maths, English, EVS, Science, தமிழ், Art & Craft (fixed list; should be whatever the board/package returns).
- Chapters: Numbers and Place Value, Addition, Subtraction, Multiplication, Division.
- Dates: 19/16/14/12 Nov 2026, "Today, 4:00 PM", "Today 11:00 AM", due dates.
- Leaderboard: Arjun K., Hasmitha R., Divya M., Rohit P., Meera S., Kavin S., Ananya V., Rahul D., Vikram T.
- Quiz banks, assignment questions, certificate list, badge list, AI canned replies, fox quotes.
- Branding: "Learning Universe LMS" (title, sidebar, mobile header, certificate footer), "AI Study Buddy".

## 4. Assets

- 564 files / 115 MB in `assets/`. **209 referenced (32.0 MB), 355 unreferenced (83.1 MB)**, 0 missing. Full list: `docs/asset-inventory.json`.
- Largest referenced: `background-scenery.png` 2.2 MB, `treehouse_exact.png` 1.3 MB, `sign_my_learning_world.png` 1.2 MB, wooden signboard 1.1 MB, `fox_waving.png` 1.0 MB, play buttons ~0.8–0.95 MB each, stat icons ~0.7–0.8 MB each.
- Naming: spaces and mixed case in folders and files (`Menu bar icons/`, `mylearning syllabus/`, `Assignement/` (misspelt), `ChatGPT Image Nov 19, 2026, 04_44_49 PM.png`). The new build uses kebab-case WebP.
- Unused content includes `quizee_extracted/`, `extracted/`, a `.zip`, the 4 "ChatGPT Image" PNGs and many superseded icon variants. None are copied into the new build.
- Fonts: Fredoka + Nunito loaded from Google Fonts at runtime (`@import` in CSS). The new build self-hosts them.

## 5. Pre-existing defects found (kept or fixed as noted)

1. **XSS** — `app.js:2254` inserts chat input via `innerHTML`. Fixed.
2. Nav click handled twice (delegated + direct handler) → double `pop` sound. Fixed.
3. Mobile (390 px): chapter journey scroll clips islands 4 and 5 (see `reference/mobile/journey-1.png`). Fixed in the responsive layout; noted as an intentional diff.
4. Progress sub-screens 5–9 render largely unstyled (missing CSS for their markup; the milestone trophy is cropped and reads "Quiz Complete"). Kept for parity in Stage 1. Fixed when Progress was bound to the API: styled with the demo's own parts (stat boxes, subject bar colours, check circles, buttons) and a plain trophy; intentional diff.
5. Clickable `<div>`s (islands, subject tiles, planks, assignment rows, fox) with no keyboard access. Converted to `<button>`/`<a>` in Stage 5 without changing look.
6. Sound on by default; no reduced-motion handling for confetti/bobbing.
7. Inconsistent figures and names (section 3).
8. Fit-to-frame zoom shrinks text to 60% on laptops — unreadable for young children and breaks 200% browser zoom.
9. Dead code: JS wires journey stage pills (`.stage-nav-pill`), flow reset buttons (`btnReset*`), flow step pills (`data-*-step`) and a second chat form, none of which exist in the HTML. Not ported.

## 6. Missing inputs

- `ALS-Primary-gap-report.md` was **not supplied**. Items C1–C17 and M1–M16 cannot be cross-referenced by ID; the README tracking table is organised by the requirements in the master prompt instead and must be re-keyed when the report arrives.
