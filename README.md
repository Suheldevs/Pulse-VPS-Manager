# Pulse

AI-assisted VPS management. Register Linux servers, watch live metrics & logs, run an
in-app SSH terminal, save command templates, one-click Git deploy, and get Gemini-powered
health analysis — from a React Native mobile app.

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
- [`PROGRESS.md`](./PROGRESS.md) — what's built vs. todo · [`PHASE2_DESIGN.md`](./PHASE2_DESIGN.md) — Phase 2 plan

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
copy .env.example .env        # fill DATABASE_URL, ENCRYPTION_KEY, GEMINI_API_KEY
npm run prisma:migrate        # type "init" when prompted
npm run dev                   # http://localhost:4000
```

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

## Phase 1 status (scaffolded)

- ✅ Backend: servers CRUD + AES password encryption, SSH exec/metrics, command templates,
  one-click deploy (socket-streamed), Gemini analyze/chat, Socket.IO terminal + log streaming.
- ✅ Mobile: servers list, server detail + live metrics, **Android-first xterm terminal** with
  accessory key row.
- ⏳ Next: add/edit server form, logs screen, commands & deploy & AI screens (see roadmap M7–M11),
  then run `npm install` + `prisma migrate` and test end-to-end on Android.

> **No auth in Phase 1** — run on a trusted network only. Auth/RBAC arrive in Phase 2.

## Type sync rule

`Server/src/types/contract.ts` is the source of truth; `Client/src/types/contract.ts` is a
verbatim mirror. Re-copy when the contract changes.
# Pulse-VPS-Manager
