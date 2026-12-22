# High School LMS: Phase 1 design and implementation plan

Status on 10 December 2026: **the ten High School LMS features are built and tested on a development machine. Nothing is deployed.** Every other portal, payments and the apps are not started. Section 3 gives the status of each screen. The [README](../README.md) explains how to run it.

- [Phase 1 review document](https://claude.ai/artifact/E5GXSnJcGikD5gppL9kJXa)
- [Wireframes](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS)
- [Person-day estimate and requirement map](ALS-PHASE1-ESTIMATE.xlsx)
- [Chapters without learning content](ALS-PHASE1-CONTENT-DEPENDENCY.md)

The plan covers 90 Phase 1 requirements and 96 screens, 82 new and 14 changed. The draft planning total is **4,057 person-days**. Team leads have not checked it yet.

The requirements come from the internal evaluation brief, the gap analysis and your Phase 1 instructions. The approved ISR baseline document was not available, so the mapping must be checked against it before Gate 1 closes.

## 1. Where the project stood before the build

The LMS was a working front end for Classes 9 and 10, built with React, TypeScript and Vite. It had no backend.

| Area | Today | Needed for Phase 1 |
|---|---|---|
| Sign-in | None; a fixed sample student | Accounts, roles and secure sessions |
| Data | Browser Local Storage | PostgreSQL through an API |
| Quizzes | Answers and scoring in the browser | Questions, clock and scoring on the server |
| Assignments | Text saved in the browser | File uploads, teacher marking and feedback |
| AI Study Buddy | Fixed rules, some wrong answers | AI answers from approved lessons, with sources |
| Live classes | Sample data | Real sessions, links, status and recordings |
| Certificates | Print only | Unique ID, QR code and public check page |
| Lessons | 10 of 132 chapters have content | The client must supply and approve the rest |
| Admin and operations | None | School Admin, Super Admin and Technical Operations portals |
| Payments | None | Plans, gateway, renewals, invoices and reconciliation |
| Mobile | Responsive website | Android and iOS apps, plus an installable web app |

Eight bugs were confirmed in the audit. The code behind all eight has been replaced:

| Bug | Stage |
|---|---|
| Damaged or full browser storage crashes the app | 2 |
| A draft can be carried into another assignment and submitted there | 2 |
| Subject notes are saved under a chapter that does not exist | 2 |
| Opening an unpublished chapter hides a real test | 2 |
| Dragging the video slider marks the video complete | 2 |
| Test dates always say "Today" | 3 |
| A quiz that runs out of time is thrown away unscored | 3 |
| Study Buddy gives wrong answers to some maths questions | 4 |

## 2. UI/UX plan

- The existing theme, sidebar, header, fonts and card styles stay. "My Bookmarks" is the only new item in the student menu.
- Ask Lumi is the assistant inside the existing AI Study Buddy page, not a second chatbot.
- Parent Connect and the admin portals use the High School design. Teacher screens keep the Teacher Portal's own look.
- Phones up to 720 px use the bottom bar and one column. Tablets up to 1100 px use the icon rail. Wider screens use the full sidebar.
- App screens follow Android and iOS habits. Other student and parent app screens reuse the phone layouts.
- On phones, tables become cards and side panels move below the main content.
- Every screen has loading, empty, error and no-permission states.
- Everything works by keyboard, text contrast is at least 4.5 to 1, and status never relies on colour alone.

Names, marks, prices and dates in the wireframes are sample data. The QR code in them is a placeholder picture.

## 3. Screen inventory and status

### Student app

| ID | Screen | Type | Route | Requirement | Stage | Build | Testing |
|---|---|---|---|---|---|---|---|
| [S01](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-S01-d) | Student sign in | New | `/login` | ALS-010 | 1 | Built | Passed |
| [S02](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-S02-d) | Reset password | New | `/reset-password` | ALS-010 | 1 | Built, needs email service | Passed with a local stand-in |
| [S03](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-S03-d) | Student dashboard | Changed | `/` | ALS-046 | 2 | Built | Passed |
| [S04](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-S04-d) | Subject resources | Changed | `/learning/:subject?tab=resources` | ALS-047 | 2 | Built | Passed |
| [S05](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-S05-d) | Lesson, video and PDF viewer | Changed | `/learning/:subject/:chapter/resource/:id` | ALS-038, ALS-047 | 2 | Built | Passed |
| [S06](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-S06-d) | My Bookmarks | New | `/bookmarks` | ALS-048 | 2 | Built | Passed |
| [S07](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-S07-d) | Learning progress and history | Changed | `/progress` | ALS-049 | 2 | Built | Passed |
| [S08](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-S08-d) | Quizzes, tests and exams | Changed | `/quizzes` | ALS-059 | 3 | Built | Passed |
| [S09](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-S09-d) | Exam instructions | New | `/exams/:id` | ALS-059 | 3 | Built | Passed |
| [S10](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-S10-d) | Exam in progress | New | `/exams/:id/attempt` | ALS-059 | 3 | Built | Passed |
| [S11](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-S11-d) | Exam: connection lost | New | `/exams/:id/attempt (state)` | ALS-059 | 3 | Built | Passed |
| [S12](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-S12-d) | Exam: check before submitting | New | `/exams/:id/attempt/review` | ALS-059 | 3 | Built | Passed |
| [S13](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-S13-d) | Exam result and review | Changed | `/attempts/:id/result` | ALS-061 | 3 | Built | Passed |
| [S14](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-S14-d) | AI Study Buddy: Ask Lumi | Changed | `/buddy` | ALS-065, ALS-066 | 4 | Built, needs AI key | Passed with a local stand-in |
| [S15](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-S15-d) | Ask Lumi: voice question | New | `/buddy (voice)` | ALS-067 | 4 | Built, needs speech service | Passed with a local stand-in |
| [S16](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-S16-d) | Ask Lumi: picture question | New | `/buddy (picture)` | ALS-068 | 4 | Built, needs AI key | Passed with a local stand-in |
| [S17](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-S17-d) | Ask Lumi: safety, limits and teacher help | New | `/buddy (states)` | ALS-069, ALS-070 | 4 | Built | Passed |
| [S18](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-S18-d) | Assignment submission | Changed | `/assignments/:id` | ALS-036, ALS-062 | 2 | Built | Passed |
| [S19](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-S19-d) | Live classes | Changed | `/live` | ALS-076, ALS-077, ALS-078 | 5 | Built | Passed |
| [S20](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-S20-d) | Notifications | Changed | `/notifications` | ALS-081 | 5 | Built | Passed |
| [S21](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-S21-d) | Notification preferences | Changed | `/profile/preferences` | ALS-081 | 5 | Built | Passed |
| [S22](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-S22-d) | Certificate with QR code | Changed | `/achievements?tab=certificates` | ALS-087 | 6 | Built | Passed |
| [S23](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-S23-d) | Practice from the question bank | New | `/practice` | ALS-057 | 3 | Built | Passed |
| [S24](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-S24-d) | Safe leaderboard | New | `/achievements?tab=leaderboard` | ALS-089 | 6 | Not started | Not started |
| [S25](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-S25-d) | Learning portfolio | New | `/portfolio` | ALS-088 | 6 | Not started | Not started |
| [S26](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-S26-d) | Interactive lesson player (SCORM) | New | `/learning/:subject/:chapter/interactive/:id` | ALS-039 | 2 | Not started | Not started |

### Public certificate check

| ID | Screen | Type | Route | Requirement | Stage | Build | Testing |
|---|---|---|---|---|---|---|---|
| [V01](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-V01-d) | Certificate check: valid | New | `/verify/:certificateId (public)` | ALS-087 | 6 | Built | Passed |
| [V02](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-V02-d) | Certificate check: not valid | New | `/verify/:certificateId (public)` | ALS-087 | 6 | Built | Passed |

### Parent Connect

| ID | Screen | Type | Route | Requirement | Stage | Build | Testing |
|---|---|---|---|---|---|---|---|
| [P01](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-P01-d) | Parent sign in | New | `parent site /login` | ALS-010 | 1 | Not started | Not started |
| [P02](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-P02-d) | Parent overview | New | `parent site /` | ALS-080 | 5 | Not started | Not started |
| [P03](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-P03-d) | Child’s learning progress | New | `parent site /learning` | ALS-080 | 5 | Not started | Not started |
| [P04](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-P04-d) | Child’s exams and assignments | New | `parent site /results` | ALS-080 | 5 | Not started | Not started |
| [P05](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-P05-d) | Child’s live-class activity | New | `parent site /live` | ALS-077, ALS-080 | 5 | Not started | Not started |
| [P06](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-P06-d) | Parent notifications | New | `parent site /notifications` | ALS-081 | 5 | Not started | Not started |
| [P07](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-P07-d) | Accept invitation and consent | New | `parent site /invite/:token` | ALS-015 | 1 | Not started | Not started |
| [P08](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-P08-d) | Child’s result in detail | New | `parent site /results/:id` | ALS-080 | 5 | Not started | Not started |
| [P09](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-P09-d) | Child’s achievements and reports | New | `parent site /achievements` | ALS-080, ALS-086 | 5 | Not started | Not started |
| [P10](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-P10-d) | Parent account, children and consent | New | `parent site /account` | ALS-017 | 6 | Not started | Not started |

### Payments

| ID | Screen | Type | Route | Requirement | Stage | Build | Testing |
|---|---|---|---|---|---|---|---|
| [F01](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-F01-d) | Choose a plan | New | `pay site /:token` | ALS-090 | 6 | Not started | Not started |
| [F02](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-F02-d) | Review and pay | New | `pay site /:token/checkout` | ALS-091 | 6 | Not started | Not started |
| [F03](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-F03-d) | Payment result and receipt | New | `pay site /orders/:id` | ALS-091, ALS-093 | 6 | Not started | Not started |
| [F04](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-F04-d) | Plan ending or ended | New | `/access` | ALS-090, ALS-092 | 6 | Not started | Not started |

### Teacher Portal

| ID | Screen | Type | Route | Requirement | Stage | Build | Testing |
|---|---|---|---|---|---|---|---|
| [T01](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-T01-d) | Content library: versions and approval | Changed | `teacher /library` | ALS-036, ALS-037 | 2 | Not started | Not started |
| [T02](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-T02-d) | Question bank | New | `teacher /questions` | ALS-055, ALS-056 | 3 | Built in this LMS at `/teach` | Passed |
| [T03](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-T03-d) | Question editor | New | `teacher /questions/:id` | ALS-055 | 3 | Built in this LMS at `/teach` | Passed |
| [T04](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-T04-d) | Exams and exam builder | New | `teacher /exams/:id/edit` | ALS-058 | 3 | Built in this LMS at `/teach` | Passed |
| [T05](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-T05-d) | Marking written answers | New | `teacher /exams/:id/marking` | ALS-060 | 3 | Built in this LMS at `/teach` | Passed |
| [T06](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-T06-d) | Exam results and analysis | New | `teacher /exams/:id/results` | ALS-061 | 3 | Built in this LMS at `/teach` | Passed |
| [T07](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-T07-d) | Assignment review | Changed | `teacher /assignments/:id` | ALS-062 | 3 | Built in this LMS at `/teach` | Passed |
| [T08](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-T08-d) | Lumi questions and escalations | New | `teacher /lumi` | ALS-070 | 4 | Built in this LMS at `/teach` | Passed |
| [T09](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-T09-d) | Live sessions | New | `teacher /live` | ALS-076, ALS-077, ALS-078 | 5 | Built in this LMS at `/teach` | Passed |
| [T10](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-T10-d) | AI Teacher Assistant | New | `teacher /assistant` | ALS-072 | 4 | Not started | Not started |
| [T11](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-T11-d) | Course builder | New | `teacher /courses/:id` | ALS-035 | 2 | Not started | Not started |

### School Admin Portal

| ID | Screen | Type | Route | Requirement | Stage | Build | Testing |
|---|---|---|---|---|---|---|---|
| [A00](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-A00-d) | Staff sign in with second step | New | `admin /login` | ALS-010, ALS-011 | 1 | Not started | Not started |
| [A01](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-A01-d) | School admin dashboard | New | `admin /` | ALS-020 | 1 | Not started | Not started |
| [A02](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-A02-d) | People and roles | New | `admin /people` | ALS-012, ALS-021 | 1 | Not started | Not started |
| [A03](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-A03-d) | Parent–child links | New | `admin /links` | ALS-015 | 1 | Not started | Not started |
| [A04](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-A04-d) | Classes and enrolment | New | `admin /classes` | ALS-030, ALS-031 | 1 | Not started | Not started |
| [A05](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-A05-d) | Content approval | New | `admin /approvals` | ALS-037 | 2 | Not started | Not started |
| [A06](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-A06-d) | AI controls and safety | New | `admin /ai` | ALS-069, ALS-071 | 4 | Not started | Not started |
| [A07](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-A07-d) | Notification delivery log | New | `admin /deliveries` | ALS-083 | 5 | Not started | Not started |
| [A08](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-A08-d) | Certificate records | New | `admin /certificates` | ALS-087 | 6 | Not started | Not started |
| [A09](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-A09-d) | Audit log | New | `admin /audit` | ALS-016 | 1 | Not started | Not started |
| [A10](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-A10-d) | School settings | New | `admin /settings` | ALS-020 | 1 | Not started | Not started |
| [A11](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-A11-d) | School subscription and invoices | New | `admin /subscription` | ALS-090, ALS-092, ALS-093 | 6 | Not started | Not started |
| [A12](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-A12-d) | Points, badges and award rules | New | `admin /rewards` | ALS-089 | 6 | Not started | Not started |
| [A13](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-A13-d) | School reports | New | `admin /reports` | ALS-086 | 6 | Not started | Not started |

### Super Admin Portal

| ID | Screen | Type | Route | Requirement | Stage | Build | Testing |
|---|---|---|---|---|---|---|---|
| [X01](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-X01-d) | Schools | New | `super /schools` | ALS-022 | 1 | Not started | Not started |
| [X02](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-X02-d) | Plans and payments | New | `super /billing` | ALS-090 | 6 | Not started | Not started |
| [X03](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-X03-d) | School setup and branding | New | `super /schools/:id/setup` | ALS-014 | 1 | Not started | Not started |
| [X04](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-X04-d) | Super Admin dashboard | New | `super /` | ALS-022 | 1 | Not started | Not started |
| [X05](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-X05-d) | Platform team and support access | New | `super /team` | ALS-023 | 1 | Not started | Not started |
| [X06](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-X06-d) | AI policy, limits and versions | New | `super /ai` | ALS-071 | 4 | Not started | Not started |
| [X07](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-X07-d) | Shared content and rights | New | `super /content` | ALS-022, ALS-037 | 1 | Not started | Not started |
| [X08](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-X08-d) | Reconciliation and refunds | New | `super /billing/reconcile` | ALS-094 | 6 | Not started | Not started |
| [X09](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-X09-d) | Platform audit log | New | `super /audit` | ALS-016 | 1 | Not started | Not started |

### Technical Operations Portal

| ID | Screen | Type | Route | Requirement | Stage | Build | Testing |
|---|---|---|---|---|---|---|---|
| [O01](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-O01-d) | System health | New | `ops /` | ALS-024, ALS-112 | 6 | Not started | Not started |
| [O02](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-O02-d) | Incidents and alerts | New | `ops /incidents` | ALS-024, ALS-112 | 6 | Not started | Not started |
| [O03](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-O03-d) | Background jobs | New | `ops /jobs` | ALS-024 | 6 | Not started | Not started |
| [O04](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-O04-d) | Connected services | New | `ops /integrations` | ALS-024 | 6 | Not started | Not started |
| [O05](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-O05-d) | Backups and restore tests | New | `ops /backups` | ALS-025, ALS-113 | 6 | Not started | Not started |
| [O06](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-O06-d) | Releases | New | `ops /releases` | ALS-025, ALS-111 | 6 | Not started | Not started |
| [O07](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-O07-d) | Security events | New | `ops /security` | ALS-025, ALS-114 | 6 | Not started | Not started |
| [O08](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-O08-d) | Performance and load tests | New | `ops /load-tests` | ALS-025, ALS-115 | 6 | Not started | Not started |

### Android and iOS apps

| ID | Screen | Type | Route | Requirement | Stage | Build | Testing |
|---|---|---|---|---|---|---|---|
| [M01](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-M01-a) | Find your school | New | `app: first open` | ALS-100 | 7 | Not started | Not started |
| [M02](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-M02-a) | App sign in | New | `app: sign in` | ALS-100 | 7 | Not started | Not started |
| [M03](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-M03-a) | Permission requests | New | `app: before first use` | ALS-100 | 7 | Not started | Not started |
| [M04](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-M04-a) | Student app home | New | `app: student home` | ALS-101 | 7 | Not started | Not started |
| [M05](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-M05-a) | Downloads | New | `app: downloads` | ALS-102 | 7 | Not started | Not started |
| [M06](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-M06-a) | Offline and sync | New | `app: offline` | ALS-102 | 7 | Not started | Not started |
| [M07](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-M07-a) | Exam in the app | New | `app: exam` | ALS-103 | 7 | Not started | Not started |
| [M08](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-M08-a) | Parent app home | New | `app: parent home` | ALS-106 | 7 | Not started | Not started |
| [M09](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-M09-a) | Teacher app home | New | `app: teacher home` | ALS-107 | 7 | Not started | Not started |
| [M10](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-M10-a) | Mark work in the app | New | `app: teacher marking` | ALS-107 | 7 | Not started | Not started |
| [M11](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-M11-a) | App settings and devices | New | `app: settings` | ALS-017, ALS-108 | 6 | Not started | Not started |
| [M12](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-M12-a) | Update needed or maintenance | New | `app: blocked states` | ALS-108 | 7 | Not started | Not started |

Existing screens not listed here keep their design and move from Local Storage to the API.

## 4. User workflows

The [workflow sheet](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-Workflows) shows 11 flows, each with what happens when something fails: sign in, learn and track progress, take an exam, question bank, Ask Lumi, assignments, link a parent, notifications, pay for a plan, use the app offline, and verify a certificate.

## 5. Architecture

```
Student web   Parent Connect   Teacher Portal   Admin, Super Admin and Ops   Android and iOS apps
       \             |               |                   |                      /
                 CloudFront + WAF, then a load balancer (AWS Mumbai)
                                        |
                  One API (TypeScript) on ECS Fargate, two zones
                                        |
       PostgreSQL      Redis      Private S3 files      SQS queues and workers
                                        |
       Outside services: AI, speech, live classes, email, SMS, push, payments
```

| Decision | Recommendation | Reason |
|---|---|---|
| Application | One modular API with separate workers | Simpler to build and run than microservices; modules can be split later |
| Web | Keep React, TypeScript and Vite | The existing LMS already uses them |
| API | TypeScript. Built with Express, not NestJS as first planned | One language across web and server, with less code for an API of this size |
| Apps | One Flutter code base | Android and iOS share screens, offline storage and tests |
| Schools | Shared database with row-level security | Lowest running cost; the database itself refuses cross-school reads |
| Teacher Portal | Existing project, connected to this API | No duplicate teacher application |
| Payments | Hosted gateway page on the web | Card data never reaches ALS |

**Effect on the current project:** the front end keeps its pages. After approval, `src/state.tsx` changes from Local Storage to API calls. The API, workers and app are new projects beside it.

### Database tables

| Group | Tables |
|---|---|
| Schools and people | tenants, users, students, parent_child_links, classes, enrolments, sessions, mfa_factors |
| Learning | subjects, chapters, learning_resources, resource_versions, resource_progress, bookmarks, learning_events, offline_licences |
| Exams | questions, question_versions, exams, exam_questions, exam_attempts, attempt_answers, exam_results, practice_sessions |
| Assignments | assignments, assignment_submissions, submission_files |
| AI | lesson_chunks, ai_conversations, ai_interactions, ai_escalations, ai_usage, ai_policies, prompt_versions |
| Live classes | live_sessions, live_activity, recordings |
| Notifications | notifications, notification_preferences, devices, notification_deliveries |
| Certificates and rewards | certificates, portfolio_items, points, badges, leaderboard_choices |
| Payments | plans, subscriptions, entitlements, orders, invoices, payments, refunds, gateway_events |
| Control | audit_log, consents, data_requests, support_access, incidents, releases, restore_tests |

All changes go through versioned migrations. Tables holding school data carry a `tenant_id`.

### Security

| Requirement | How it is met |
|---|---|
| School isolation | `tenant_id` plus PostgreSQL row-level security, so a missed check in code still returns nothing |
| No unauthorised student access | Role, class and parent-link checks on every request |
| Upload checks | Real file type, size limit, virus scan, private storage, short-lived links |
| Protected API | Input validation, rate limits, cross-site request protection |
| Secure sessions | HttpOnly cookies, not readable by page scripts; can be ended from the server |
| Protected AI | Server-side keys, configurable limits, safety checks, approved lessons only |
| No secrets in the browser | Keys live in server settings only |
| Child privacy | Least data collected, recordings deleted after conversion to text, retention periods, parent consent on record |

Compliance with India's data protection law for children needs review by the client's legal adviser.

### API by screen

| Screen | API |
|---|---|
| S01 | POST /auth/login, POST /auth/logout, GET /auth/me |
| S02 | POST /auth/reset-request, POST /auth/reset |
| S03 | GET /me/dashboard |
| S04 | GET /subjects/:id/resources, PUT /bookmarks/:resourceId |
| S05 | GET /resources/:id/access, POST /resources/:id/progress |
| S06 | GET /bookmarks, DELETE /bookmarks/:resourceId |
| S07 | GET /me/progress, GET /me/history |
| S08 | GET /exams, GET /me/attempts |
| S09 | GET /exams/:id, POST /exams/:id/attempts |
| S10 | GET /attempts/:id, PUT /attempts/:id/answers/:questionId |
| S11 | PUT /attempts/:id/answers (batch, idempotent), GET /attempts/:id/clock |
| S12 | POST /attempts/:id/submit (idempotency key) |
| S13 | GET /attempts/:id/result |
| S14 | POST /lumi/messages (streamed), GET /lumi/conversations |
| S15 | POST /lumi/transcribe, then POST /lumi/messages |
| S16 | POST /lumi/images, then POST /lumi/messages |
| S17 | POST /lumi/escalations, GET /lumi/escalations |
| S18 | POST /assignments/:id/files, POST /assignments/:id/submissions |
| S19 | GET /live-sessions, POST /live-sessions/:id/join, PUT /live-sessions/:id/reminder |
| S20 | GET /notifications, POST /notifications/read |
| S21 | GET and PUT /me/notification-preferences, POST /push/subscriptions |
| S22 | GET /me/certificates |
| S23 | GET /practice/options, POST /practice/sessions, POST /practice/:id/answers |
| S24 | GET /me/leaderboard, PUT /me/leaderboard-choice |
| S25 | GET and PUT /me/portfolio, POST /me/portfolio/export |
| S26 | GET /scorm/:id/launch, POST /scorm/:id/commit |
| V01 | GET /public/certificates/:id (rate limited) |
| V02 | GET /public/certificates/:id |
| P01 | POST /auth/login (parent), POST /auth/verify-code |
| P02 | GET /parent/children, GET /parent/children/:id/overview |
| P03 | GET /parent/children/:id/progress |
| P04 | GET /parent/children/:id/exams, GET /parent/children/:id/assignments |
| P05 | GET /parent/children/:id/live-activity |
| P06 | GET /notifications, PUT /me/notification-preferences |
| P07 | GET /invites/:token, POST /invites/:token/accept |
| P08 | GET /parent/children/:id/results/:resultId |
| P09 | GET /parent/children/:id/achievements, GET /parent/children/:id/reports |
| P10 | GET and PUT /me, GET /parent/links, POST /privacy-requests |
| F01 | GET /billing/offers/:token |
| F02 | POST /billing/orders, POST /webhooks/payments |
| F03 | GET /billing/orders/:id, GET /billing/invoices/:id |
| F04 | GET /me/access |
| T01 | POST /content, POST /content/:id/versions, POST /content/:id/submit |
| T02 | GET and POST /questions, POST /questions/import, POST /questions/:id/review |
| T03 | PUT /questions/:id, POST /questions/:id/submit |
| T04 | POST /exams, PUT /exams/:id, POST /exams/:id/publish |
| T05 | GET /exams/:id/marking, PUT /attempts/:id/marks, POST /exams/:id/release |
| T06 | GET /exams/:id/analysis |
| T07 | GET /assignments/:id/submissions, PUT /submissions/:id/mark |
| T08 | GET /teacher/escalations, POST /escalations/:id/reply |
| T09 | POST /live-sessions, POST /webhooks/live, POST /recordings/:id/approve |
| T10 | POST /assistant/drafts, POST /questions (as draft) |
| T11 | GET and PUT /courses/:id, POST /courses/:id/submit |
| A00 | POST /auth/login, POST /auth/mfa/verify |
| A01 | GET /admin/dashboard |
| A02 | GET and POST /admin/users, POST /admin/users/import |
| A03 | POST /admin/parent-links, DELETE /admin/parent-links/:id |
| A04 | GET and POST /admin/classes, POST /admin/enrolments, POST /admin/promotions |
| A05 | GET /admin/approvals, POST /content/:id/decision |
| A06 | GET and PUT /admin/ai-settings, GET /admin/ai-flags |
| A07 | GET /admin/deliveries, POST /admin/deliveries/:id/retry |
| A08 | GET and POST /admin/certificates, POST /admin/certificates/:id/revoke |
| A09 | GET /admin/audit |
| A10 | GET and PUT /admin/settings, GET /admin/integrations |
| A11 | GET /admin/subscription, POST /billing/orders |
| A12 | GET and PUT /admin/reward-rules |
| A13 | GET /admin/reports, POST /admin/report-exports |
| X01 | GET and POST /platform/tenants, PUT /platform/tenants/:id/status |
| X02 | GET /platform/invoices, POST /webhooks/payments, POST /platform/refunds |
| X03 | PUT /platform/tenants/:id, POST /platform/tenants/:id/domain-check |
| X04 | GET /platform/dashboard |
| X05 | GET and POST /platform/staff, POST /platform/support-access |
| X06 | GET and PUT /platform/ai-policy, POST /platform/ai-versions/:id/evaluate |
| X07 | GET and POST /platform/content, PUT /platform/content/:id/access |
| X08 | GET /platform/reconciliation, POST /platform/refunds, POST /platform/refunds/:id/approve |
| X09 | GET /platform/audit |
| O01 | GET /ops/health |
| O02 | GET and POST /ops/incidents |
| O03 | GET /ops/jobs, POST /ops/jobs/:id/retry |
| O04 | GET /ops/integrations, POST /ops/integrations/:id/test |
| O05 | GET /ops/backups, POST /ops/restore-tests |
| O06 | GET /ops/releases, POST /ops/releases/:id/approve, POST /ops/releases/:id/rollback |
| O07 | GET /ops/security |
| O08 | GET and POST /ops/load-tests |
| M01 | GET /public/tenants?search= |
| M02 | POST /auth/login (app), POST /auth/refresh |
| M03 | POST /push/devices |
| M04 | GET /me/dashboard |
| M05 | POST /resources/:id/download-licence, GET /me/downloads |
| M06 | POST /sync/progress (batch) |
| M07 | GET /attempts/:id, PUT /attempts/:id/answers/:questionId |
| M08 | GET /parent/children/:id/overview |
| M09 | GET /teacher/today |
| M10 | GET /submissions/:id, PUT /submissions/:id/mark |
| M11 | GET /me/devices, DELETE /me/devices/:id, POST /privacy-requests |
| M12 | GET /public/app-config |

## 6. Approval gates and build order

Development starts only after Gate 4.

| Gate | Who approves | What they need |
|---|---|---|
| 1. Technical assessment | Team leads | Requirement map, architecture and wireframes checked |
| 2. Estimation review | Project Head and Nexzware management | Effort, staffing, cost and risk checked |
| 3. Client proposal | Nexzware management | Formal quotation |
| 4. Project initiation | ISR Ventures, in writing | Scope, architecture, commercials, milestones and acceptance rules |

| Stage | What is built | Person-days | Done when |
|---|---|---|---|
| 0 | Discovery and final design | 325 | Scope, architecture, screens and acceptance rules are signed |
| 1 | Foundation | 610 | One school cannot read another school’s data in automated tests |
| 2 | Content and learning | 564 | Approved lessons and progress survive sign-out and a change of device |
| 3 | Question bank, assignments and exams | 381 | Reconnect, time-up and double-submit tests pass |
| 4 | AI: Ask Lumi and Teacher Assistant | 379 | Answers cite approved lessons; the agreed safety set passes |
| 5 | Live classes, Parent Connect and notifications | 305 | A parent sees only a linked child; failed messages retry and are logged |
| 6 | Payments, reports, certificates and rewards | 492 | Duplicate payment messages change nothing; every payment reconciles |
| 7 | Android and iOS apps | 493 | Both apps pass device tests and store review |
| 8 | Hardening, client testing and launch | 507 | Restore, rollback, load and security tests pass; the client signs off |
| | **Total** | **4,057** | |

Stages overlap where teams are free. The apps start once the learning API is stable. Person-days are not calendar days, and no delivery date is proposed.

A feature whose outside account is missing shows as "not connected". It will not show made-up results.

### Requirement map

**WS-01 Discovery, architecture and product analysis** (312 person-days)

| ID | Requirement | Feasibility | Wireframes |
|---|---|---|---|
| ALS-001 | Requirement IDs, ambiguities, assumptions and decision log | Yes | No screen of its own |
| ALS-002 | Architecture, data model, API contracts and quality targets | Yes | No screen of its own |
| ALS-003 | Final UI/UX design, prototype and usability check | Yes | No screen of its own |
| ALS-004 | Delivery management, reporting and change control | Yes | No screen of its own |

**WS-02 Identity, tenant and access control** (314 person-days)

| ID | Requirement | Feasibility | Wireframes |
|---|---|---|---|
| ALS-010 | Secure sign-in, sessions and password recovery | Yes | S01, S02, P01, A00 |
| ALS-011 | Second sign-in step for administrators | Yes | A00 |
| ALS-012 | Role-based access control | Yes | A02 |
| ALS-013 | Tenant isolation | Yes | No screen of its own |
| ALS-014 | School onboarding, branding and web address | Partial | X03 |
| ALS-015 | Parent and child linking with consent | Yes | A03, P07 |
| ALS-016 | Audit records | Yes | A09, X09 |
| ALS-017 | Child-data privacy: consent, copies, deletion and retention | Clarification Required | P10, M11 |

**WS-03 Platform admin and school admin portals** (270 person-days)

| ID | Requirement | Feasibility | Wireframes |
|---|---|---|---|
| ALS-020 | School Admin dashboard and settings | Yes | A01, A10 |
| ALS-021 | User management and bulk import | Yes | A02 |
| ALS-022 | Super Admin dashboard, schools and shared content | Yes | X01, X04, X07 |
| ALS-023 | Platform team and time-limited support access | Yes | X05 |
| ALS-024 | Technical Operations: health, incidents, jobs and connected services | Yes | O01, O02, O03, O04 |
| ALS-025 | Technical Operations: backups, releases, security and load results | Yes | O05, O06, O07, O08 |

**WS-04 Academic and curriculum model** (65 person-days)

| ID | Requirement | Feasibility | Wireframes |
|---|---|---|---|
| ALS-030 | Academic year, grades, classes, sections and subjects | Yes | A04 |
| ALS-031 | Enrolment and yearly promotion | Yes | A04 |

**WS-05 Course creator and content management** (233 person-days)

| ID | Requirement | Feasibility | Wireframes |
|---|---|---|---|
| ALS-035 | Course builder with chapters, lessons and sequence | Yes | T11 |
| ALS-036 | Safe upload, private storage and signed access | Yes | T01, S18 |
| ALS-037 | Versioning, approval, ownership, rights and access | Yes | T01, A05, X07 |
| ALS-038 | Video processing and streaming | Yes | S05 |
| ALS-039 | SCORM packages | Clarification Required | S26 |
| ALS-040 | Move existing lessons and questions into the database | Yes | No screen of its own |

**WS-06 Student and teacher learning experience** (335 person-days)

| ID | Requirement | Feasibility | Wireframes |
|---|---|---|---|
| ALS-045 | Connect the existing High School LMS to the shared API | Yes | No screen of its own |
| ALS-046 | Student dashboard | Yes | S03 |
| ALS-047 | Resource viewers, progress and completion rules | Yes | S04, S05 |
| ALS-048 | Bookmarks | Yes | S06 |
| ALS-049 | Learning progress and history | Yes | S07 |
| ALS-050 | Connect the existing Teacher Portal to the shared API | Yes | No screen of its own |
| ALS-051 | Accessibility and Tamil content display | Yes | No screen of its own |
| ALS-052 | Installable web app (PWA) | Yes | No screen of its own |

**WS-07 Question bank, assignments and native exams** (381 person-days)

| ID | Requirement | Feasibility | Wireframes |
|---|---|---|---|
| ALS-055 | Question bank with types, tags, versions and approval | Yes | T02, T03 |
| ALS-056 | Bulk question import | Yes | T02 |
| ALS-057 | Practice from the question bank | Yes | S23 |
| ALS-058 | Exam builder and scheduling | Yes | T04 |
| ALS-059 | Native exam delivery | Yes | S08, S09, S10, S11, S12 |
| ALS-060 | Automatic and manual marking, with release | Yes | T05 |
| ALS-061 | Results and exam analysis | Yes | S13, T06 |
| ALS-062 | Assignments with file submission and review | Yes | S18, T07 |

**WS-08 AI: Ask Lumi and Teacher Assistant** (379 person-days)

| ID | Requirement | Feasibility | Wireframes |
|---|---|---|---|
| ALS-065 | Answers grounded in approved lessons | Yes | S14 |
| ALS-066 | Ask Lumi text chat and history | Yes | S14 |
| ALS-067 | Voice questions | Partial | S15 |
| ALS-068 | Picture questions | Yes | S16 |
| ALS-069 | Child safety, abuse protection and wellbeing alerts | Partial | S17, A06 |
| ALS-070 | Teacher help when Lumi cannot answer | Yes | S17, T08 |
| ALS-071 | AI policy, configurable limits, retention and quality checks | Clarification Required | X06, A06 |
| ALS-072 | AI Teacher Assistant | Yes | T10 |

**WS-09 Live classes and recordings** (124 person-days)

| ID | Requirement | Feasibility | Wireframes |
|---|---|---|---|
| ALS-075 | Live-class provider choice and 10,000+ confirmation | Clarification Required | No screen of its own |
| ALS-076 | Live sessions: schedule, status, reminders and join | Partial | S19, T09 |
| ALS-077 | Join and leave records | Partial | S19, P05, T09 |
| ALS-078 | Approved recordings | Partial | S19, T09 |

**WS-10 Parent Connect, communication and notifications** (195 person-days)

| ID | Requirement | Feasibility | Wireframes |
|---|---|---|---|
| ALS-080 | Parent Connect: complete read-only view of the linked child | Yes | P02, P03, P04, P05, P08, P09 |
| ALS-081 | Notification events, templates and preferences | Yes | S20, S21, P06 |
| ALS-082 | Email, SMS and push channels | Partial | No screen of its own |
| ALS-083 | Delivery and retry log | Yes | A07 |
| ALS-084 | School announcements and messages | Clarification Required | No screen of its own |

**WS-11 Analytics, portfolio and gamification** (176 person-days)

| ID | Requirement | Feasibility | Wireframes |
|---|---|---|---|
| ALS-085 | Learning event model and reporting data | Yes | No screen of its own |
| ALS-086 | Progress reports for schools, teachers and parents | Yes | A13, P09 |
| ALS-087 | Certificates with QR verification | Yes | S22, V01, V02, A08 |
| ALS-088 | Learning portfolio | Yes | S25 |
| ALS-089 | Points, badges, streaks and safe leaderboard | Yes | S24, A12 |

**WS-12 Subscriptions and payments** (188 person-days)

| ID | Requirement | Feasibility | Wireframes |
|---|---|---|---|
| ALS-090 | Plans, subscriptions and access rules | Clarification Required | X02, A11, F01, F04 |
| ALS-091 | Payment gateway checkout | Partial | F02, F03 |
| ALS-092 | Renewals and failed payments | Clarification Required | F04, A11 |
| ALS-093 | Invoices and tax | Clarification Required | F03, A11 |
| ALS-094 | Reconciliation and refunds | Yes | X08 |

**WS-13 Mobile, QA, DevOps and operations** (1,084 person-days)

| ID | Requirement | Feasibility | Wireframes |
|---|---|---|---|
| ALS-100 | App foundation for Android and iOS | Yes | M01, M02, M03 |
| ALS-101 | Student learning in the app | Yes | M04 |
| ALS-102 | Offline downloads and progress sync | Partial | M05, M06 |
| ALS-103 | Assignments, practice and exams in the app | Yes | M07 |
| ALS-104 | Ask Lumi in the app | Yes | No screen of its own |
| ALS-105 | Live classes and push alerts in the app | Partial | No screen of its own |
| ALS-106 | Parent role in the app | Yes | M08 |
| ALS-107 | Teacher role in the app | Partial | M09, M10 |
| ALS-108 | Achievements, settings, privacy and app updates | Yes | M11, M12 |
| ALS-109 | Device testing and store release | Partial | No screen of its own |
| ALS-110 | AWS environments as code | Yes | No screen of its own |
| ALS-111 | Build, test, release and rollback pipeline | Yes | O06 |
| ALS-112 | Monitoring, logs and alerts | Yes | O01, O02 |
| ALS-113 | Backup, restore and disaster recovery | Clarification Required | O05 |
| ALS-114 | Security hardening and testing | Yes | O07 |
| ALS-115 | Performance and load testing | Clarification Required | O08 |
| ALS-116 | Regression tests for every role and school | Yes | No screen of its own |
| ALS-117 | Client testing (UAT) support and fixes | Yes | No screen of its own |
| ALS-118 | Production deployment and go-live | Yes | No screen of its own |
| ALS-119 | Documentation, training and handover | Yes | No screen of its own |
| ALS-120 | Post-launch warranty | Clarification Required | No screen of its own |

### Testing

- API and database tests for every endpoint, including permission and cross-school checks.
- Browser tests for each workflow, at phone, tablet and desktop sizes.
- Exam tests for autosave, lost connection, time-up and duplicate submission.
- Upload tests with wrong types, oversized files and a harmless virus test file.
- Payment tests with duplicate, late and forged gateway messages, refunds and daily matching.
- App tests on an agreed device list, including offline use and sync.
- A timed restore from backup, a release rollback, load tests and an outside security test before launch.
- AI tests with a fixed question set, rule-bypass attempts, and blocked microphone or camera.

## 7. Content dependency

122 of 132 chapters have no learning content. They are listed in [a separate file](ALS-PHASE1-CONTENT-DEPENDENCY.md). Content is not in the person-day estimate. No lesson will be generated or published without client approval.

## 8. Decisions for the client

- **Scale** (before gate 2): How many schools, students, teachers and parents in year 1 and year 3? What is the highest number online at once?
- **Live classes** (before gate 2): Does 10,000+ mean one webinar, or the total across sessions? Which provider, and who pays for the licence?
- **Payments** (before gate 2): Who pays: school, family or both? Which plans, prices, renewal, refund and tax rules? Which gateway?
- **App payments** (before gate 2): Can payment stay on the website, with no buying inside the apps?
- **Mobile** (before gate 2): Which oldest Android and iOS versions? Is one cross-platform code base acceptable? Is a limited teacher role enough?
- **Offline** (before gate 4): Which items may be downloaded, and for how long?
- **Ask Lumi** (before gate 4): What are the daily question limit, the chat retention period and the monthly budget?
- **AI safety** (before gate 4): Which providers are approved for children’s data? Who accepts the safety test results?
- **Content** (before gate 4): Who supplies and approves the 122 missing chapters, and by when? Is the chapter list the right syllabus?
- **SCORM** (before gate 2): Does ISR have SCORM packages? Which version?
- **Integrations** (before gate 2): Which school record, sign-in, message or payment systems must connect?
- **Other LMS projects** (before gate 2): Are the Primary and Higher Secondary LMS projects in the first release?
- **Branding** (before gate 4): What is the ALS domain? Are custom school domains needed? Who owns the store accounts?
- **Privacy** (before gate 4): What are the consent, retention, deletion and data-location rules? Who gives legal approval?
- **Operations** (before gate 2): Who owns the AWS account? What are the support hours, uptime target, RPO and RTO?
- **Communication** (before gate 4): May parents reply to school messages, or only receive them?
- **Acceptance** (before gate 4): Who signs off requirements, design, testing and release, and how fast do they reply?

The Lumi daily limit, chat retention and budget are settings in the [AI policy screen](https://claude.ai/artifact/EknA3pjhZYeizyHPqEuJwS#artboard-X06-d). Their starting values stay blank until the client approves them.

Two rules are proposals until approved: a second person approves every question, and completion means every PDF page opened, 90% of a video played, or every lesson section opened.

## 9. Not in Phase 1

AR/VR, Indian-language AI and voice, AI Content Creation Studio, advanced automation, avatars and reward redemption.

The Teacher Assistant only drafts questions, outlines and feedback for a teacher to check. It is not the Content Creation Studio.

The Primary and Higher Secondary LMS projects are separate options in the estimate, not part of the total.
