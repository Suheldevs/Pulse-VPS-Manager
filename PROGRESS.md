# Pulse — Progress Tracker

> Living checklist of what's built and what's left. Update as you go.
> Last updated: 2026-06-16 — Tasks 1–5 (mobile), tests, and audit/history all done & verified.

**Stack:** React Native + Expo + NativeWind (Client) · Node + Express + TS + Prisma + PostgreSQL + Socket.IO + SSH2 + Gemini (Server)
**Model:** Polyrepo — `Server/` + `Client/` · types duplicated per repo · **no auth in Phase 1**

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
- **No auth in Phase 1** — trusted-network only until Phase 2.
- Terminal xterm.js loads from **CDN** (needs device internet); inline into `terminal.html` for offline.
- Metric parser tuned for Debian/Ubuntu (`top`/`free -m`/`df -BG`); other distros may need tweaks.
- Type-sync rule: re-copy `Server/src/types/contract.ts` → `Client/src/types/contract.ts` on contract changes.

---

## Next up (suggested order)
1. Run `prisma migrate dev` against a real Postgres (now also creates `AuditLog` + `CommandHistory`).
2. End-to-end test on Android against a real VPS (the full flow).
3. M11 polish + EAS build config.
4. Phase 2: see `PHASE2_DESIGN.md` (monitoring worker + FCM/email notifications).
