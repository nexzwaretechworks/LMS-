# ALS Teacher Portal: Phase 1 Development Report

**Project:** existing Teacher Portal (`teacherlms-main`), React 19 + Vite 8 + TypeScript
**Scope:** frontend only. No backend, API, database, SQL, migration, server or authentication files were changed, and no new dependencies were added.
**Status:** all 55 tests pass. Type check and production build pass.

---

## 1. Summary

The existing Teacher Portal was extended to cover the ALS Phase 1 Higher Secondary teacher requirements. No new portal was created. Every existing page, route and feature still works.

New work covers:
- Courses with an approval workflow and versioning
- A question bank
- Native exams with marking and result release
- Live classes
- An AI Teacher Assistant
- Student profiles
- Notifications
- Reports
- Expanded settings
- ALS branding (logo and mascot)

The Student Portal was not touched.

There is no backend yet, so new data uses realistic sample data, React state and the browser's localStorage. Everything simulated is labelled in the interface with a **Demo** tag or a notice.

---

## 2. Final round of tasks

| # | Task | Result |
|---|------|--------|
| 1 | Browser tab title "ALS Teacher Portal" | Done. `index.html` `<title>` and theme colour #17324D. |
| 2 | Unit tests for approval, marking and version workflows | Done. 25 new tests in 2 files, all passing. They found 2 real bugs, now fixed (section 8). |
| 3 | Mobile testing and responsive fixes | Done. Every route checked in headless Chrome at 375 px (phone) and 768 px (tablet). 3 layout problems fixed with CSS only (section 9). |
| 4 | Final development report | This document. |

---

## 3. Existing features kept

All original routes and behaviour are unchanged:
- Dashboard day strip
- Schedule
- My Classes and class details
- Content Library (upload, preview, SCORM validation)
- Assignments
- Quizzes and quiz editor
- Progress
- Reports
- Messages
- Settings
- Global search
- Create menu
- Notification bell
- Light and dark themes
- Mobile bottom navigation and drawer

The storage key `learning-universe-v1` is unchanged. A new `migrate()` step adds the Phase 1 data to existing saved data, so teachers lose nothing.

The content API integration points are kept in `src/content.ts`: `VITE_LMS_API_URL`, `VITE_STUDENT_PLAYER_ORIGIN`, `startPreview` and `loadScormRules`.

---

## 4. New features

| Area | What was built | Route |
|------|----------------|-------|
| Dashboard | Welcome banner with mascot and onboarding guide; 5 KPIs (classes, students, pending work, upcoming exams, live classes); recent submissions; performance overview; class-wise progress; upcoming items; notifications and activity; quick actions. | `/` |
| Students | Directory of assigned classes only, with a filter for students who need support. Profile shows subject- and chapter-wise progress, assignment and exam history, attendance, and the reasons a student is flagged for support. | `/students`, `/students/:id` |
| Course builder | Course → Chapter → Lesson → Resource. Add, rename, reorder and delete at every level. Resources come from the Content Library or an upload, and SCORM packages are validated. Preview (working copy or learner view) and class assignment. | `/courses`, `/courses/:id`, `/courses/:id/preview` |
| Approval workflow | Draft → Submitted → Under Review → Approved, Rejected or Changes Requested. Withdraw is supported. Rejecting or requesting changes needs a note. Submitted content is locked. Every step goes into an audit record. | `/approvals`, course *History* tab |
| Versioning | Version history with who and when. Replacing a file saves a new version. Rollback creates a new version, so no history is lost. Learners only ever see the last **approved** version; edits stay invisible until approved again. | course *Versions* tab |
| Rights metadata | Licence type, owner, copyright, source, usage terms and expiry. Third-party content can't be submitted until rights are complete. | course *Details & rights* tab |
| Question bank | Multiple choice, multiple select, true/false, fill in the blank, short and long answer. Each question is mapped to class, subject, stream and chapter, with difficulty, tags, marks, answer key and explanation. Filters, reusable pools, and a review step: only approved questions can go into exams. | `/question-bank` |
| Exams | Assemble from the bank or pools. Duration, total marks, number of attempts, schedule, shuffle, publish and unpublish, with checks before publishing. | `/exams`, `/exams/:id` |
| Marking and results | Objective questions are marked automatically. Short and long answers are marked by hand with per-question feedback, and automatic marks can be overridden. Regrade requests can be accepted or declined. Results move Marking → Ready for approval → Approved → Released. Question analysis covers facility and average marks. | `/exams/:id/attempts/:aid` |
| Assignments (extended) | Rubric builder, attached resources, submission review with rubric scores and feedback, release of results. | `/assignments/:id` |
| AI Teacher Assistant | Lesson plans, explanations, question drafts and resource suggestions, built only from **approved** course content. Everything stays a draft until the teacher approves it, and approved questions go into the bank's review. Also: review of student AI interactions with escalation, AI settings, and an interaction log. | `/ai` |
| Live classes | Schedule, edit, cancel and send reminders, with clash checks. **Demo room** sessions and **External link** sessions are clearly told apart. Attendance with CSV export. Recordings can be approved, rejected or shared. | `/live` |
| Notifications | Full list with read/unread, mark all read, and filters by type. Preferences per type (submissions, messages, attendance, exams, live, approvals, reviews). | `/notifications`, Settings |
| Reports | Added subjects, chapters, exams, support and engagement/completion views to the existing reports. | `/progress`, `/reports` |
| Profile and settings | Profile fields (designation, department, staff ID, phone, bio); assigned subjects and classes; notification preferences; account section; restart the guide; reset sample data. | `/settings` |
| Navigation | Sidebar grouped into Classes, Teach, Review and Track. Search also covers courses, exams, live sessions and questions. The Create menu has the new items. | all pages |

Teachers only see and act on their assigned classes. This applies to student profiles, exams, live classes and course assignment.

---

## 5. Branding

| Asset | Path | Notes |
|-------|------|-------|
| ALS logo (used) | `public/assets/als-logo.png` | Cut exactly from the supplied reference, not redrawn: blue and orange ALS lettering, graduation cap, gold star and swoosh. **Transparent PNG** (118×100, original proportions) with no tile or box; the reference's background was removed and edge colours restored. On light backgrounds a thin navy outline keeps the white A and L visible. |
| Logo reference | `public/assets/als-logo-reference.png` | The uploaded original, kept for reference. |
| Mascot (used) | `public/assets/als-hedgehog-mascot.webp` | White margins trimmed, not scaled or distorted (797×901). |
| Mascot original | `public/assets/als-hedgehog-mascot-original.jpg` | The uploaded original. |

- **Logo** appears in the sidebar header, the top bar (including the mobile drawer) and the profile area. The mascot is never used as the logo.
- **Mascot** appears in the welcome banner, empty states, tips, success messages and the AI section, but not everywhere.
- **Palette:**
  - Navy #17324D
  - Royal blue #1265B5
  - Gold #F59A23
  - White
  - Light blue #EAF4FF
- **Sidebar:** navy, with 3D royal-blue module icon tiles (top highlight, inner bevel, soft shadow). The active module's tile turns orange-gold. Dashboard KPI icons and list icons get the same depth over their own colours.

---

## 6. Demo-only features (clearly labelled in the interface)

None of these are presented as real integrations.

- **AI Assistant:** drafts come from templates plus the approved course text, in the browser. No AI model or outside service is called.
- **Approval reviewer:** the teacher acts as a demo HOD reviewer ("Arun V, HOD Physics") to try the full workflow.
- **Live classes:** the demo room and its attendance are simulated. External-link sessions open the given link, but nothing is integrated.
- **Exam attempts:** generated from each student's sample scores. Students can't take exams from this portal.
- **Delivery:** reminders, notifications and AI escalations are recorded in the app; nothing is sent by email, SMS or push.
- **Files:** uploaded files and file previews are kept in the browser only.
- **Reports and insights:** analytics come from sample data. "Estimated mastery" is a calculated estimate.

---

## 7. Needs backend or provider work (not part of this frontend scope)

| Need | Why |
|------|-----|
| LMS API for courses, chapters, lessons, resources, versions and rights | Data currently lives in localStorage on one device. |
| Approval workflow service with real reviewer roles (HOD or content reviewer) | Role checks and the audit trail must be enforced on the server. |
| File storage | Upload, replace and serve files and SCORM packages. |
| Question bank and exam service | Real student attempts, timing, attempt limits and secure answer keys. |
| Gradebook / result release | Releasing results must reach the Student Portal. |
| Notification delivery | Email, SMS or push, plus server-side preferences. |
| AI provider | Grounded generation, moderation and logging policy. |
| Live class provider (e.g. Zoom, Meet, Teams, BigBlueButton) | Real rooms, attendance and recordings. |
| Authentication and roles | Teacher identity and assigned classes should come from the school system. Authentication logic was not changed. |

---

## 8. Tests

**Command:** `npx vitest run`. Run it from `C:\Users\Admin\...` with a capital drive letter; see the known issues in section 12.

| File | Tests | Covers |
|------|-------|--------|
| `src/workflow.test.ts` *(new)* | 13 | Approval flow; locking and withdraw; approve makes the version live; notes required for reject and changes; invalid transitions blocked; rights block submission; learner content isolated from edits; single version bump per edit; rollback; save records who and when; question review. |
| `src/marking.test.ts` *(new)* | 12 | Automatic scoring for every question type; publish checks; exam phases; marking state; result sync; released results stay released; best attempt, summary and question statistics; data migration. |
| `src/content.test.ts` | 10 | Existing |
| `src/content.api.test.ts` | 6 | Existing |
| `src/scorm.test.ts` | 14 | Existing |
| **Total** | **55 passed, 0 failed** | |

**Bugs found by the new tests and fixed:**
1. A fill-in-the-blank answer with a trailing full stop and spaces, such as `" Zero. "`, was marked wrong. Fixed in `src/marking.ts`.
2. Editing an approved course could change the copy that learners see, because the working copy shared data with the approved version. Fixed in `src/seedPhase1.ts`.

---

## 9. Mobile and responsive testing

**Method:** each route was loaded in headless Chrome with mobile emulation at **375 px** and **768 px**. For each page, horizontal overflow was measured and a screenshot was reviewed.

**Routes covered:**
- Dashboard, schedule, live classes, messages, notifications
- Classes and class detail, students and student profile
- Courses, course builder, course preview, content library and upload
- Assignments and assignment detail, quizzes, question bank
- Exam list, exam detail, new exam, marking
- Approvals, AI Assistant, progress, reports, settings
- The open mobile drawer

**Result:** no page scrolls sideways at either width. Wide tables scroll inside their own panel, as designed.

**Fixed (CSS only, `src/styles.css`, no redesign):**
1. **Course builder, phone:** chapter, lesson and resource titles were squeezed to one word per line and cut off. Titles now use the full width, and the edit, move and delete buttons sit on their own right-aligned line below.
2. **Live classes and question bank cards:** details ran together without spacing ("Class 12 - APhysics…"). The same spacing as other lists is now applied.
3. **Dashboard, tablet:** the fifth KPI card sat alone at half width. It now spans the full row, as it already did on phones.

---

## 10. Build

`npm run build` (`tsc --noEmit && vite build`): **passed**.
- JS bundle: 615 kB (179 kB gzipped).
- CSS: 48 kB (10.9 kB gzipped).
- Vite warns about one chunk over 500 kB. This is a size warning, not an error; page-level code splitting can remove it later.

---

## 11. Files changed

**New:**
- **Pages:** `src/pages/Courses.tsx`, `Approvals.tsx`, `QuestionBank.tsx`, `Exams.tsx`, `Live.tsx`, `AI.tsx`, `Students.tsx`, `Notifications.tsx`
- **Logic:** `src/workflow.ts`, `src/marking.ts`, `src/analytics.ts`, `src/ai.ts`, `src/migrate.ts`, `src/util.ts`, `src/seedPhase1.ts`
- **Tests:** `src/workflow.test.ts`, `src/marking.test.ts`
- **Assets:** `public/assets/` (4 files, section 5)
- **This report:** `docs/ALS-Phase1-Development-Report.md`

**Modified:**
- **App shell and data:** `index.html` (title and theme colour), `src/App.tsx` (new routes only), `src/Shell.tsx` (navigation, search, bell, logo), `src/store.tsx` (`run`, migration, notification helpers), `src/types.ts`, `src/seed.ts`, `src/dates.ts`
- **UI:** `src/ui.tsx` (logo, mascot, demo tag, tips, KPIs and other shared pieces), `src/styles.css` (ALS palette, new components, responsive rules)
- **Pages:** `src/pages/Dashboard.tsx`, `Assignments.tsx`, `Settings.tsx`, `Insights.tsx`, `Classes.tsx`, `Library.tsx` (exports only)

**Not changed:**
- Any backend, API, database or authentication code
- `package.json` dependencies
- `src/content.ts` and `src/scorm.ts`, apart from being imported
- The Student Portal

---

## 12. Pending items and known issues

1. **Backend integration:** everything in section 7.
2. **Favicon:** the browser tab icon is still the original "Learning Universe" SVG (`public/favicon.svg`). It wasn't changed because no request asked for it; an ALS favicon can be made from the logo on request.
3. **Bundle size:** split pages into lazy-loaded chunks to remove the 500 kB warning.
4. **Node version:** the installed Node is 22.13.1, but the test DOM library (jsdom) asks for 22.22.2 or later. Tests pass anyway; upgrading Node is recommended.
5. **Running tests on Windows:** start Vitest from a path with a capital drive letter (`C:\...`). From a lowercase `c:\...` path it loads twice and every suite fails with *"Cannot read properties of undefined (reading 'config')"*. This is a tooling quirk, not a code fault.
6. **Real-device check:** layouts were checked in emulated Chrome at 375 and 768 px. A quick pass on a real iPhone (Safari) and Android phone is still advised before release.
