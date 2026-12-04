# CodeArena

A real-time multiplayer coding battle platform. Built as a **Web Technologies semester project**.

## Concept

1. A user creates a **room** or joins one with a **room code**.
2. When the host starts the battle, **AI (Google Gemini) generates a coding problem**.
3. All players solve the same problem live in an in-browser **Monaco code editor** with a **timer**.
4. Submitted code runs safely in a sandbox (the **Judge0 API**) against **hidden test cases**.
5. A **live leaderboard** updates for everyone in real time (Socket.io).
6. After the battle, **AI reviews each player's code**, and players' **ELO ratings** go up or down.

## User Roles

- **Admin**: manages the platform, users, and problems, and reviews anti-cheat flags.
- **Host / Teacher**: creates and configures rooms, starts battles, spectates and monitors players.
- **Player / Student**: joins rooms, competes, has a profile and an ELO rating.
- **Guest**: limited access (for example, joins a room without an account). Guest games do not change ELO.

## Tech Stack

| Layer            | Technology                          |
|------------------|-------------------------------------|
| Database         | MongoDB (Mongoose)                  |
| Backend          | Node.js + Express.js                |
| Frontend         | React (Vite) + Tailwind CSS         |
| Real-time        | Socket.io                           |
| Code editor      | Monaco Editor                       |
| Code execution   | Judge0 API (sandboxed, remote)      |
| AI               | Google Gemini API                   |
| Auth             | JWT + Google OAuth login            |

**Supported languages:** JavaScript, Python, C++

## Modules

| #   | Module                              | Key points |
|-----|-------------------------------------|------------|
| M1  | Authentication & Authorization      | JWT, Google login, role-based access (Admin/Host/Player/Guest) |
| M2  | User Profile & ELO Rating           | Profile, stats, match history, ELO calculation after battles |
| M3  | Room / Lobby Management             | Room codes, room settings (difficulty, language, time limit, max players), lobby |
| M4  | AI Problem Generator                | Gemini generates the problem statement, examples, and hidden test cases |
| M5  | Code Editor                         | Monaco, language switching, starter code |
| M6  | Code Execution & Judge Engine       | Judge0 sandbox, resource and time limits, run against hidden tests, verdicts |
| M7  | Real-time Battle Engine             | Socket.io: battle start/end, timer sync, submission events |
| M8  | Live Leaderboard & Results          | Real-time ranking, final results screen |
| M9  | AI Code Review                      | Gemini reviews each player's submission after the battle |
| M10 | Practice Mode & Problem Bank        | Solo practice on stored problems |
| M11 | Teacher / Spectator Dashboard       | Watch players' progress live, monitor the class |
| M12 | Admin Panel & Anti-cheat            | User/problem management; tab-switch and copy-paste detection, plagiarism detection |

## Project Layout & Commands

- Language: **JavaScript (ES modules)** everywhere, no TypeScript.
- `client/`: React + Vite + Tailwind v4 (`@tailwindcss/vite` plugin) + React Router. Vite proxies `/api` to `http://localhost:5000`.
- `server/`: Express 5 + Mongoose + Socket.io. `src/app.js` sets up Express, `src/index.js` starts HTTP + Socket.io. Settings come from `server/.env` (template: `.env.example`).
- Run the server: `cd server && npm run dev` (port 5000). Run the client: `cd client && npm run dev` (port 5173).
- Health check: `GET /api/health`.
- Server errors: throw `new AppError(status, message, fieldErrors?)` (`server/src/utils/AppError.js`). `middleware/errorHandler.js` returns `{ message, errors? }`. Express 5 forwards async errors on its own, so there is no try/catch boilerplate.
- Auth (M1, done): JWT in `Authorization: Bearer <token>`, valid for 7 days. `protect` reloads the user from the DB on every request; restrict by role with `requireRole('admin', ...)`. Signup can only create `player` or `host`. Admins are made with `npm run make-admin -- <email>` (in `server/`).
- Client auth: the token is stored in localStorage (`codearena_token`) and the axios instance in `client/src/api/client.js` attaches it to every request. `useAuth()` gives `{ user, loading, login, register, logout }`. Wrap protected routes in `<ProtectedRoute roles={[...]} />`.

- Rooms (M3, done): a `Room` has a 6-character `code` with no 0/O/1/I/L, plus `host`, `settings`, `players`, `kickedPlayers` and `status` (waiting/live/ended). The host is not in `players` and does not count toward `maxPlayers`. REST endpoints at `/api/rooms` handle create, join, leave and kick. When the host leaves, the room closes (`status: ended`).
- Sockets: clients connect with `io({ auth: { token } })` and the server checks the JWT (`sockets/index.js`). Each socket joins `user:<id>`, and lobby sockets also join `room:<CODE>`. REST controllers change the data, then broadcast with `emitLobbyUpdate(io, code)`; they get `io` from `req.app.get('io')`. Events: `lobby:subscribe`/`lobby:unsubscribe` (client → server) and `lobby:update`/`lobby:kicked`/`lobby:closed`/`lobby:error` (server → client). On the client, use the shared socket from `getSocket()` in `client/src/socket/socket.js`.

- Battle start (M5, done): the host calls `POST /api/rooms/:code/start` (needs at least one player). It sets `status: live`, `startedAt` and `endsAt` (startedAt + time limit) and emits `battle:started { code }` to `room:<CODE>`. Players then move to `/rooms/:code/battle`; the host moves to the host view `/rooms/:code/host`. During a battle neither players nor the host can leave the room (the host ends the battle instead).
- Battle Arena (`client/src/pages/battle/BattleArena.jsx`, lazy-loaded): problem panel + Monaco editor (bundled locally via `client/src/editor/monacoSetup.js`, no CDN). The arena loads the problem from `GET /api/rooms/:code/problem`. Code and the chosen language are saved in localStorage per room + user + language (`utils/codeStorage.js`). The editor also sends its code to the server (`battle:code`, 1.5 s after typing stops, and at once when the timer hits zero). On load the code comes from localStorage first, then the server draft (`GET /api/rooms/:code/battle` → `draft`), then the starter code. When time runs out the editor becomes read-only.
- Battle engine (M7, `server/src/services/battle/battleEngine.js`): starting a battle creates a `Battle` document (`models/Battle.js`, one per room, `code` = room code) with one participant per player: best submission (`bestPassed`, `bestVerdict`, `bestAt`), submission count, latest code `draft` (never sent to other users) and, at the end, `rank` and `ratingBefore/After/Change`. Battle status: `live` → `finishing` → `ended`. Every Submit is saved as a `Submission` (`auto: true` for auto-submits).
  - The server owns the clock: `startedAt`/`endsAt` are in MongoDB, a server timer fires at `endsAt` + 3 s grace (`GRACE_PERIOD_MS`), and `battle:timer { code, endsAt, serverTime }` is broadcast every 15 s. Clients compute a clock offset from `serverTime` (`utils/clock.js`). `resumeBattles()` re-schedules timers after a server restart.
  - `finishBattle`: mark `finishing` → wait for submissions being judged → auto-submit each player's draft (skipped if empty, unchanged starter code, or identical to their last submission) → rank + ELO → save → room `ended` → emit `battle:ended`. Ratings are only applied by whoever actually sets status `ended`, so they never change twice.
  - Everyone done: `endIfEveryoneDone()` runs after every judged submission and after a kick. When every remaining player is done (`isDone`), it sets `endsAt` = now, `endReason: 'all_finished'`, and calls `finishBattle` at once (no grace period).
  - Host: `POST /api/rooms/:code/end` ends early (sets `endsAt` = now, same grace + auto-submit). Kicking during a live battle also removes the player from the battle (no results, no rating change).
  - Sockets (`sockets/battle.js`, same channel `room:<CODE>` as the lobby): `battle:join` (also re-sent on every reconnect: that is how players rejoin), `battle:leave`, `battle:code`; server sends `battle:update { battle }`, `battle:timer`, `battle:ended`, `battle:error`. Client side: `hooks/useBattle.js` (arena + host view) handles all of it and opens the results page when the battle ends.
  - Player status in the leaderboard: `coding` / `judging` / `submitted` / `out_of_attempts` / `accepted`, plus `online`.
  - Submit attempts: room setting `maxAttempts` (1-10, default 3), copied to `battle.maxAttempts` at the start. `participants.submissions` = attempts used (`attempts` in the public leaderboard). `takeAttempt()` reserves one with a single atomic update (only if attempts are left and not yet accepted) before judging; it is given back if Judge0 itself fails. Run is free, but Run and Submit are refused once a player is done (`isDone`: accepted or out of attempts). Auto-submit at the end also uses an attempt and skips players who are done. The arena locks the editor when done and shows the "Solved!" / "No attempts left" panel with a large leaderboard.
- Leaderboard & results (M8): ranking and ELO are pure functions in `services/battle/scoring.js`. Rank: most tests passed, then earliest `bestAt` (time ignored at 0 passed); exact ties share a rank (1, 2, 2, 4). ELO: every pair of players is a 1-vs-1 game (win 1, tie 0.5, loss 0), K = 32, divided by the number of opponents; ratings start at 1200; a solo player gets ±0, and a battle where nobody submitted anything is unrated (everyone ±0, `isRatedBattle`). A win is an outright #1 against others (`isWin`); a shared #1 is a draw. `npm run ratings:recalculate` (in `server/`) replays every ended battle with the current rules and fixes stored ratings (dry run; add `-- --apply` to write). `toPublicBattle()` builds the leaderboard (fields picked one by one). Pages: `components/battle/Leaderboard.jsx` (arena sidebar), `pages/battle/HostView.jsx`, `pages/battle/Results.jsx` (`/rooms/:code/results`). `GET /api/battles/mine` gives the dashboard a battle to rejoin and the last 10 results with rating changes. `useAuth().refreshUser()` reloads the user (rating) from the server.
- Profiles & rating (M2): `/profile/:userId` (`pages/profile/Profile.jsx`, lazy-loaded because of Recharts) and `/leaderboard` (`pages/GlobalLeaderboard.jsx`), both in the navbar. API in `routes/user.routes.js`: `GET /api/users/:id` (user, `isMe`, stats, badges, `ratingHistory`), `GET /api/users/:id/battles?page=` (history, 10 per page, newest first), `GET /api/users/leaderboard` (players + hosts who played, by rating, shared ranks; players with 0 battles come last with `rank: null`, shown as "Unrated" behind a "Show unrated players" toggle), `PATCH /api/users/me` (`name`, `avatarColor`, `avatarImage` data URL or `removeAvatarImage`), `GET /api/users/:id/avatar` (public, so `<img>` works).
  - Privacy: `user.toProfile()` (no email) for anything about other users; `user.toPublic()` (= profile + email) only for your own account (`/auth/me`, own profile).
  - Avatar: initials on a colour (`avatarColor`, one of `AVATAR_COLORS`; null = picked from the id) or an uploaded picture. The browser crops/resizes it to 128x128 JPEG (`utils/image.js`); the server accepts PNG/JPEG/WebP only, checks the file's first bytes, max 100 KB, stores it in `user.avatarImage` (`select: false`) and serves it with `nosniff`. `avatarUrl` has `?v=<avatarUpdatedAt>` so a new picture is never cached. Component: `components/common/Avatar.jsx`.
  - Stats and badges: pure functions in `services/profile/profileStats.js`, computed from ended battles and the user's submissions. A win = an outright #1 (not shared) in a battle with at least 2 players. Accuracy = accepted submits / all submits (auto-submits included). Badges: First Win, 5/10 Battles, First-Try Accepted (first Submit in a battle accepted), Speed Demon (accepted < 2 min after the start), 1300 Rating (best rating), Polyglot (accepted in all 3 languages).
  - Ended battles' results (`GET /api/rooms/:code/battle`) are open to every logged-in user, so history rows and names link to them; running battles stay limited to the room. Player names link to profiles (in the live leaderboard and host view they open in a new tab).
- Practice Mode & Problem Bank (M10): `/practice` (`pages/practice/PracticeList.jsx`: every problem with a Solved tick; difficulty, topic and solved/unsolved filters plus search, all in the browser) and `/practice/:problemId` (`pages/practice/PracticeArena.jsx`, lazy: same editor, `ProblemPanel` and `ResultPanel` as battles; no timer, no attempt limit, no rating change; code saved in localStorage under `practice-<problemId>`). API `routes/practice.routes.js`: `GET /api/practice/problems`, `GET /api/practice/problems/:id` (public problem, `solved`, last 10 practice submits), `POST .../:id/run`, `POST .../:id/submit`.
  - Practice submits are saved in `PracticeSubmission` (`models/PracticeSubmission.js`), never in `Submission` (battles). "Solved" = accepted in practice. Profiles show practice progress by difficulty (`services/practice/practiceProgress.js`); battle stats (accuracy etc.) only use battle submissions.
  - Fairness: a problem used by a live room (`room.problem`) or previewed for a waiting room created in the last 24 h (`room.previewProblem`) is hidden from practice and returns 409 ("in use in a battle right now"), so nobody can probe a running battle's hidden tests with unlimited submits. An unknown or invalid id returns 404 ("Problem not found"); the arena shows both with a Back button.
  - List: the whole row is clickable and the title is a real `Link`. The list preloads the lazy arena (`loadPracticeArena.js`) so the first click opens fast.
  - Arena: top bar (Back, title, difficulty, topic, ✓ Solved), left tabs "Problem" (`ProblemPanel showHeader={false}`) and "My Submissions" (last 10, with code; clicking one loads it into the editor), Reset/Run/Submit, result panel. On Accepted: a "Solved!" banner with "Next Unsolved Problem" (`GET /api/practice/problems/:id/next` → `{ next }`: same difficulty first, then any unsolved, else null) and "Back to Practice". `toPublicProblem` includes `topic`.
  - `utils/codeRequest.js`: `readCode(body, allowedLanguages)` and `oneAtATime(userId, job)` (one judge job per user across battles and practice), used by both judge controllers.
- Problems (M4): stored in the `problems` collection (`models/Problem.js`): statement, 2 `examples`, `hiddenTests` and `referenceSolution` (both `select: false`), `starterCode` per language, `source` (ai/builtin). `problems/index.js`: `getProblemById` (cached in memory, includes hidden tests), async `getProblemForRoom(room)` (uses `room.problem`; rooms without one fall back to `SAMPLE_PROBLEM`), `ensureSampleProblem()` (saves the sample as a `builtin` problem). Only `toPublicProblem()` output may go to the client: it lists safe fields one by one, so hidden tests and the reference solution never leak.
- AI Problem Generator (M4): generation starts in the background when a room is created (`startGeneration` in `room.controller.js`, one running job per room code), and the result is saved in `room.previewProblem` (+ `room.previewNotice` when the AI failed and a saved problem was used). The host's "Start Battle" opens a preview (`components/battle/ProblemPreviewModal.jsx`): `POST /api/rooms/:code/problem/preview { regenerate? }` (host only) returns the ready problem, waits for the running job, or (with `regenerate: true`) makes a new one. It returns the public problem, `hiddenTestCount`, `generated` and a `notice`. "Use this problem" calls `POST /api/rooms/:code/start { problemId }`, which must equal `previewProblem` and copies it to `room.problem`.
  - `services/ai/gemini.js`: Gemini REST client (`generateJson(prompt, schema)` → `{ data, model, seconds }`, structured JSON output, thinking set low, 120 s timeout). Settings: `GEMINI_API_KEY`, `GEMINI_MODEL` (default `gemini-3.6-flash`: fast; the newest `gemini-flash-latest` was overloaded and timed out), `GEMINI_FALLBACK_MODEL` (comma-separated, default `gemini-flash-lite-latest,gemini-3.1-flash-lite`). On 503 (overloaded) or 429 (quota) the next model is asked at once. Free keys get about 20 requests per model per day: a model whose daily quota is used up is skipped until Google's retry time.
  - `services/ai/problemGenerator.js`: `generateProblem({ topic, difficulty, createdBy })`: Gemini writes the statement, a Python reference solution (before the examples, so they agree more often), 2 examples, hidden test inputs and starter code. `checkGeneratedProblem` checks the JSON (2 examples, at least 10 distinct hidden inputs, max 16). `buildHiddenTests` runs the reference and the starter code on Judge0 at the same time (`runProgram` in `judge.js`): expected outputs come from the reference, its example outputs must match the AI's, and the answers may not all be the same. Starter code that does not run is replaced by `DEFAULT_STARTER_CODE`. A rejected problem is sent back to the AI with the reason to be repaired (max 3 tries; no retry for a missing/refused key, daily quota, or a Judge0 outage; a 10 s wait when every model is busy), then it falls back (`pickSavedProblem`: same topic + difficulty, then same difficulty, then the built-in sample). Each try's Gemini and Judge0 time is logged. Every generated problem is saved.
  - CLI: `npm run problem:generate -- "<topic>" <easy|medium|hard>` (in `server/`).
- Seed problem bank: `npm run problems:seed` (in `server/`, no AI) saves 30 hand-written classic problems from `problems/seed/` (`easy.js` 13, `medium.js` 10, `hard.js` 7; 11 topics; test inputs built with a seeded random generator in `helpers.js`). Each goes through `checkGeneratedProblem` (with `maxInputLength` raised to 1 MB for the large n = 10^5 tests that make O(n^2) solutions time out) and `buildHiddenTests` (Python reference on Judge0 → expected outputs, must match the examples; starter code must run, otherwise the problem fails). Saved as `source: 'builtin'` with a `seed-...` slug. Safe to re-run: a problem whose slug or title (ignoring case/punctuation) is already saved is skipped, and saving is an upsert by slug.
- Judge (M6): `POST /api/rooms/:code/run` (examples only, shows output) and `POST /api/rooms/:code/submit` (examples + hidden tests, one verdict + passed/total) take `{ language, code }`. Only players of a live room, before `endsAt` + 3 s, one job per user at a time. Verdict codes: `accepted`, `wrong_answer`, `time_limit_exceeded`, `runtime_error`, `compile_error`. For a failed hidden test only its number and verdict are returned (no input, output or stderr).
  - Code runs on the Judge0 API (user decision: no Docker on the dev machine). All Judge0 code is in `services/judge/judge0.js`, which exports `runTests(language, code, inputs, limits)` → `{ compileError, tests: [{ status: 'ok' | 'time_limit' | 'runtime_error', stdout, stderr, timeMs, message }] }`. `judge.js` imports it in one line and does verdicts + output comparison itself (expected outputs are never sent to Judge0). To switch runner (e.g. Docker), add a file with the same `runTests` and change that import.
  - judge0.js sends the tests in batches (max 20 tests and about 1 MB of base64 stdin per request, so big n = 10^5 tests do not time out while uploading; batches run in parallel, and a request's timeout grows by 15 s per MB), then polls until done. Limits: 2 s CPU per test **plus a 2 s start-up allowance** (Judge0 counts Node/Python start-up, about 1.5 s on its servers), 256 MB memory, no network. Language ids: JS 102 (Node 22), Python 109 (3.13), C++ 105 (GCC 14).
  - Settings in `server/.env`: `JUDGE0_URL` (default `https://judge0-ce.p.rapidapi.com`) and `JUDGE0_API_KEY`. A rapidapi.com URL sends `X-RapidAPI-Key`/`X-RapidAPI-Host`; any other URL sends the key as `X-Auth-Token`. `https://ce.judge0.com` works without a key (development only, sometimes slow or unreachable). Self-test: `npm run judge:test` in `server/` (about 40 API requests).

## Build Order (approved)

M1 → M3 → M5 → M6 → M7 → M8 (core battle loop), then M4, M9, M2, then M10–M12.

## Working Notes

- This is a student project: favor clear, readable, well-structured code that is easy to explain in a viva or demo.
- Never run untrusted user code on our own server: it runs in Judge0's sandbox (or Docker containers, if we switch). Always apply CPU, memory, time, and network limits.
- Keep secrets (Gemini API key, JWT secret, Google OAuth credentials, MongoDB URI) in `.env` files. Never commit them.
- Hidden test cases must never be sent to the client.
