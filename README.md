# CodeArena

**Real-time multiplayer coding battles, with AI-generated problems and AI code reviews.**

CodeArena is a web platform where players join a room with a short code and solve the same programming problem against the clock. When the host starts the battle, Google Gemini writes a fresh problem (or one is picked from the problem bank). Everyone codes in an in-browser Monaco editor. Submissions run in a sandbox (Judge0) against hidden test cases, and a live leaderboard updates for everyone over Socket.io. After the battle, players get an AI review of their code and their ELO rating goes up or down.

It was built as a **Web Technologies semester project**.

![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%209-47A248?logo=mongodb&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Socket.io](https://img.shields.io/badge/Socket.io-4-010101?logo=socketdotio&logoColor=white)
![Monaco Editor](https://img.shields.io/badge/Monaco-Editor-007ACC?logo=visualstudiocode&logoColor=white)
![Judge0](https://img.shields.io/badge/Judge0-sandbox-F05032)
![Google Gemini](https://img.shields.io/badge/Google-Gemini-8E75B2?logo=googlegemini&logoColor=white)
![JWT](https://img.shields.io/badge/Auth-JWT-000000?logo=jsonwebtokens&logoColor=white)

---

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Screenshots](#screenshots)
- [Getting started](#getting-started)
- [npm scripts](#npm-scripts)
- [Judge modes](#judge-modes)
- [Roles](#roles)
- [Project structure](#project-structure)
- [Future work](#future-work)
- [Author](#author)

---

## Features

The app is split into 12 modules.

| # | Module | What it does |
|---|--------|--------------|
| **M1** | Authentication & Authorization | Sign up and log in with JWT (valid for 7 days). Role-based access for Player, Host and Admin. Banned users are logged out at once, everywhere. |
| **M2** | User Profile & ELO Rating | Profile with stats, badges, rating history chart, match history and avatar upload. ELO is updated after every rated battle. Global leaderboard. |
| **M3** | Room / Lobby Management | Rooms with 6-character codes. Settings: difficulty, topic, language, time limit, max players, submit attempts and problem source. Live lobby, kick and allow back. |
| **M4** | AI Problem Generator | Gemini writes the statement, examples, a reference solution, hidden test inputs and starter code. Every problem is checked on the judge before use. A ready pool of AI problems, plus a bank of 30 hand-written problems as an instant fallback. |
| **M5** | Code Editor | Monaco editor (bundled locally) with language switching, starter code, and code saved locally and on the server as you type. |
| **M6** | Code Execution & Judge Engine | Runs code against examples (Run) or hidden tests (Submit) with CPU, memory and time limits. Verdicts: Accepted, Wrong Answer, Time Limit Exceeded, Runtime Error, Compile Error. Live "in queue / running" progress. |
| **M7** | Real-time Battle Engine | The server owns the clock: timer sync, auto-submit when time is up, early finish when everyone is done, recovery after a server restart. |
| **M8** | Live Leaderboard & Results | Ranking by tests passed, then time. Live status per player (coding, judging, accepted...). Final results with rating changes. |
| **M9** | AI Code Review | After each battle Gemini reviews every player's best submission: what is good, what is wrong, complexity, a better approach and a hint. Hidden tests are never revealed. Also available in practice. |
| **M10** | Practice Mode & Problem Bank | Solo practice on saved problems with filters and search. No timer, no attempt limit, no rating change. |
| **M11** | Teacher / Spectator Dashboard | Hosts watch any player's code live and export results to CSV or Excel. "My Rooms" history and class analytics: by topic and difficulty, weakest topics, trend over time. |
| **M12** | Admin Panel & Anti-cheat | Manage users (role, ban/unban) and problems (feature, delete). Tab-switch, window-blur and paste detection. Plagiarism check that compares every pair of submissions after a battle and flags pairs at 80% or more. Platform stats. |

**Supported languages:** JavaScript, Python, C++

---

## Tech stack

| Layer | Technology |
|-------|------------|
| Database | MongoDB with Mongoose |
| Backend | Node.js + Express 5 |
| Frontend | React 19 (Vite) + Tailwind CSS 4 + React Router 7 |
| Real-time | Socket.io |
| Code editor | Monaco Editor |
| Code execution | Judge0 API (sandboxed, remote) |
| AI | Google Gemini API |
| Auth | JWT (bcrypt password hashing) |
| Charts / UI | Recharts, lucide-react, framer-motion (landing page) |
| Export | exceljs (results as .xlsx) |

---

## Architecture

```mermaid
flowchart LR
    subgraph Browser["Browser (React + Vite)"]
        UI["Pages & HUD components"]
        ED["Monaco editor"]
        SC["Socket.io client"]
    end

    subgraph Server["Node.js server (Express 5)"]
        API["REST API /api/*"]
        WS["Socket.io server"]
        BE["Battle engine<br/>(timer, ranking, ELO)"]
        JQ["Judge client"]
        AI["AI services<br/>(problem generator, code reviewer)"]
        AC["Anti-cheat<br/>(activity log, plagiarism)"]
    end

    DB[("MongoDB")]
    J0["Judge0 sandbox"]
    GM["Google Gemini API"]

    UI -- "HTTP + JWT" --> API
    SC <-- "JWT handshake, live events" --> WS
    API --> BE
    WS --> BE
    BE --> JQ --> J0
    API --> AI --> GM
    AI --> JQ
    BE --> AC
    API --> DB
    BE --> DB
    AI --> DB
```

**How a battle flows**

1. A host creates a room. The server starts preparing a problem in the background (AI pool, a new AI problem, or the bank).
2. Players join with the room code, and the lobby updates live over Socket.io (`room:<CODE>` channel).
3. The host previews the problem and starts the battle. The server stores `startedAt` / `endsAt` and broadcasts `battle:started`.
4. Players Run and Submit. The server reserves an attempt, sends the code to Judge0, compares outputs with the hidden expected outputs, and broadcasts the new leaderboard (`battle:update`).
5. When time is up (or everyone is done), the server auto-submits drafts, ranks players, applies ELO and emits `battle:ended`.
6. In the background, AI reviews are queued and the plagiarism check runs.

**Security notes**

- Hidden test cases and reference solutions are never sent to the client. Only whitelisted problem fields are returned.
- User code never runs on the app server in production: it runs in Judge0's sandbox with CPU, memory, time and network limits.
- Secrets live in `server/.env`, which is not committed.

---

## Screenshots

> Placeholders: add the images to `docs/screenshots/`.

| Landing | Dashboard |
|---------|-----------|
| ![Landing page](docs/screenshots/landing.png) | ![Dashboard](docs/screenshots/dashboard.png) |

| Lobby | Battle arena |
|-------|--------------|
| ![Lobby](docs/screenshots/lobby.png) | ![Battle arena](docs/screenshots/battle-arena.png) |

| Host view | Results & AI review |
|-----------|---------------------|
| ![Host view](docs/screenshots/host-view.png) | ![Results](docs/screenshots/results.png) |

| Class analytics | Admin panel |
|-----------------|-------------|
| ![Class analytics](docs/screenshots/analytics.png) | ![Admin panel](docs/screenshots/admin-panel.png) |

---

## Getting started

### Prerequisites

- **Node.js 22 or newer** (and npm)
- **MongoDB**: a local instance or a MongoDB Atlas connection string
- A **Google Gemini API key** (from Google AI Studio) for AI problems and reviews
- A **Judge0** endpoint (for example via RapidAPI or a self-hosted instance), or local judge mode for development only (see [Judge modes](#judge-modes))

### 1. Clone

```bash
git clone https://github.com/Abdullah-naveed01/codearena.git
cd codearena
```

### 2. Server

```bash
cd server
npm install
cp .env.example .env   # then fill in your own values
npm run problems:seed  # optional: adds 30 hand-written problems to the bank
npm run dev            # http://localhost:5000
```

Settings in `server/.env` (names from `.env.example`; never commit real values):

| Key | Purpose |
|-----|---------|
| `PORT` | Port the server listens on (default 5000) |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret used to sign login tokens |
| `GEMINI_API_KEY` | Google Gemini API key |
| `CLIENT_URL` | URL of the client, for CORS and Socket.io |
| `JUDGE0_URL` | Judge0 API base URL |
| `JUDGE0_API_KEY` | Judge0 API key (if your Judge0 needs one) |

Optional settings the server also reads (all have defaults): `JUDGE_MODE`, `JUDGE0_FALLBACK_URL`, `JUDGE0_FALLBACK_API_KEY`, `JUDGE_MAX_WAIT_SECONDS`, `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL`, `PROBLEM_POOL_SIZE`, `PROBLEM_POOL_TOPICS`, `PROBLEM_POOL_REFILL_MINUTES`, `PROBLEM_POOL_DAILY_CALLS`, `LOCAL_PYTHON`, `LOCAL_GXX`.

Health check: `GET http://localhost:5000/api/health`

### 3. Client

In a second terminal:

```bash
cd client
npm install
npm run dev            # http://localhost:5173
```

Vite proxies `/api` to `http://localhost:5000`, so no client-side settings are needed in development.

---

## npm scripts

### Server (`server/`)

| Script | What it does |
|--------|--------------|
| `npm run dev` | Start the server with auto-restart (nodemon) |
| `npm start` | Start the server |
| `npm run make-admin -- <email>` | Give an existing account the Admin role |
| `npm run problems:seed` | Save the 30 built-in problems to the bank (safe to re-run) |
| `npm run problem:generate -- "<topic>" <easy\|medium\|hard>` | Generate one AI problem from the command line |
| `npm run problems:pool` | Show the ready pool of AI problems (`-- --fill N` makes up to N now) |
| `npm run judge:test` | Self-test of the judge (about 40 API requests) |
| `npm run ratings:recalculate` | Replay ended battles and fix ratings (dry run; add `-- --apply` to write) |
| `npm run plagiarism:check [-- CODE]` | Run the plagiarism check on old battles |
| `npm run review:regenerate -- <submissionId>` | Rewrite the AI review of one submission |

### Client (`client/`)

| Script | What it does |
|--------|--------------|
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Production build into `client/dist` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Lint with oxlint |

---

## Judge modes

Choose the runner with `JUDGE_MODE` in `server/.env`.

| Mode | Where code runs | Use it for |
|------|-----------------|------------|
| `judge0` (default) | Judge0's remote sandbox: 2 s CPU per test (plus a start-up allowance), 256 MB memory, no network | **Anything shared with other people** |
| `local` | Child processes on your own machine | **Development and demos on your own laptop only** |

> ⚠️ **`JUDGE_MODE=local` is NOT a sandbox.** It runs submitted code directly on the machine running the server. It does add protections: a fresh temp folder per run, an almost empty environment, Node's permission model, a Python audit hook, time and output limits. These only reduce the risk; they do not isolate the code. Never use local mode on a server that other people can reach. The server prints a large warning at start-up when local mode is on.

Local mode needs the language tools installed: Node.js, Python 3 (`LOCAL_PYTHON` to point at it), and g++ for C++ (`LOCAL_GXX`; on Windows, for example MSYS2 `mingw-w64-ucrt-x86_64-gcc`).

Judge0 reliability: an optional backup Judge0 (`JUDGE0_FALLBACK_URL`) is tried automatically when the main one fails. Each try waits at most `JUDGE_MAX_WAIT_SECONDS`.

---

## Roles

| Role | Can do |
|------|--------|
| **Player** | Join rooms with a code, compete in battles, practice, see their own AI reviews, profile and ELO rating |
| **Host** (teacher) | Everything a player can, plus create and configure rooms, preview and start battles, end them early, kick / allow back, watch players' code live, export results, see My Rooms and class analytics, and see anti-cheat reports for their rooms |
| **Admin** | Manage users (role, ban/unban), manage problems (feature, delete), review plagiarism and activity reports, see platform stats, open any battle read-only. Admins do not play. |

Sign-up can only create **Player** or **Host** accounts. To make an admin, sign up normally, then run:

```bash
cd server
npm run make-admin -- someone@example.com
```

---

## Project structure

```
codearena/
├── client/                     # React + Vite front end
│   ├── index.html
│   └── src/
│       ├── api/                # axios instance (adds the JWT)
│       ├── components/
│       │   ├── admin/          # admin panel tabs and dialogs
│       │   ├── analytics/      # class analytics charts
│       │   ├── auth/           # login / signup layout
│       │   ├── battle/         # arena, leaderboard, host view parts
│       │   ├── common/         # shared bits (avatar, protected route...)
│       │   ├── hud/            # design system: GlassPanel, GlowButton, Modal...
│       │   ├── landing/        # public landing page sections
│       │   ├── profile/        # stats, badges, rating chart, history
│       │   ├── review/         # AI review dialog and cells
│       │   ├── rooms/          # lobby parts
│       │   └── shell/          # app shell: sidebar, top bar, status strip
│       ├── constants/  context/  editor/  hooks/  socket/  utils/
│       ├── pages/              # one file per route
│       ├── App.jsx             # routes
│       └── index.css           # Tailwind theme (HUD tokens)
├── server/                     # Express + Socket.io back end
│   ├── .env.example
│   └── src/
│       ├── config/             # settings from .env
│       ├── controllers/        # request handlers
│       ├── middleware/         # auth, roles, errors
│       ├── models/             # Mongoose models
│       ├── problems/           # problem loading + seed problem bank
│       ├── routes/             # REST routes under /api
│       ├── scripts/            # npm run ... command-line tools
│       ├── services/
│       │   ├── ai/             # Gemini client, problem generator, code reviewer
│       │   ├── analytics/      # class analytics
│       │   ├── anticheat/      # activity log, plagiarism
│       │   ├── battle/         # battle engine, scoring / ELO, export
│       │   ├── judge/          # Judge0 + local runners, verdicts
│       │   ├── practice/  problems/  profile/
│       ├── sockets/            # Socket.io handlers
│       ├── utils/
│       ├── app.js              # Express app
│       └── index.js            # HTTP + Socket.io start-up
└── CLAUDE.md                   # detailed project notes
```

---

## Future work

- **Google OAuth login:** planned in the original design, not built yet (login is email + password with JWT).
- **Guest access:** join a room without an account (unrated games).
- **Docker-based judge:** a self-hosted, container-sandboxed runner as an alternative to the Judge0 API.
- **More languages** beyond JavaScript, Python and C++.
- **Connection status** for the live socket in the app's status strip.
- **A 404 page** (unknown URLs currently redirect to the home page).
- **Automated tests** (unit tests for scoring/ELO and plagiarism; end-to-end battle tests).
- **Deployment guide** (hosting the server, MongoDB Atlas, environment setup).
- **Team battles and tournaments** (brackets across several rounds).

---

## Author

**Abdullah Naveed**
