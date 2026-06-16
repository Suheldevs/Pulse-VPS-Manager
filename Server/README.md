# Pulse — Server

Backend API for Pulse (VPS management). Node.js + Express + TypeScript + Prisma + PostgreSQL + Socket.IO + SSH2 + Gemini.

> Part of the **Pulse** polyrepo. The mobile client lives in `../Client`. See `../system.md`, `../architecture.md`, `../phase wise roadmap.md`.

## Setup

```bash
npm install
cp .env.example .env          # then fill in real values
# generate an encryption key:
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
npm run prisma:migrate        # creates tables
npm run seed                  # default command templates (optional)
npm run dev                   # http://localhost:4000
```

Health check: `GET /ping` → `{ "status": "ok" }`.

## Environment

| Var | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `ENCRYPTION_KEY` | 64 hex chars (32 bytes) for AES-256-CBC |
| `GEMINI_API_KEY` | Google AI Studio key (optional until AI used) |
| `PORT` | default 4000 |
| `NODE_ENV` | development \| production \| test |
| `SOCKET_CORS_ORIGIN` | allowed origin(s); `*` in dev |

## REST API

| Method | Path | Notes |
|---|---|---|
| GET/POST | `/api/servers` | list / create (password AES-encrypted) |
| GET/PUT/DELETE | `/api/servers/:id` | passwords never returned |
| GET | `/api/servers/:id/status` | SSH metrics + snapshot |
| POST | `/api/ssh/:id/exec` | run one (sanitized) command |
| GET | `/api/ssh/:id/metrics` | parsed metrics |
| CRUD | `/api/commands` + `/api/commands/:id/run` | templates |
| POST | `/api/deploy/:serverId` | streams progress over socket |
| POST | `/api/ai/analyze/:serverId`, `/api/ai/chat` | Gemini |

## Socket.IO

Client→Server: `terminal:open/input/resize/close`, `logs:subscribe/unsubscribe`, `deploy:start`.
Server→Client: `terminal:output/closed`, `logs:data`, `deploy:log/error`, `server:status`.

See `src/types/contract.ts` for exact payloads (mirror into `Client/src/types/contract.ts`).

## Scripts

`dev` · `build` · `start` · `prisma:migrate` · `prisma:studio` · `seed` · `test` · `typecheck`
