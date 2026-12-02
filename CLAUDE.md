# CodeArena

A real-time multiplayer coding battle platform. Built as a **Web Technologies semester project**.

## Concept

1. A user creates a **room** or joins one with a **room code**.
2. When the host starts the battle, **AI (Google Gemini) generates a coding problem**.
3. All players solve the same problem live in an in-browser **Monaco code editor** with a **timer**.
4. Submitted code runs safely in a **Docker container** against **hidden test cases**.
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
| Code execution   | Docker (sandboxed containers)       |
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
| M6  | Code Execution & Judge Engine       | Docker sandbox, resource and time limits, run against hidden tests, verdicts |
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

- Battle start (M5, done): the host calls `POST /api/rooms/:code/start` (needs at least one player). It sets `status: live`, `startedAt` and `endsAt` (startedAt + time limit) and emits `battle:started { code }` to `room:<CODE>`. Players then move to `/rooms/:code/battle`; the host stays in the lobby, which shows a "battle in progress" banner. `toPublic()` includes `serverTime` so `CountdownTimer` can correct for client clock skew.
- Battle Arena (`client/src/pages/battle/BattleArena.jsx`, lazy-loaded): problem panel + Monaco editor (bundled locally via `client/src/editor/monacoSetup.js`, no CDN). The problem is still the hardcoded `SAMPLE_PROBLEM` (`client/src/constants/sampleProblem.js`, stdin/stdout style with starter code per language) until M4. Code and the chosen language are saved in localStorage per room + user + language (`utils/codeStorage.js`). Run/Submit are disabled until M6. When time runs out the editor becomes read-only; ending the battle on the server is M7.

## Build Order (approved)

M1 → M3 → M5 → M6 → M7 → M8 (core battle loop), then M4, M9, M2, then M10–M12.

## Working Notes

- This is a student project: favor clear, readable, well-structured code that is easy to explain in a viva or demo.
- Never run untrusted user code outside Docker. Always apply CPU, memory, time, and network limits.
- Keep secrets (Gemini API key, JWT secret, Google OAuth credentials, MongoDB URI) in `.env` files. Never commit them.
- Hidden test cases must never be sent to the client.
