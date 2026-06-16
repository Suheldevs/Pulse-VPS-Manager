# Pulse — System Overview

> **Pulse** is an AI-assisted VPS management platform. From a React Native mobile app you can register Linux servers, watch live metrics and logs, run an in-app SSH terminal, execute saved command templates, one-click deploy via Git, and get AI analysis of server health.
>
> This document describes **what the system is and does**. For *how it is built* see [`architecture.md`](./architecture.md). For *build order* see [`phase wise roadmap.md`](./phase%20wise%20roadmap.md).

---

## 1. Product Summary

| | |
|---|---|
| **Name** | Pulse |
| **Phase** | Phase 1 MVP |
| **Goal** | Manage one or more VPS servers from a single dark, minimal web dashboard. |
| **Users (P1)** | Single operator / small team on a trusted network. **No auth in Phase 1.** |
| **UI style** | Vercel / Linear — dark, minimal, professional. |
| **Frontend** | **React Native + Expo** with **NativeWind (Tailwind)**, TypeScript. |
| **Repo model** | **Polyrepo** — `pulse-backend` and `pulse-mobile` are separate repositories. Shared types are **duplicated per repo** (kept in sync manually). |

---

## 2. Core Capabilities (Phase 1)

1. **Server management** — add / list / edit / delete VPS servers. Passwords are AES-256 encrypted at rest.
2. **Health & metrics** — on-demand SSH ping that runs `top` / `free` / `df` / `uptime`, parses results into structured JSON, and snapshots them to the DB.
3. **SSH terminal** — full interactive in-app terminal over WebSocket (xterm.js inside a WebView ⇄ Socket.IO ⇄ SSH2 PTY).
4. **Live logs** — stream `pm2`, `nginx`, `syslog`, or a custom path via `tail -f` over WebSocket; multiple concurrent subscriptions.
5. **Command templates** — save reusable commands (e.g. `pm2 restart all`) and one-click run them against any server.
6. **One-click Git deploy** — `git pull → npm install → npm run build → pm2 restart all` executed step-by-step over SSH, streamed live to the UI.
7. **AI assistant (Gemini)** — collects metrics + recent logs, asks Gemini 1.5 Flash to identify issues and suggest fixes (and an optional command); plus a general chat with optional server context.

---

## 3. System Components

```
┌──────────────────────────┐         ┌──────────────────────────────┐
│       pulse-mobile        │         │         pulse-backend         │
│  React Native + Expo      │         │  Node + Express + TS          │
│  TypeScript (strict)      │         │  Prisma  ─────►  PostgreSQL    │
│  NativeWind (Tailwind)    │  REST   │  Socket.IO server             │
│  TanStack Query (REST)    │ ◄─────► │  SSH2 (connection pool)       │
│  socket.io-client (WS)    │   WS    │  Gemini client                │
│  xterm.js in WebView      │         │                               │
└──────────────────────────┘         └───────────────┬──────────────┘
                                                      │ SSH (22)
                                                      ▼
                                          ┌────────────────────────┐
                                          │   Target VPS server(s)  │
                                          │   pm2 · nginx · docker  │
                                          └────────────────────────┘
```

### 3.1 `pulse-mobile` (frontend)
- **React Native + Expo** (managed workflow) + TypeScript, strict mode.
- **NativeWind** (Tailwind CSS for React Native), dark theme matching Linear/Vercel.
- **Expo Router** for file-based navigation.
- **TanStack Query** for REST data fetching/caching.
- **socket.io-client** for terminal, logs, and deploy streams.
- **xterm.js hosted in a `react-native-webview`** for the interactive terminal (xterm.js does not run natively in RN; the WebView bridges keystrokes ⇄ Socket.IO).
- Screens: Servers list, Server detail (metrics), Terminal, Logs, Commands, Deploy, AI assistant.

### 3.2 `pulse-backend` (API)
- Node.js + Express + TypeScript, strict mode.
- Modular structure: `src/modules/<feature>/` (servers, ssh, commands, logs, deploy, ai).
- Prisma ORM over PostgreSQL.
- Socket.IO attached to the same HTTP server.
- SSH2 connection pool for all remote execution.
- Gemini 1.5 Flash client for AI analysis.
- Zod validation on every input; AES-256-CBC for stored passwords.

### 3.3 PostgreSQL
Three tables (Phase 1): `Server`, `CommandTemplate`, `ServerMetric`. See [`architecture.md`](./architecture.md) for the schema.

### 3.4 Target VPS
Any Linux host reachable over SSH with `pm2` / `nginx` / `docker` typically installed. Pulse never installs an agent in Phase 1 — it connects with username + (encrypted) password over SSH2.

---

## 4. Data Flow

```
Browser (pulse-web)
   │
   ├── REST  ──►  Express routes  ──►  SSH2  ──►  VPS        (CRUD, exec, deploy trigger, AI)
   │
   └── WS    ──►  Socket.IO       ──►  SSH stream ──► VPS    (live terminal, live logs, deploy logs)
```

- **Synchronous / request-response** work (CRUD, single command exec, status snapshot, AI analyze) → REST.
- **Streaming / long-lived** work (terminal session, `tail -f` logs, multi-step deploy output) → Socket.IO.

---

## 5. Security Model (Phase 1)

| Concern | Phase 1 decision |
|---|---|
| **Authentication** | None. Pulse assumes a local/trusted network. **Do not expose the backend publicly without adding auth (Phase 2).** |
| **Password storage** | VPS passwords AES-256-CBC encrypted in PostgreSQL. Plaintext passwords are **never** logged or returned in API responses. |
| **Secrets** | All keys via `process.env.*`; nothing hardcoded. `ENCRYPTION_KEY` is a 32-byte hex string. |
| **Command injection** | All commands sent to SSH exec are sanitized (strip/escape `; && || ` `` ` `` `$` etc. unless explicitly needed). |
| **Rate limiting** | `express-rate-limit` on `/api/ssh/*` and `/api/deploy/*`. |
| **Transport** | HTTPS/WSS in production (terminate at a reverse proxy). The Expo app must talk to the backend over HTTPS in release builds. |

> ⚠️ Because Phase 1 has no auth, treat the deployment as privileged-internal-tool only. Auth + RBAC arrive in Phase 2.

---

## 6. External Dependencies

| Dependency | Purpose | Notes |
|---|---|---|
| PostgreSQL | Primary datastore | Local or managed. |
| Google Gemini API | AI analysis & chat | `GEMINI_API_KEY` from Google AI Studio; model `gemini-1.5-flash`. |
| Target VPS SSH | Remote execution | Standard OpenSSH on port 22 (configurable). |

---

## 7. Out of Scope for Phase 1

Deferred to later phases (see roadmap §Phase 2/3):
- Auth, users, organizations, teams, RBAC.
- VPS agent (token-based, replaces SSH password).
- Push / email alerts and background monitoring cron.
- Autonomous AI DevOps healing.
- Multi-cloud provider adapters, billing, audit logs.

---

## 8. Differences From the Original Build Doc

This system is adapted from *VPS AI Manager — Backend Build Document v1.0*. Intentional changes:

| Original (doc) | Pulse |
|---|---|
| Name: VPS AI Manager | **Pulse** |
| Monorepo (`apps/*` + `packages/shared`) | **Polyrepo** (`pulse-backend`, `pulse-mobile`); types duplicated per repo |
| Client: React Native (Expo) mobile | **React Native + Expo + NativeWind** (kept; not web) |
| Same backend stack | Unchanged (Node/Express/TS/Prisma/Socket.IO/SSH2/Gemini) |
