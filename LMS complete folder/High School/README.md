# ALS High School Learning Platform (Classes 9–10)

Student app and a small teacher area. React 18, TypeScript and Vite. **Frontend only**: there is no server, database or API. All data lives in the browser.

## Run it

You need Node 20 or newer.

1. `npm install`
2. `npm run dev`, then open the address Vite prints (usually http://localhost:5173)

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the app |
| `npm run build` | Checks the types and builds a static site into `dist/` |
| `npm run preview` | Serves the built site |
| `npm run typecheck` | Checks the types only |

The built `dist/` folder can be put on any static host. It uses relative paths and hash routes, so no server setup is needed.

## How the data works

- `src/api.ts` is the only place pages get data from. It passes each request to `src/mock/server.ts`, which answers it in the browser.
- `src/mock/seed.ts` creates a sample school the first time the app opens: students, teachers, lessons, exams, assignments, live classes, notifications and some progress.
- Changes are saved to **localStorage** (key `als-lms-data`). Uploaded PDFs, videos and assignment files are saved to **IndexedDB**.
- To start again with a fresh sample school, clear the site data in the browser (DevTools → Application → Clear site data).

## Sample accounts

The student dashboard opens as Kavin without a login. Teachers log in at `/#/teach`. Every password is `mango-river-kite`.

| Login | Who |
| --- | --- |
| LU10-045 | Kavin R., 10-A (opens by default) |
| LU10-046 | Divya S., 10-A |
| LU09-032 | Meera S., 9-B |
| T-PRIYA | Teacher: maths and science 10-A, maths 9-B. Receives wellbeing concerns |
| T-ARUN | Teacher: all 10-A subjects, all 9-B subjects except maths |

Questions and materials need a second teacher's approval, so write as one teacher and approve as the other.

## What works without outside services

- **Lumi (AI Study Buddy)** answers only from the approved lesson text and the four cards. Picture and voice questions say they are not connected.
- **Email** is not connected, so password reset links are off. A teacher can give a student a new password from Students.
- **Live classes** use a meeting link the teacher pastes (Zoom, Google Meet, Teams or Webex).

## Where things are

| Path | What it holds |
| --- | --- |
| `src/pages` | Student pages, login and the public certificate check |
| `src/teach` | Teacher area |
| `src/components`, `src/styles.css` | Layout, shared parts and all styling |
| `src/state.tsx` | The session and the student's data |
| `src/api.ts` | The single entry point for data |
| `src/mock` | The in-browser data layer, sample data and storage |
| `src/data` | Types, subjects and lesson content |

The `server/` folder is the old backend. The app no longer uses it, and it is not part of the build.
