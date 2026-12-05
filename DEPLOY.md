# Deploying CodeArena (free tier)

- **Database:** MongoDB Atlas (free M0 cluster)
- **Server:** Render free web service, Docker runtime (`server/Dockerfile`)
- **Client:** Vercel (`client/`). Vercel forwards `/api` and `/socket.io` to Render (`client/vercel.json`), so the browser only ever talks to the Vercel URL.

Deploy in this order: **Atlas → Render → Vercel → back to Render** (set `CLIENT_URL`).

> Never paste real secret values into files in this repo, into issues, or into screenshots. Enter them only in the Render dashboard.

---

## 1. MongoDB Atlas

1. Create a free **M0** cluster at https://cloud.mongodb.com.
2. **Database Access** → *Add New Database User*: username + password, role *Read and write to any database*.
3. **Network Access** → *Add IP Address* → **Allow access from anywhere** (`0.0.0.0/0`).
   Render's free services have no fixed outgoing IP, so Atlas has to accept any address. The database user's password is what protects it, so use a long random one.
4. **Connect** → *Drivers* → copy the connection string (`mongodb+srv://...`). Put in the password and a database name (for example `/codearena`). This becomes `MONGO_URI` on Render.

---

## 2. Render (server)

1. Push the repo to GitHub.
2. Render dashboard → **New** → **Web Service** → connect the GitHub repo.
3. Settings:

   | Setting | Value |
   |---------|-------|
   | Root Directory | `server` |
   | Runtime / Language | **Docker** (Render finds `server/Dockerfile`) |
   | Instance Type | Free |
   | Health Check Path | `/api/health` |

4. **Environment** → add these variables (names from `server/.env.example`; values only in Render):

   | Name | Value |
   |------|-------|
   | `MONGO_URI` | the Atlas connection string from step 1 |
   | `JWT_SECRET` | a long random string |
   | `GEMINI_API_KEY` | your Google AI Studio key |
   | `CLIENT_URL` | leave a placeholder for now; set it to the Vercel URL in step 4 |
   | `JUDGE_MODE` | `local`: run code inside the container (python3 and g++ are installed in the image) |
   | `JUDGE_SANDBOX_USER` | `runner`: players' programs run as this low-privilege user (created in the Dockerfile) |
   | `JUDGE0_URL` | not needed with `JUDGE_MODE=local` (only if you use Judge0 instead) |
   | `JUDGE0_API_KEY` | not needed with `JUDGE_MODE=local` (only if you use Judge0 instead) |
   | `PORT` | **do not set it**: Render sets it itself, and the server reads `process.env.PORT` |

   `JUDGE_MODE` and `JUDGE_SANDBOX_USER` are not in `.env.example` (on a laptop you leave `JUDGE_SANDBOX_USER` out). Always set both together on Render: `JUDGE_MODE=local` without `JUDGE_SANDBOX_USER` runs players' code as the server's own user. See [Security note: local judge mode](#security-note-local-judge-mode).

   After the deploy, the log should show `[judge] local sandbox: players' programs run as "runner" (uids 10000-10007, one per run)`. If it says `NOT AVAILABLE`, every Run/Submit fails until that is fixed.

5. **Create Web Service**. When the deploy finishes, open `https://<your-service>.onrender.com/api/health` and check that it answers.
6. Copy the Render URL **host name** (for example `codearena-xyz.onrender.com`, without `https://`).
7. Optional, once: open the service's **Shell** tab (paid plans) or run the scripts locally against the Atlas `MONGO_URI`:
   - `npm run problems:seed` to fill the problem bank
   - `npm run make-admin -- <email>` to make an admin

Free-tier notes:
- A free service sleeps after about 15 minutes without traffic. The first request after that takes up to about a minute.
- Battle timers are stored in MongoDB and rescheduled when the server starts, so a restart does not lose a running battle.

---

## 3. Vercel (client)

1. In `client/vercel.json`, replace every `RENDER_URL` with the Render host name from step 2.6. There are three places, and the result looks like `https://codearena-xyz.onrender.com/api/:path*`. Commit and push.
2. Vercel dashboard → **Add New** → **Project** → import the GitHub repo.
3. Settings:

   | Setting | Value |
   |---------|-------|
   | Root Directory | `client` |
   | Framework Preset | **Vite** |
   | Build Command | `npm run build` (default) |
   | Output Directory | `dist` (default) |

   No environment variables are needed. The client calls `/api` and `/socket.io` on its own address, and `vercel.json` forwards those to Render.
4. **Deploy**, then copy the Vercel URL (for example `https://codearena.vercel.app`).

How `vercel.json` works:
- `/api/*` → Render (REST API and avatar pictures).
- `/socket.io` and `/socket.io/*` → Render (live events). The query string (`?EIO=4&transport=...`) is passed on.
- Everything else → `/index.html`, so React Router pages (for example `/rooms/ABC123/battle`) work after a refresh.
- Vercel rewrites do not carry WebSocket upgrades, so Socket.io uses its HTTP long-polling transport through Vercel. That works, but adds a little latency.

---

## 4. Back to Render: set `CLIENT_URL`

1. Render → your service → **Environment** → set `CLIENT_URL` to the Vercel URL. Use `https://`, with no slash at the end (for example `https://codearena.vercel.app`).
2. Save. Render redeploys.

The server allows that origin for CORS and Socket.io. Requests proxied by Vercel still carry the Vercel origin, so `CLIENT_URL` must match it exactly.

---

## 5. Check

1. Open the Vercel URL. The landing page should show the server status as online.
2. Sign up, create a room as a host, and join from a second browser as a player.
3. Start a battle, then Run and Submit. The leaderboard should update in both browsers.

---

## Security note: local judge mode

With `JUDGE_MODE=local`, players' code runs **inside the server container**. With `JUDGE_SANDBOX_USER=runner` it is better isolated:

- Every program (compile and run) starts as a separate low-privilege uid: `runner` (10000), or one of 10001-10007 so that runs at the same time do not share a uid.
- That uid cannot read the app files (owned by root, mode `o=`), the server's environment (`/proc/<server pid>/environ` belongs to root), or other runs' folders (each run's temp folder is mode 700 and owned by its own uid).
- Limits per program: the time limit (wall clock, plus a CPU-seconds backstop), memory (`ulimit -v` for Python and C++, Node's heap limit for JavaScript), 32 processes per uid (stops fork bombs), 16 MB per file, no core dumps.
- After every run, all leftover processes of that uid are killed and its folder is deleted.
- To start programs as another user, the server itself must run as **root** in the container (`server/docker/start.js`). Without `JUDGE_SANDBOX_USER` it drops to the non-root `node` user instead.

What it still does **not** do: block network access (a program can open outgoing connections), or give the strong isolation of a real sandbox such as Judge0 (separate kernel namespaces, no network). It also shares the container's CPU and memory with the server. For a deployment that strangers use for a long time, Judge0 is still the safer choice (`JUDGE_MODE` unset or `judge0`, with `JUDGE0_URL` / `JUDGE0_API_KEY`).
