# Pulse — Run It Locally (step by step)

Follow these in order. Two terminals total: **(A) Server**, **(B) Client**.
Commands are written for **Windows PowerShell** (your shell).

---

## 0. Prerequisites (install once)

| Need | Check | If missing |
|---|---|---|
| Node.js 20+ | `node -v` | https://nodejs.org |
| PostgreSQL **or** Docker | `psql --version` / `docker -v` | Use the Docker option in Step 2 (easiest) |
| A test VPS (SSH) | host, user, password | Any Linux box you can SSH into (optional for first boot) |
| Android emulator or phone | Android Studio emulator, or Expo Go app | https://expo.dev/go |

You do **not** need a Gemini key to boot — only the AI screen needs it.

---

## PART A — Backend (`Server/`)

### 1. Install dependencies
```powershell
cd "d:\Mohd Suhel\Downloads\pulse\Server"
npm install
```

### 2. Start PostgreSQL

**Option A — Docker (recommended, one command):**
```powershell
docker run --name pulse-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=pulse -p 5432:5432 -d postgres:16-alpine
```
(Already running once? `docker start pulse-db`.)

**Option B — local Postgres:** create a database named `pulse` and note your user/password.

### 3. Create the `.env` file
```powershell
copy .env.example .env
```
Then generate a real encryption key:
```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
Open `.env` and set:
```
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/pulse?schema=public"
ENCRYPTION_KEY="<paste the 64-char hex string from above>"
JWT_SECRET="<any random string, 16+ chars>"
GEMINI_API_KEY="<optional - enables AI chat/analyze + RAG embeddings>"
FIREBASE_SERVICE_ACCOUNT="<optional - paste service-account JSON for push notifications>"
PORT=4000
NODE_ENV=development
SOCKET_CORS_ORIGIN=*
```
> ⚠️ `ENCRYPTION_KEY` must be exactly 64 hex characters and `JWT_SECRET` must be set
> (≥16 chars), or the server refuses to start. `GEMINI_API_KEY` / `FIREBASE_SERVICE_ACCOUNT`
> are optional — those features no-op when absent.
>
> The migration enables the `vector` (pgvector) extension for AI RAG. Local Postgres needs
> pgvector available (the `postgres:16` Docker image / Render Postgres include it).
>
> **First launch:** the app shows a login screen — register an account; the **first**
> account becomes the OWNER. Push notifications + the Android live-metric badge require a
> custom build + `google-services.json` (see `../NOTIFICATIONS_SETUP.md`), not Expo Go.

### 4. Create the database tables
```powershell
npm run prisma:migrate
```
When prompted for a migration name, type `init` and press Enter.
This creates all tables (servers, metrics, commands, **audit log, command history**).

### 5. (Optional) Seed default command templates
```powershell
npm run seed
```

### 6. Start the backend
```powershell
npm run dev
```
You should see: `🚀 pulse-server listening on http://localhost:4000`

### 7. Verify it's alive (new terminal, or a browser)
```powershell
curl http://localhost:4000/ping
```
Expected: `{"status":"ok","service":"pulse-server"}`

✅ **Leave this terminal running.**

---

### ⚡ Shortcut: boot DB + server together with Docker

Instead of Steps 1–6 you can run both in one command. You still need an `ENCRYPTION_KEY`:
```powershell
cd "d:\Mohd Suhel\Downloads\pulse\Server"
copy .env.example .env      # then put a real 64-hex ENCRYPTION_KEY in it (see Step 3)
docker compose up --build
```
This starts Postgres, **waits for it to be healthy, runs migrations automatically**, then starts
the API on `http://localhost:4000`. Stop with `Ctrl+C`; wipe data with `docker compose down -v`.

> Compose reads `ENCRYPTION_KEY` (and optional `GEMINI_API_KEY`) from `Server/.env`.
> Skip the manual Steps 1–6 if you use this. Then go straight to Part B.

---

## PART B — Frontend (`Client/`)

### 8. Install dependencies
```powershell
cd "d:\Mohd Suhel\Downloads\pulse\Client"
npm install
```

### 9. Point the app at your backend

Pick the row that matches how you'll run the app:

| Running on | API URL the app should use | How to set it |
|---|---|---|
| **Android emulator** | `http://10.0.2.2:4000` | Already the default in `app.json` — nothing to do |
| **Physical phone (Expo Go)** | `http://<your-PC-LAN-IP>:4000` | See below |
| **iOS simulator** | `http://localhost:4000` | See below |

Find your PC's LAN IP:
```powershell
ipconfig   # look for "IPv4 Address", e.g. 192.168.1.20
```
Then start Expo with the override (physical phone example):
```powershell
$env:EXPO_PUBLIC_API_URL = "http://192.168.1.20:4000"
npm start
```
> Phone and PC must be on the **same Wi-Fi**. Windows Firewall may prompt — allow Node.js.

### 10. Launch the app

- **Emulator:** `npm run android`
- **Physical phone:** `npm start`, then scan the QR code with **Expo Go**.

First launch compiles the bundle (can take a minute) and generates typed routes.

---

## PART C — Use it (smoke test the whole flow)

1. App opens on the **Servers** list (empty at first).
2. Tap **+ Add** → fill name / host / port / username / password → **Add Server**.
3. Tap the server → see **live metrics** (CPU/RAM/Disk/Uptime).
4. Tap **Terminal** → type `ls`, `top` — use the accessory key row (Esc/Tab/Ctrl/arrows).
5. Tap **Logs** → switch PM2 / Nginx / System → watch the stream.
6. Tap **Files** → browse directories, open a file, edit, **Save** (a `.bak` is created).
7. Tap **Commands** → run a seeded template (e.g. `docker ps`).
8. Tap **Deploy** → set branch/dir → watch the step timeline.
9. Tap **AI Assist** → Analyze (needs `GEMINI_API_KEY`). Recommended commands always confirm first.
10. Tap **Activity** → see the audit log + command history of everything you just did.

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| Server exits: "Invalid environment variables" | `ENCRYPTION_KEY` isn't 64 hex chars; regenerate (Step 3). |
| Server can't reach DB / migrate fails | Postgres not running or `DATABASE_URL` wrong. Check `docker ps` / credentials. |
| App shows "Network request failed" | Wrong API URL for your setup (Step 9). Emulator=10.0.2.2, phone=LAN IP. Backend must be running. |
| Phone can't connect but emulator works | Same Wi-Fi? Firewall blocking Node? Use the LAN IP, not localhost. |
| Terminal screen blank | The WebView loads xterm.js from CDN — device needs internet. (Offline: inline xterm into `assets/terminal.html`.) |
| SSH actions fail / "SSH connection failed" | Server host/port/user/password wrong, or the VPS refuses password auth. |
| AI screen errors | Set a real `GEMINI_API_KEY` in `Server/.env` and restart the backend. |
| Metrics look wrong | Parser is tuned for Debian/Ubuntu (`top`/`free -m`/`df -BG`); other distros may differ. |

---

## TL;DR (after first-time setup is done)

```powershell
# Terminal A
cd "d:\Mohd Suhel\Downloads\pulse\Server"; npm run dev

# Terminal B
cd "d:\Mohd Suhel\Downloads\pulse\Client"; npm run android
```
