# Pulse — Phase-Wise Roadmap

> Build order for Pulse, broken into testable phases. Each task is self-contained: build it, verify it, then move on.
>
> Repos: **`pulse-backend`** (Node/Express/Prisma) and **`pulse-mobile`** (React Native + Expo + NativeWind). Polyrepo; types duplicated per repo. No auth in Phase 1.
>
> See [`system.md`](./system.md) and [`architecture.md`](./architecture.md) for context.

Legend — Priority: 🔴 Critical · 🟠 High · 🟡 Medium.

---

## PHASE 1 — MVP

### Phase 1.0 · Backend Bootstrap (`pulse-backend`)
*Goal: Express server running with DB connected.*

| # | Task | File | Pri |
|---|---|---|---|
| 1 | Init `pulse-backend` repo, `npm init`, Git, `.gitignore` | `package.json` | 🔴 |
| 2 | Setup TypeScript + strict `tsconfig.json` | `tsconfig.json` | 🔴 |
| 3 | Install deps: express, prisma, @prisma/client, socket.io, ssh2, dotenv, zod, helmet, cors, morgan | `package.json` | 🔴 |
| 4 | `src/index.ts` — Express + HTTP server, health check `GET /ping` | `src/index.ts` | 🔴 |
| 5 | Prisma schema (Server, CommandTemplate, ServerMetric + enums) | `prisma/schema.prisma` | 🔴 |
| 6 | `prisma migrate dev`, verify DB connection | `prisma/` | 🔴 |
| 7 | `src/config/env.ts` — validate all env vars with Zod at startup | `src/config/env.ts` | 🔴 |
| 8 | `src/utils/crypto.ts` — AES-256 encrypt/decrypt | `src/utils/crypto.ts` | 🔴 |
| 9 | `src/middleware/errorHandler.ts` — global error middleware + `asyncHandler` | `src/middleware/` | 🟠 |

**Test:** `GET /ping` returns 200; `prisma studio` shows empty tables; server exits if env var missing.

### Phase 1.1 · Server CRUD
*Goal: add / list / edit / delete VPS servers.*

| # | Task | File | Pri |
|---|---|---|---|
| 10 | servers router — `GET /api/servers` | `modules/servers/router.ts` | 🔴 |
| 11 | `POST /api/servers` — Zod validate, AES-encrypt password before save | `modules/servers/router.ts` | 🔴 |
| 12 | `GET /api/servers/:id` — never return raw/encrypted password | `modules/servers/router.ts` | 🔴 |
| 13 | `PUT /api/servers/:id` — partial update, re-encrypt if password changes | `modules/servers/router.ts` | 🟠 |
| 14 | `DELETE /api/servers/:id` — cascade delete metrics | `modules/servers/router.ts` | 🟠 |
| 15 | `src/utils/ssh-pool.ts` — reusable SSH2 connect helper | `src/utils/ssh-pool.ts` | 🔴 |
| 16 | `GET /api/servers/:id/status` — SSH `top/free/df/uptime`, parse → metrics JSON | `modules/servers/router.ts` | 🔴 |
| 17 | Persist snapshot to `ServerMetric` after each status call | `modules/servers/service.ts` | 🟠 |

**Test:** full CRUD via REST client; `/status` returns parsed metrics and a row appears in `ServerMetric`; passwords never appear in responses.

### Phase 1.2 · SSH Terminal & Exec
*Goal: run commands and an interactive terminal.*

| # | Task | File | Pri |
|---|---|---|---|
| 18 | `POST /api/ssh/:id/exec` — run one command, return stdout/stderr/code | `modules/ssh/router.ts` | 🔴 |
| 19 | `GET /api/ssh/:id/metrics` — run linux cmds, parse to structured JSON | `modules/ssh/router.ts` | 🔴 |
| 20 | Socket.IO setup in `src/sockets/index.ts` — attach to HTTP server | `src/sockets/index.ts` | 🔴 |
| 21 | `terminal:open` — open SSH shell (PTY) stream for serverId | `src/sockets/terminal.ts` | 🔴 |
| 22 | `terminal:input` — pipe data to SSH stdin | `src/sockets/terminal.ts` | 🔴 |
| 23 | `terminal:resize` — update PTY dimensions | `src/sockets/terminal.ts` | 🟠 |
| 24 | `terminal:close` — graceful disconnect + cleanup | `src/sockets/terminal.ts` | 🟠 |
| 25 | Emit `terminal:output` for each SSH data chunk | `src/sockets/terminal.ts` | 🔴 |

**Test:** exec returns command output; via a socket test client, open terminal, send `ls`, receive output, resize, close cleanly.

### Phase 1.3 · Live Logs
*Goal: stream PM2 / Nginx / system logs via WebSocket.*

| # | Task | File | Pri |
|---|---|---|---|
| 26 | `logs:subscribe` — SSH `tail -f` on correct log path | `src/sockets/logs.ts` | 🔴 |
| 27 | Emit `logs:data` per new line | `src/sockets/logs.ts` | 🔴 |
| 28 | `logs:unsubscribe` — kill tail, close SSH stream | `src/sockets/logs.ts` | 🟠 |
| 29 | Log-type routing: pm2 \| nginx \| /var/log/syslog \| custom path | `src/sockets/logs.ts` | 🟠 |
| 30 | Multiple concurrent subscriptions per socket (`Map<socketId, streams>`) | `src/sockets/logs.ts` | 🟠 |

**Test:** subscribe to pm2 logs, see lines stream; subscribe to a second type concurrently; unsubscribe stops one without killing the other.

### Phase 1.4 · Command Templates
*Goal: save & one-click run reusable commands.*

| # | Task | File | Pri |
|---|---|---|---|
| 31 | `GET /api/commands` — list (optional `serverId` filter) | `modules/commands/router.ts` | 🟠 |
| 32 | `POST /api/commands` — create with name, command, category | `modules/commands/router.ts` | 🟠 |
| 33 | `PUT` + `DELETE /api/commands/:id` | `modules/commands/router.ts` | 🟠 |
| 34 | `POST /api/commands/:id/run` — exec on `{ serverId }`, return output | `modules/commands/router.ts` | 🔴 |
| 35 | Seed defaults: `pm2 restart all`, nginx restart, `pm2 logs`, `docker ps` | `prisma/seed.ts` | 🟠 |

**Test:** CRUD templates; run a seeded template against a server and get output.

### Phase 1.5 · One-Click Git Deploy
*Goal: pull → install → build → restart via SSH.*

| # | Task | File | Pri |
|---|---|---|---|
| 36 | `POST /api/deploy/:serverId` — accept `{ branch, dir }` | `modules/deploy/router.ts` | 🔴 |
| 37 | Build deploy chain: `git pull → npm install → npm run build → pm2 restart all` | `modules/deploy/service.ts` | 🔴 |
| 38 | Execute steps sequentially via SSH, emit `deploy:log` per step | `modules/deploy/service.ts` | 🔴 |
| 39 | Emit `deploy:error` on any step failure, stop chain | `modules/deploy/service.ts` | 🟠 |
| 40 | Emit final `deploy:log { done: true }` on success | `modules/deploy/service.ts` | 🟠 |

**Test:** trigger deploy on a test dir; watch each step stream; force a failing step and confirm the chain stops with `deploy:error`.

### Phase 1.6 · Gemini AI Assistant
*Goal: AI analyzes server health and suggests fixes.*

| # | Task | File | Pri |
|---|---|---|---|
| 41 | `src/utils/gemini.ts` — Gemini 1.5 Flash client wrapper | `src/utils/gemini.ts` | 🟠 |
| 42 | `POST /api/ai/analyze/:serverId` — collect metrics + last 100 log lines via SSH | `modules/ai/router.ts` | 🟠 |
| 43 | Build prompt with server data, ask for issue + suggestion + command | `modules/ai/service.ts` | 🟠 |
| 44 | Parse response → `{ issue, suggestion, command? }` | `modules/ai/service.ts` | 🟠 |
| 45 | `POST /api/ai/chat` — general chat with optional serverId context | `modules/ai/router.ts` | 🟡 |

**Test:** analyze a server, get structured JSON back; chat responds with and without server context.

### Phase 1.7 · Backend Polish & Testing
*Goal: production-ready hardening.*

| # | Task | File | Pri |
|---|---|---|---|
| 46 | Request logging middleware (morgan) | `src/middleware/` | 🟠 |
| 47 | Rate limiting on `/api/ssh` and `/api/deploy` | `src/middleware/` | 🟠 |
| 48 | Input sanitization — strip shell-injection chars before exec | `src/utils/sanitize.ts` | 🔴 |
| 49 | SSH connection timeout + retry in `ssh-pool.ts` | `src/utils/ssh-pool.ts` | 🟠 |
| 50 | Integration tests: Server CRUD + `/status` (Jest + supertest) | `src/__tests__/` | 🟠 |
| 51 | Socket.IO tests for terminal and logs streams | `src/__tests__/` | 🟡 |
| 52 | `Dockerfile` + `docker-compose.yml` (backend + postgres) | `Dockerfile` | 🟡 |
| 53 | `README.md` — setup, env vars, API reference summary | `README.md` | 🟠 |

**Test:** test suite green; rate limits return 429 under burst; injection attempt is neutralized; `docker-compose up` boots backend + db.

---

### Phase 1.M — Mobile App (`pulse-mobile`)
*Build alongside / after the backend phase it depends on. Each mobile sub-phase consumes the matching backend phase.*

| # | Task | File | Pri | Depends on |
|---|---|---|---|---|
| M1 | Init Expo app (TS), Expo Router, **NativeWind** + dark theme tokens | `app/_layout.tsx`, `tailwind.config.js` | 🔴 | 1.0 |
| M2 | API client (`fetch` wrapper) + TanStack Query provider; `EXPO_PUBLIC_API_URL` | `src/api/`, `src/lib/` | 🔴 | 1.0 |
| M3 | Servers list screen + add/edit/delete forms (Zod-mirrored validation) | `app/index.tsx`, `app/servers/` | 🔴 | 1.1 |
| M4 | Server detail + metrics cards (poll `/status`) | `app/servers/[id].tsx`, `components/MetricCard` | 🔴 | 1.1 |
| M5 | Socket provider (socket.io-client) + typed event helpers | `src/socket/` | 🔴 | 1.2 |
| M6 | **Terminal screen (Android-first, required) — xterm.js in `react-native-webview`, bridge input/output + resize, keyboard accessory row (Esc/Tab/Ctrl/arrows), keyboard-resize handling.** See architecture §8.1. | `app/servers/[id]/terminal.tsx`, `components/TerminalWebView`, `assets/terminal.html` | 🔴 | 1.2 |
| M7 | Live logs screen — subscribe/unsubscribe, virtualized log view, type switch | `app/servers/[id]/logs.tsx`, `components/LogView` | 🟠 | 1.3 |
| M8 | Commands screen — list/create/run templates | `app/commands/index.tsx` | 🟠 | 1.4 |
| M9 | Deploy screen — trigger + live step list from `deploy:log`/`deploy:error` | `app/servers/[id]/deploy.tsx` | 🟠 | 1.5 |
| M10 | AI screen — analyze view + chat | `app/ai/index.tsx` | 🟡 | 1.6 |
| M11 | Polish: loading/empty/error states, dark theme pass, EAS build config | — | 🟡 | 1.7 |

**Test:** end-to-end **on a physical/emulated Android device first** — add a server, view metrics, **open the interactive terminal, type with the soft keyboard + accessory keys, run `ls`/`top`, resize cleanly**, stream logs, run a command, deploy, and get AI analysis.

---

## PHASE 2 — SaaS Ready *(preview — do not build yet)*

| Area | Scope |
|---|---|
| Auth | JWT + refresh tokens; User / Organization / Team models. **Add to both repos** (mobile login/session). |
| RBAC | Owner / Developer / Viewer roles; permission middleware. |
| Server Agent | Lightweight Node service on the VPS, token-based (replaces SSH password). |
| Push Alerts | Firebase Cloud Messaging — CPU/RAM/Disk threshold alerts. |
| Email Alerts | Resend.com for critical-only alerts. |
| Monitoring | Background cron every 30s → save `ServerMetric` → trigger rules. |

## PHASE 3 — Commercial SaaS *(preview)*

| Area | Scope |
|---|---|
| AI DevOps Agent | Autonomous watcher — detects patterns, auto-suggests / auto-heals. |
| Multi-cloud | AWS, DigitalOcean, Hetzner, Azure adapters. |
| Billing | Stripe — Free (3 servers) / Pro (unlimited + AI + teams). |
| Web Dashboard | Next.js admin panel (new `pulse-web` repo). |
| Audit Logs | Full action log per user per server. |

---

## Suggested Build Sequence

1. **Backend 1.0 → 1.2** first (bootstrap, CRUD, terminal) — this unlocks most of the app.
2. Start **Mobile M1–M6** once 1.2 is stable; they can proceed in parallel with backend 1.3–1.6.
3. Finish backend 1.3–1.7, then mobile M7–M11.
4. Harden (1.7) and ship the Phase 1 MVP before touching Phase 2.

> When the API contract changes, update `pulse-backend/src/types/contract.ts` and copy it into `pulse-mobile/src/types/contract.ts` in the same change set (polyrepo type-sync rule).
