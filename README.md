# Pulse

AI-assisted VPS management from a React Native mobile app. Register Linux servers, watch
live metrics with history charts, browse a full system **inventory** (domains/SSL,
services, packages, cron, disks), run an in-app SSH terminal, edit files, save command
templates, one-click Git deploy, and chat with a **context-aware Gemini assistant** that
suggests one-click commands (risk-classified, with confirmation for destructive ones).
Includes **JWT auth + roles**, and **Firebase push notifications** (status / threshold /
deploy alerts + an Android live-metric notification).

**Polyrepo** (two independent apps in this workspace):

| Folder | What | Stack |
|---|---|---|
| [`Server/`](./Server) | Backend API | Node + Express + TypeScript + Prisma + PostgreSQL + Socket.IO + SSH2 + Gemini |
| [`Client/`](./Client) | Mobile app | React Native + Expo + NativeWind (Tailwind), Expo Router, TanStack Query |

## Docs

- [`RUN.md`](./RUN.md) — **step-by-step: get the app running locally** (start here)
- [`system.md`](./system.md) — product overview, capabilities, security model
- [`architecture.md`](./architecture.md) — stack, schema, REST + Socket.IO contracts, terminal design (§8.1)
- [`phase wise roadmap.md`](./phase%20wise%20roadmap.md) — build order, Phase 1 tasks + mobile track
- [`PROGRESS.md`](./PROGRESS.md) — what's built vs. todo (kept current) · [`PHASE2_DESIGN.md`](./PHASE2_DESIGN.md) — original Phase 2 plan
- [`NOTIFICATIONS_SETUP.md`](./NOTIFICATIONS_SETUP.md) — Firebase/FCM push setup + Android build steps

> Note: `architecture.md` / `system.md` describe the original Phase 1 design. The app has
> since grown (auth, inventory, RAG, notifications, SSH pooling) — `PROGRESS.md` is the
> authoritative status.

## Quick start

> Full walkthrough with troubleshooting: **[`RUN.md`](./RUN.md)**. The short version:

**Backend — Docker (boots Postgres + API + migrations in one command):**
```powershell
cd Server
copy .env.example .env        # set a 64-hex ENCRYPTION_KEY (see RUN.md Step 3)
docker compose up --build     # http://localhost:4000
```

**Backend — manual (no Docker):**
```powershell
cd Server
npm install
copy .env.example .env        # fill DATABASE_URL, ENCRYPTION_KEY, JWT_SECRET, GEMINI_API_KEY
npm run prisma:migrate        # applies all migrations
npm run dev                   # http://localhost:4000
```
> `JWT_SECRET` (≥16 chars) is now **required**. `GEMINI_API_KEY` and `FIREBASE_SERVICE_ACCOUNT`
> are optional (AI and push features degrade gracefully without them).

**Mobile (new terminal):**
```powershell
cd Client
npm install
npm run android               # emulator reaches backend via 10.0.2.2:4000
# physical phone: $env:EXPO_PUBLIC_API_URL="http://<PC-LAN-IP>:4000"; npm start
```

### TL;DR — after first-time setup
```powershell
# Terminal A
cd Server;  npm run dev
# Terminal B
cd Client;  npm run android
```

## Status

- ✅ **Core**: servers CRUD + AES password encryption (+ optional "remember password" /
  per-session unlock), SSH exec/metrics, command templates, one-click deploy, Socket.IO
  terminal + log streaming, SFTP file manager.
- ✅ **Metrics**: richer set (CPU/load/RAM/swap/disk/network/procs), background collector,
  history API + in-app trend charts, retention/downsampling.
- ✅ **Inventory** (system, domains/SSL, services, packages, cron, disks) collected over SSH.
- ✅ **AI**: context-aware Gemini chat with memory, RAG over configs/logs (pgvector),
  one-click **command buttons** with server-side risk classification + confirmation.
- ✅ **Auth**: JWT login/register (first user = OWNER, others MEMBER), role-gated destructive
  commands, authenticated REST **and** sockets.
- ✅ **Notifications**: Firebase/FCM — status, threshold, deploy alerts + an Android ongoing
  live-metric notification ([`NOTIFICATIONS_SETUP.md`](./NOTIFICATIONS_SETUP.md)).
- ✅ **Performance**: per-server SSH **connection pooling** (warm, keep-alive, idle-closed).
- ⏳ See `PROGRESS.md` → "Remaining / hardening" for the open items (role coverage on all
  routes, AES-GCM, multi-instance alert state, etc.).

> Auth is now enforced on every API route and socket. Run `prisma migrate deploy` (the
> schema added auth, inventory, knowledge/pgvector, and notification tables).

## Type sync rule

`Server/src/types/contract.ts` is the source of truth; `Client/src/types/contract.ts` is a
verbatim mirror. Re-copy when the contract changes.
