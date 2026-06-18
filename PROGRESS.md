# Pulse — Progress Tracker

> Living checklist of what's built and what's left. Update as you go.
> Last updated: 2026-06-18 — Added remember-password, richer metrics + charts, inventory,
> RAG knowledge (pgvector), context-aware AI + command buttons, JWT auth + roles, FCM
> notifications, SSH connection pooling, and a round of bug fixes. Server typecheck + 14 tests green.

**Stack:** React Native + Expo + NativeWind + FCM/Notifee (Client) · Node + Express + TS + Prisma + PostgreSQL + Socket.IO + SSH2 + Gemini + pgvector + firebase-admin (Server)
**Model:** Polyrepo — `Server/` + `Client/` · types duplicated per repo · **JWT auth + roles enforced** (REST + sockets)

Legend: `[x]` done · `[~]` partial · `[ ]` todo

---

## 0. Planning & Docs
- [x] Analyze original build doc (`VPS_AI_Manager_Backend_BuildDoc.docx`)
- [x] `system.md` — product overview, capabilities, security model
- [x] `architecture.md` — stack, schema, REST + Socket.IO contracts, terminal design §8.1
- [x] `phase wise roadmap.md` — phased build order + mobile track (M1–M11)
- [x] Root `README.md`, `Server/README.md`, `Client/README.md`
- [x] This `PROGRESS.md`

---

## 1. Server (`Server/`)

### Phase 1.0 · Bootstrap
- [x] `package.json` + scripts (dev/build/start/prisma/seed/test/typecheck)
- [x] `tsconfig.json` (strict)
- [x] `.env.example`, `.gitignore`
- [x] `prisma/schema.prisma` (Server, CommandTemplate, ServerMetric + enums)
- [x] `src/config/env.ts` (Zod-validated env)
- [x] `src/config/prisma.ts`, `src/config/logger.ts`
- [x] `src/utils/crypto.ts` (AES-256-CBC)
- [x] `src/middleware/errorHandler.ts` (+ `asyncHandler`, `HttpError`), `validate.ts`
- [x] `src/app.ts` + `src/index.ts` (Express + HTTP + Socket.IO, `GET /ping`)

### Phase 1.1 · Server CRUD
- [x] `modules/servers` schema/service/router — GET/POST/GET:id/PUT/DELETE
- [x] AES-encrypt on save, re-encrypt on update, password never returned
- [x] `src/utils/ssh-pool.ts` (connect/exec/execStream/openShell + timeout/retry)
- [x] `GET /:id/status` — SSH metrics, parse, persist `ServerMetric`, update status
- [x] `src/utils/parsers.ts` (metrics command + parser)

### Phase 1.2 · SSH Terminal & Exec
- [x] `POST /api/ssh/:id/exec` (sanitized) + `GET /api/ssh/:id/metrics`
- [x] `src/sockets/index.ts` (attach Socket.IO)
- [x] `src/sockets/terminal.ts` (open/input/resize/close + output + cleanup)

### Phase 1.3 · Live Logs
- [x] `src/sockets/logs.ts` (subscribe/unsubscribe, line buffering, multi-sub, cleanup)
- [x] Log-type routing: pm2 / nginx / system / custom path

### Phase 1.4 · Command Templates
- [x] `modules/commands` CRUD + `/:id/run`
- [x] `prisma/seed.ts` (pm2 restart, pm2 logs, nginx restart, docker ps)

### Phase 1.5 · One-Click Deploy
- [x] `modules/deploy` — chain git pull → install → build → pm2 restart
- [x] Stream `deploy:log` per step, `deploy:error` on failure, `done` on success

### Phase 1.6 · Gemini AI
- [x] `src/utils/gemini.ts` (1.5 Flash wrapper)
- [x] `modules/ai` — `POST /analyze/:serverId` + `POST /chat` + prompt builder + JSON parse

### Phase 1.7 · Polish & Testing
- [x] morgan request logging
- [x] rate limiting on `/api/ssh` + `/api/deploy`
- [x] `src/utils/sanitize.ts` (shell-injection guard)
- [x] SSH connect timeout + retry (in ssh-pool)
- [x] `Dockerfile` + `docker-compose.yml` (server + postgres)
- [x] `README.md`
- [x] crypto unit test
- [x] Integration tests: Server CRUD + `/status` (Jest + supertest) — **PASS**
- [x] Socket.IO tests for terminal + logs — **PASS** (9 tests / 3 suites green)

### Phase 1.8 · Activity (Phase 2 prep, shipped early)
- [x] `AuditLog` + `CommandHistory` Prisma models (+ Server relation, indexes)
- [x] `src/utils/audit.ts` — fire-and-forget recorders (never throw into request path)
- [x] Wired into servers CRUD, command run, ssh exec, deploy steps, **file writes**
- [x] `GET /api/activity/audit` + `GET /api/activity/history`
- [ ] ⚠️ Needs `prisma migrate` to create the two new tables before use

### Phase 1.9 · File Manager (SFTP)
- [x] `withSftp()` helper on the SSH pool (reuses connect; credentials never exposed)
- [x] `modules/files` — `GET /list`, `GET /read`, `PUT /write`
- [x] Path guard (`guard.ts`) — blocks `.ssh`/keys/`shadow`/`sudoers`/host-keys; write-blocks `/proc /sys /dev /boot`
- [x] **Backup before overwrite** (`<path>.<ts>.bak`) + **audit every write** (`FILE_WRITE`)
- [x] 1 MB read cap; rate-limited like ssh/deploy
- [x] Contract types `FileEntryDTO` / `DirListing` / `FileContent` / `WriteResult` (both repos)

---

## 1b. Server — Phase 2+ (current iteration)

### Auth & roles
- [x] `User` model + `Role` (OWNER/MEMBER); first registrant becomes OWNER
- [x] `modules/auth` — register/login/me (bcrypt + JWT), `middleware/auth.ts` (`requireAuth`/`requireOwner`)
- [x] All `/api/*` routes (except `/auth`, `/ping`, `/internal`) require a Bearer token
- [x] **Socket.IO authenticated** via JWT in the handshake (`io.use`)
- [x] Role-gated destructive commands (MEMBER blocked from 🔴 danger)
- [ ] ⚠️ `requireOwner` not yet applied to server/file/deploy mutation routes (see Remaining)

### Remember-password / per-session unlock
- [x] `encryptedPassword` nullable + `rememberPassword` flag; password optional at rest
- [x] Transient password via `x-vps-password` header → `AsyncLocalStorage` (HTTP) / socket payload
- [x] `getSshTarget` resolves stored OR transient password; 428 when missing

### Metrics + charts
- [x] Richer parser: load(1/5/15), swap, procs, net rx/tx (rate-derived), per the contract
- [x] Background collector (`jobs/metrics.ts`) for remembered servers + retention prune
- [x] `GET /servers/:id/metrics/history?range=` (SQL downsample) + internal cron endpoint
- [x] In-process scheduler (`METRICS_INTERVAL_SECONDS`) + Render Cron Job path (`CRON_SECRET`)

### Inventory (Phase 2)
- [x] Tables: `SystemInfo`, `WebDomain`, `Service`, `Package`, `CronJob`, `DiskMount`, `CollectionRun`
- [x] One-shot `INVENTORY_COMMAND` + defensive parser (nginx -T, certbot, systemd, pm2, dpkg, ss…)
- [x] `modules/inventory` — `GET /:id`, `GET /:id/packages`, `POST /:id/refresh` (live SSH)
- [x] Background inventory job (`INVENTORY_INTERVAL_SECONDS`) + empty-parse wipe guard

### RAG knowledge (Phase 3 · pgvector)
- [x] `CREATE EXTENSION vector`; `KnowledgeDoc` + `KnowledgeChunk(embedding vector(768))` + HNSW index
- [x] `modules/knowledge` — collect configs/logs → **redact secrets** → chunk → embed (Gemini `text-embedding-004`) → store
- [x] Re-embed only on content-hash change; embed-before-persist (atomic retry safety)
- [x] `searchKnowledge` cosine top-k via `$queryRaw`

### AI assistant (Phase 4)
- [x] `buildServerContext` — inventory + latest metrics + RAG snippets (cited), no SSH
- [x] Chat with **memory** (`ChatMessage`) + `GET/DELETE /ai/chat/:id/history`
- [x] Structured chat reply `{ reply, commands[] }` (≤2 commands) — risk classified server-side
- [x] `utils/commandRisk.ts` — classify safe/caution/danger + hard blocklist + `guardCommand`
- [x] Exec/template guard: danger ⇒ `confirmed`, metachars only for trusted, role-aware

### Notifications (FCM)
- [x] `DeviceToken` + `ServerSubscription` models; `modules/notifications` (register/subscription)
- [x] `utils/fcm.ts` (firebase-admin, no-op without `FIREBASE_SERVICE_ACCOUNT`, prunes stale tokens)
- [x] Status-change, threshold (debounced), deploy, and ongoing live-metric (throttled) pushes
- [ ] ⚠️ alert debounce/throttle is in-memory (per-process) — see Remaining

### Performance
- [x] **SSH connection pool** in `ssh-pool.ts` — one warm keep-alive connection per server,
      reused by `exec`/`withSftp`, idle-closed after 60s; terminal/logs keep dedicated connections
- [x] `closeAllConnections()` on graceful shutdown

---

## 2. Client (`Client/`)

### M1–M2 · Bootstrap + infra
- [x] Expo app config (`package.json`, `app.json`, `babel`, `metro`, `tsconfig`)
- [x] NativeWind + dark theme (`tailwind.config.js`, `global.css`, `nativewind-env.d.ts`)
- [x] `src/lib/env.ts` (API_URL, Android 10.0.2.2 default), `queryClient.ts`
- [x] `src/api/client.ts` (fetch wrapper) + `src/api/servers.ts` (Query hooks)
- [x] `src/socket/SocketProvider.tsx`
- [x] `src/types/contract.ts` (mirror of Server)
- [x] `app/_layout.tsx` (providers + dark Stack)

### M3–M4 · Servers
- [x] `app/index.tsx` — servers list (loading/error/empty/refresh) + header "+ Add"
- [x] `app/servers/[id]/index.tsx` — detail + live metric cards + action buttons + delete
- [x] `components/StatusBadge.tsx`, `components/MetricCard.tsx`
- [x] **Add / Edit server forms** (`servers/new`, `servers/[id]/edit`) — React Hook Form + validation
- [x] **Delete confirmation** (Alert) + Toast feedback
- [x] `components/FormField.tsx`, `components/ServerForm.tsx`, `components/Toast.tsx`

### M6 · Terminal (Android-first) ⭐
- [x] `assets/terminal.html` (xterm + fit addon, RN bridge)
- [x] `components/TerminalWebView.tsx` (`useTerminal` hook)
- [x] `components/KeyRow.tsx` (Esc/Tab/Ctrl/arrows accessory row)
- [x] `app/servers/[id]/terminal.tsx` (keyboard re-fit)
- [ ] Vendor xterm offline (currently CDN) — optional

### M7–M11 · Remaining screens
- [x] M7 Logs screen — `LogViewer` (subscribe/unsubscribe, type selector, autoscroll, clear)
- [x] M8 Commands screen — `CommandCard` + `CommandOutput` modal, grouped by category, toast
- [x] M9 Deploy screen — trigger + live step timeline from `deploy:log`/`deploy:error`
- [x] M10 AI screen — analyze view + chat + **command confirmation (never auto-execute)**
- [x] **Files screen** — directory browser + code editor (open/edit/save, backup-on-save toast)
- [x] **M11 polish** — shared `Loading`/`EmptyState`/`ErrorState`/`QueryBoundary` (`components/States.tsx`),
      applied to servers list + commands; nav UX: header Activity/+Add, per-server action grid
- [x] **Activity screen** — Audit Log + Command History tabs (`useAuditLog`/`useCommandHistory`)
- [ ] EAS build config
- [x] `src/api/files.ts`, `src/api/activity.ts` hooks

### Phase 2+ screens & infra (current iteration)
- [x] **Auth**: `AuthProvider` + `AuthGate` + `LoginScreen`, token in SecureStore, `Authorization` header, 401→logout
- [x] **Remember-password**: toggle in `ServerForm`, in-memory `vpsPasswords` store, `UnlockGate` per-session prompt
- [x] **Graphs** screen (`servers/[id]/metrics.tsx`) — dependency-free `MetricChart`, range selector
- [x] **Inventory** screen (`servers/[id]/inventory.tsx`) — system/domains/services/disks/cron/packages + live refresh
- [x] **Dashboard** detail screen — embedded trend charts + system/inventory summary
- [x] **AI command UI** — `CommandButton` (🟢🟡🔴), `ConfirmCommandModal`, `CommandRunner` (run/confirm/result), step-by-step auto-feed
- [x] App-wide destructive confirmation (AI, command templates, terminal best-effort line guard)
- [x] **Notifications**: `notifications/push.ts` + `background.ts` (FCM + Notifee, guarded), per-server settings screen, prompt-on-add
- [x] Socket handshake sends JWT; native notification calls guarded (no crash without google-services.json)
- [ ] EAS build config + ship `google-services.json` (see `NOTIFICATIONS_SETUP.md`)

---

## 3. Verification / Ops
- [x] `Server`: `npm install` → `prisma generate` → `typecheck` — **PASS (0 errors)**
- [x] `Client`: `npm install` → `typecheck` — **PASS (0 errors)**
  - Fix applied: pinned `nativewind@4.1.23` + added `react-native-reanimated@~3.16.1`
    so `react-native-css-interop` hoists to top level (its `className` types now resolve).
- [ ] `prisma migrate` against a real Postgres
- [ ] End-to-end on Android: add server → metrics → terminal → logs → command → deploy → AI

---

## Known notes / risks
- Auth is enforced (REST + sockets). First registered user is OWNER.
- Terminal xterm.js loads from **CDN** (needs device internet); inline into `terminal.html` for offline.
- Metric/inventory parsers tuned for Debian/Ubuntu; nginx/SSL parsing is best-effort regex.
- Background metrics/inventory/notifications only run for **remembered-password** servers (collector needs stored creds).
- Push notifications + the Android live-metric badge need a **custom build** + `google-services.json` (not Expo Go).
- pgvector RAG requires the `vector` extension (enabled in the migration; available on Render Postgres).
- Type-sync rule: re-copy `Server/src/types/contract.ts` → `Client/src/types/contract.ts` on contract changes.

---

## Remaining / hardening (open items from code review)
- [ ] Apply `requireOwner` to server/file/deploy/template-create routes (members currently can mutate)
- [ ] Treat command templates as untrusted (don't bypass the sanitizer) / per-resource ownership ACL
- [ ] Switch password encryption from AES-256-CBC → **AES-256-GCM** (add integrity tag)
- [ ] Persist notification alert debounce/throttle state (breaks across instances/restarts)
- [ ] SSH `connect` retry hardening; logout should unregister the device push token
- [ ] Low: bcrypt cost 10→12, await `close()` on shutdown, verify Gemini model id, AuthProvider clear-token only on 401

## Next up (suggested order)
1. `prisma migrate deploy` against real Postgres (auth, inventory, knowledge/pgvector, notifications tables).
2. Add `google-services.json`, `npx expo prebuild --clean`, build Android, test push end-to-end.
3. End-to-end on Android against a real VPS (full flow incl. AI command buttons + confirmation).
4. Work through the hardening list above (start with roles + AES-GCM).
