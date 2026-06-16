# Pulse — Technical Architecture

> How Pulse is built: repo layout, backend module design, database schema, API & socket contracts, frontend structure, and cross-cutting concerns.
>
> See [`system.md`](./system.md) for the product overview and [`phase wise roadmap.md`](./phase%20wise%20roadmap.md) for build order.

---

## 1. Stack

| Layer | Technology |
|---|---|
| Mobile | React Native + **Expo** (managed), TypeScript (strict), **NativeWind** (Tailwind), Expo Router, TanStack Query, socket.io-client, **xterm.js in `react-native-webview`** (interactive terminal — Android-first) |
| API | Node.js + Express + TypeScript (strict) |
| ORM | **Prisma** |
| Database | PostgreSQL |
| Realtime | Socket.IO |
| Remote exec | SSH2 (connection pool) |
| AI | Google **Gemini 1.5 Flash** |
| Validation | Zod |
| Crypto | Node `crypto`, AES-256-CBC |

---

## 2. Polyrepo Layout

Two independent Git repositories. **No shared package** — types are duplicated in each repo and kept in sync by hand (a `types/` folder in each, mirrored).

### 2.1 `pulse-backend`

```
pulse-backend/
├── src/
│   ├── config/            # env (zod-validated), prisma client, logger
│   ├── middleware/        # errorHandler, requestLogger, rateLimit, validate
│   ├── modules/
│   │   ├── servers/       # router.ts, service.ts, schema.ts
│   │   ├── ssh/           # router.ts, service.ts
│   │   ├── commands/      # router.ts, service.ts, schema.ts
│   │   ├── logs/          # (socket-driven; see sockets/logs.ts)
│   │   ├── deploy/        # router.ts, service.ts
│   │   └── ai/            # router.ts, service.ts, prompt.ts
│   ├── sockets/
│   │   ├── index.ts       # attach Socket.IO to HTTP server, route events
│   │   ├── terminal.ts    # interactive PTY shell
│   │   └── logs.ts        # tail -f log streaming
│   ├── utils/             # crypto.ts, ssh-pool.ts, gemini.ts, sanitize.ts, parsers.ts
│   ├── types/             # shared DTO/contract types (mirrored in mobile repo)
│   └── index.ts           # entry: Express + HTTP + Socket.IO bootstrap
├── prisma/
│   ├── schema.prisma
│   └── seed.ts
├── .env.example
├── Dockerfile
├── docker-compose.yml     # backend + postgres
├── tsconfig.json
└── package.json
```

### 2.2 `pulse-mobile`

```
pulse-mobile/
├── app/                   # Expo Router screens
│   ├── _layout.tsx        # root layout, QueryClient + socket providers, dark theme
│   ├── index.tsx          # Servers list
│   ├── servers/
│   │   ├── [id].tsx       # Server detail + metrics
│   │   ├── [id]/terminal.tsx
│   │   ├── [id]/logs.tsx
│   │   └── [id]/deploy.tsx
│   ├── commands/index.tsx
│   └── ai/index.tsx
├── src/
│   ├── api/               # REST client (fetch wrapper) + per-resource hooks
│   ├── socket/            # socket.io-client setup + typed event helpers
│   ├── components/        # MetricCard, LogView, TerminalWebView, etc.
│   ├── lib/               # query client, env, theme tokens
│   └── types/             # contract types (mirrored from backend repo)
├── assets/                # xterm bundle (html) for WebView terminal
├── tailwind.config.js     # NativeWind config (dark Linear/Vercel palette)
├── babel.config.js        # nativewind/babel plugin
├── app.json               # Expo config
├── tsconfig.json
└── package.json
```

> **Type sync rule:** `pulse-backend/src/types/contract.ts` is the source of truth. Copy it verbatim into `pulse-mobile/src/types/contract.ts` whenever the API contract changes. Keep DTOs free of server-only imports so the file copies cleanly.

---

## 3. Backend Module Pattern

Each feature module follows the same shape:

- **`router.ts`** — Express `Router`; defines endpoints, applies `validate(schema)`, wraps handlers in `asyncHandler` (try/catch → `next(err)`), returns proper status codes (200/201/400/404/500).
- **`service.ts`** — business logic; talks to Prisma and SSH/utils. No Express objects here.
- **`schema.ts`** — Zod schemas for request bodies/params.

`src/index.ts` bootstraps: load+validate env → create Prisma client → build Express app (helmet, cors, morgan, json) → mount module routers under `/api/*` → create HTTP server → attach Socket.IO → `GET /ping` health check → listen on `PORT`.

---

## 4. Database Schema (Prisma)

```prisma
model Server {
  id                Int          @id @default(autoincrement())
  name              String
  host              String
  port              Int          @default(22)
  username          String
  encryptedPassword String
  environment       Environment  @default(PRODUCTION)
  status            ServerStatus @default(UNKNOWN)
  createdAt         DateTime     @default(now())
  updatedAt         DateTime     @updatedAt
  commands          CommandTemplate[]
  metrics           ServerMetric[]
}

model CommandTemplate {
  id        Int      @id @default(autoincrement())
  name      String
  command   String
  category  String
  serverId  Int?
  server    Server?  @relation(fields: [serverId], references: [id])
  createdAt DateTime @default(now())
}

model ServerMetric {
  id         Int      @id @default(autoincrement())
  serverId   Int
  server     Server   @relation(fields: [serverId], references: [id], onDelete: Cascade)
  cpu        Float
  ramUsed    Float
  ramTotal   Float
  diskUsed   Float
  diskTotal  Float
  uptime     String
  recordedAt DateTime @default(now())
}

enum Environment  { PRODUCTION  STAGING  DEVELOPMENT }
enum ServerStatus { ONLINE  OFFLINE  UNKNOWN }
```

> `ServerMetric.server` uses `onDelete: Cascade` so deleting a server removes its metrics (task 14 in the roadmap).

---

## 5. REST API Contract

Base path: `/api`. JSON in/out. `encryptedPassword` and any decrypted password are **never** returned.

### 5.1 Servers
| Method | Endpoint | Body / Params | Returns |
|---|---|---|---|
| GET | `/servers` | — | `Server[]` (no password) |
| POST | `/servers` | `name, host, port?, username, password, environment?` | `201 Server` |
| GET | `/servers/:id` | `id` | `Server` |
| PUT | `/servers/:id` | any field (re-encrypts if `password` present) | `Server` |
| DELETE | `/servers/:id` | `id` | `204` (cascade metrics) |
| GET | `/servers/:id/status` | — | live metrics JSON + persists a `ServerMetric` |

### 5.2 SSH
| Method | Endpoint | Body | Returns |
|---|---|---|---|
| POST | `/ssh/:id/exec` | `{ command }` (sanitized) | `{ stdout, stderr, code }` |
| GET | `/ssh/:id/metrics` | — | parsed `{ cpu, ram, disk, uptime }` |

### 5.3 Command Templates
| Method | Endpoint | Body |
|---|---|---|
| GET | `/commands` | `?serverId=` optional filter |
| POST | `/commands` | `{ name, command, category, serverId? }` |
| PUT | `/commands/:id` | partial |
| DELETE | `/commands/:id` | — |
| POST | `/commands/:id/run` | `{ serverId }` → `{ stdout, stderr, code }` |

### 5.4 Deploy
| Method | Endpoint | Body |
|---|---|---|
| POST | `/deploy/:serverId` | `{ branch?: "main", dir?: "/var/www/app" }` → triggers, streams via socket |

### 5.5 AI
| Method | Endpoint | Body | Returns |
|---|---|---|---|
| POST | `/ai/analyze/:serverId` | — | `{ issue, suggestion, command? }` |
| POST | `/ai/chat` | `{ message, serverId? }` | `{ reply }` |

---

## 6. Socket.IO Contract

### Client → Server
| Event | Payload |
|---|---|
| `logs:subscribe` | `{ serverId, logType: "pm2"\|"nginx"\|"system"\|"custom", path? }` |
| `logs:unsubscribe` | `{ serverId }` |
| `terminal:open` | `{ serverId }` |
| `terminal:input` | `{ serverId, data }` |
| `terminal:resize` | `{ serverId, cols, rows }` |
| `terminal:close` | `{ serverId }` |
| `deploy:start` | `{ serverId, branch?, dir? }` |

### Server → Client
| Event | Payload |
|---|---|
| `logs:data` | `{ serverId, logType, line }` |
| `terminal:output` | `{ serverId, data }` |
| `terminal:closed` | `{ serverId }` |
| `server:status` | `{ serverId, status, metrics }` |
| `deploy:log` | `{ serverId, step, output, done }` |
| `deploy:error` | `{ serverId, message }` |

**Subscription bookkeeping:** the server keeps `Map<socketId, Map<serverId, Stream>>` so each socket can hold multiple concurrent log/terminal streams; all are torn down on `disconnect`.

---

## 7. Key Utilities

### 7.1 `crypto.ts` — AES-256-CBC
```ts
import crypto from 'crypto';
const ALG = 'aes-256-cbc';
const KEY = Buffer.from(process.env.ENCRYPTION_KEY!, 'hex'); // 32 bytes

export function encrypt(text: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALG, KEY, iv);
  const enc = Buffer.concat([cipher.update(text), cipher.final()]);
  return iv.toString('hex') + ':' + enc.toString('hex');
}
export function decrypt(data: string): string {
  const [ivHex, encHex] = data.split(':');
  const iv = Buffer.from(ivHex, 'hex');
  const d = crypto.createDecipheriv(ALG, KEY, iv);
  return Buffer.concat([d.update(Buffer.from(encHex, 'hex')), d.final()]).toString();
}
```
IV is random per record and stored as a prefix (`iv:ciphertext`).

### 7.2 `ssh-pool.ts`
Reusable SSH2 client helper: connect with decrypted credentials, connection timeout + retry, expose `exec(cmd)`, `shell()` (PTY), and `stream(cmd)` (for `tail -f`). Reuses live connections per `serverId` where possible; cleans up on idle/close.

### 7.3 `sanitize.ts`
Strips/escapes shell-injection metacharacters (`; && || ` `` ` `` `$ ( ) | < >`) from user-supplied exec input unless the command explicitly needs them. Applied before every SSH exec from `/ssh/:id/exec` and `/commands/:id/run`.

### 7.4 `gemini.ts`
Thin wrapper around the Gemini 1.5 Flash API. `analyze(serverData)` builds a structured prompt (cpu/ram/disk + pm2 status + last 100 nginx lines) and parses the response into `{ issue, suggestion, command? }`. `chat(message, context?)` for general chat.

---

## 8. Frontend Architecture (`pulse-mobile`)

- **Navigation:** Expo Router (file-based) — Servers → Server detail → {Terminal, Logs, Deploy}; plus Commands and AI tabs.
- **Styling:** NativeWind utility classes; central dark theme tokens (Linear/Vercel palette) in `src/lib/theme`.
- **Data:** TanStack Query hooks in `src/api/` wrap a typed `fetch` client; query keys per resource; optimistic updates for CRUD.
- **Realtime:** a single `socket.io-client` instance in a context provider; typed `emit`/`on` helpers mirror the §6 contract.
- **Terminal:** `TerminalWebView` renders a local HTML bundle running xterm.js; RN ⇄ WebView messaging bridges `terminal:input`/`terminal:output` to the socket. Resize events sync PTY dimensions. **This is the committed Phase 1 terminal approach and must work on Android first** (see §8.1).
- **Logs:** `LogView` virtualized list appended from `logs:data`; subscribe on focus, unsubscribe on blur.
- **Deploy:** step list driven by `deploy:log` events; error state from `deploy:error`.

### 8.1 Terminal — `TerminalWebView` (Android-first, Phase 1)

The interactive terminal is a **required Phase 1 feature** and is validated **on Android first** (iOS follows from the same code). xterm.js cannot run natively in React Native, so it runs inside `react-native-webview` and is bridged to the backend Socket.IO PTY stream.

**Pipeline**
```
Android keyboard ─► WebView (xterm.js) ─► window.ReactNativeWebView.postMessage
   ─► RN TerminalWebView ─► socket.emit('terminal:input', {serverId, data})
   ─► backend SSH2 PTY ─► socket 'terminal:output' ─► RN ─► webview.injectJavaScript(term.write)
```

**Implementation notes (Android)**
- Bundle a static `terminal.html` (xterm + fit addon, inlined/local) as an app asset; load via `source={{ html }}` or `require('../assets/terminal.html')`. Enable `originWhitelist`, `javaScriptEnabled`, and `allowFileAccess` so the local bundle loads on Android.
- **RN → WebView (output):** `webviewRef.injectJavaScript("window.__term.write(${JSON.stringify(data)}); true;")`.
- **WebView → RN (input):** xterm `onData` → `window.ReactNativeWebView.postMessage(data)` → RN `onMessage` → `socket.emit('terminal:input', …)`.
- **Resize:** fit-addon computes `cols/rows`; post to RN → `terminal:resize`. Re-fit on `onLayout` and on Android software-keyboard show/hide.
- **Keyboard:** wrap in `KeyboardAvoidingView`; on Android set `android:windowSoftInputMode=adjustResize` (Expo `app.json` → `androidStatusBar`/`softwareKeyboardLayoutMode: "resize"`) so the prompt stays visible. Provide an on-screen accessory row for keys Android soft keyboards lack: `Esc`, `Tab`, `Ctrl`, arrows.
- **Lifecycle:** emit `terminal:open` on mount, `terminal:close` + unsubscribe on unmount/blur; reconnect socket on app foreground.

> Fallback if the WebView terminal slips: a read-only command-exec view (REST `POST /api/ssh/:id/exec` + output pane) ships the "run commands" value without the full PTY. The full interactive terminal remains the Phase 1 target.

---

## 9. Environment Variables (backend)

| Var | Purpose |
|---|---|
| `DATABASE_URL` | `postgresql://user:pass@localhost:5432/pulse` |
| `ENCRYPTION_KEY` | 32-byte hex string for AES-256-CBC |
| `GEMINI_API_KEY` | Google AI Studio key |
| `PORT` | `4000` |
| `NODE_ENV` | `development` \| `production` |
| `SOCKET_CORS_ORIGIN` | Expo app origin or `*` (dev) |

Mobile uses `EXPO_PUBLIC_API_URL` (and derived WS URL) via Expo env.

All backend vars validated by Zod at startup (`config/env.ts`); the process exits on missing/invalid values.

---

## 10. Cross-Cutting Concerns

| Concern | Approach |
|---|---|
| Errors | Central `errorHandler` middleware; consistent `{ error, message }` shape; async handlers wrapped. |
| Validation | Zod on all bodies/params via `validate()` middleware. |
| Logging | `morgan` request logging + a structured app logger. |
| Rate limiting | `express-rate-limit` on `/api/ssh/*` and `/api/deploy/*`. |
| Security | No plaintext passwords logged/returned; sanitized exec; helmet; CORS locked to app origin in prod. |
| Testing | Jest + supertest for REST (Server CRUD + `/status`); socket tests for terminal/logs. |
| Packaging | Backend `Dockerfile` + `docker-compose.yml` (backend + postgres). Mobile via Expo / EAS build. |
