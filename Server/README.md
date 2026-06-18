# Pulse — Server

Backend API for Pulse (VPS management). Node.js + Express + TypeScript + Prisma + PostgreSQL + Socket.IO + SSH2 + Gemini.

> Part of the **Pulse** polyrepo. The mobile client lives in `../Client`. See `../system.md`, `../architecture.md`, `../phase wise roadmap.md`.

## Setup

```bash
npm install
cp .env.example .env          # then fill in real values
# generate an encryption key:
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
npm run prisma:migrate        # applies all migrations (enables pgvector, creates all tables)
npm run seed                  # default command templates (optional)
npm run dev                   # http://localhost:4000
```

Health check: `GET /ping` → `{ "status": "ok" }`.
**Auth:** all `/api/*` routes (except `/api/auth`, `/ping`, `/api/internal`) require a Bearer
token. Register the first account via `POST /api/auth/register` — it becomes the **OWNER**.

## Environment

| Var | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string (needs the `vector` extension for RAG) |
| `ENCRYPTION_KEY` | 64 hex chars (32 bytes) for AES-256-CBC of stored SSH passwords |
| `JWT_SECRET` | **required**, ≥16 chars — signs auth tokens |
| `JWT_EXPIRES_IN` | token lifetime (default `30d`) |
| `GEMINI_API_KEY` | Google AI key — enables AI chat/analyze + embeddings (optional; degrades to no-op) |
| `FIREBASE_SERVICE_ACCOUNT` | service-account JSON (string) for FCM push (optional; no-op if unset) |
| `LIVE_NOTIFY_INTERVAL_SECONDS` | min seconds between live-metric pushes per server (default 120) |
| `METRICS_INTERVAL_SECONDS` | background metrics cadence; `0` disables in-process scheduler (default 60) |
| `METRICS_RETENTION_DAYS` | raw-metric retention (default 7) |
| `INVENTORY_INTERVAL_SECONDS` | background inventory/knowledge cadence; `0` disables (default 21600) |
| `CRON_SECRET` | optional shared secret guarding `/api/internal/collect-*` (Render Cron Job) |
| `PORT` | default 4000 |
| `NODE_ENV` | development \| production \| test |
| `SOCKET_CORS_ORIGIN` | allowed origin(s); `*` in dev |

## REST API

All routes below require `Authorization: Bearer <token>`.

| Method | Path | Notes |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` | JWT; first user = OWNER. `GET /api/auth/me` |
| GET/POST | `/api/servers` | list / create (password AES-encrypted; `rememberPassword` flag) |
| GET/PUT/DELETE | `/api/servers/:id` | passwords never returned |
| GET | `/api/servers/:id/status` | SSH metrics + snapshot (richer set) |
| GET | `/api/servers/:id/metrics/history?range=1h\|6h\|24h\|7d` | downsampled history for charts |
| POST | `/api/ssh/:id/exec` | run one command (`trusted`/`confirmed` flags; danger ⇒ 412) |
| GET | `/api/ssh/:id/metrics` | parsed metrics |
| CRUD | `/api/commands` + `/api/commands/:id/run` | templates (`confirmed` for danger) |
| POST | `/api/deploy/:serverId` | streams progress over socket |
| POST | `/api/ai/analyze/:serverId`, `/api/ai/chat` | Gemini; chat returns `{reply, commands[]}` |
| GET/DELETE | `/api/ai/chat/:serverId/history` | chat memory |
| GET | `/api/inventory/:id`, `/:id/packages` · POST `/:id/refresh` | structured inventory |
| POST | `/api/knowledge/:id/refresh` · GET `/:id/search` | RAG over configs/logs (pgvector) |
| POST | `/api/notifications/register`, `/unregister` · GET/PUT `/subscription/:serverId` | FCM |
| POST | `/api/internal/collect-metrics`, `/collect-inventory` | cron-driven (no auth; `CRON_SECRET`) |

## Socket.IO

Authenticated: pass the JWT in the handshake — `io(url, { auth: { token } })`. Unauthenticated
sockets are rejected.

Client→Server: `terminal:open/input/resize/close`, `logs:subscribe/unsubscribe`, `deploy:start`.
Server→Client: `terminal:output/closed`, `logs:data`, `deploy:log/error`, `server:status`.

See `src/types/contract.ts` for exact payloads (mirror into `Client/src/types/contract.ts`).

## Scripts

`dev` · `build` · `start` · `prisma:migrate` · `prisma:studio` · `seed` · `test` · `typecheck`
