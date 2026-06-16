# Pulse — Phase 2 Design (Monitoring & Notifications)

> Design for the Phase 2 production features. **Not implemented yet** — these need external
> credentials (Firebase, email provider) and auth (Phase 2). This doc is the build plan.
>
> Already shipped as Phase-1 prep: **audit logs + command history** (`AuditLog`, `CommandHistory`
> models, `src/utils/audit.ts`, `GET /api/activity/audit`, `GET /api/activity/history`).

---

## 1. Background Monitoring Worker

**Goal:** every 30s, poll each server's metrics, persist a `ServerMetric`, evaluate alert rules,
and fire notifications when thresholds trip.

```
cron (30s)
  └─ for each server (concurrency-limited):
       SSH → METRICS_COMMAND → parseMetrics()
       save ServerMetric
       update Server.status (ONLINE/OFFLINE)
       evaluate AlertRules:
         if metric crosses threshold AND not in cooldown:
           create Notification → dispatch (push / email)
```

### New Prisma models
```prisma
model AlertRule {
  id        Int      @id @default(autoincrement())
  serverId  Int?                       // null = applies to all servers
  metric    AlertMetric                // CPU | RAM | DISK | OFFLINE
  operator  String   @default(">")     // > | >= | <
  threshold Float                      // e.g. 90 (percent)
  severity  Severity @default(WARNING) // WARNING | CRITICAL
  channels  String                     // csv: "push,email"
  cooldownSeconds Int @default(900)    // suppress repeat alerts
  enabled   Boolean  @default(true)
  createdAt DateTime @default(now())
}

model Notification {
  id        Int      @id @default(autoincrement())
  serverId  Int?
  ruleId    Int?
  severity  Severity
  title     String
  body      String
  delivered Boolean  @default(false)
  createdAt DateTime @default(now())
  @@index([createdAt])
}

model DeviceToken {       // FCM registration tokens from the mobile app
  id        Int      @id @default(autoincrement())
  token     String   @unique
  platform  String                       // android | ios
  createdAt DateTime @default(now())
}

enum AlertMetric { CPU RAM DISK OFFLINE }
enum Severity    { WARNING CRITICAL }
```

### Worker placement
- `src/workers/monitor.ts` — `startMonitor()` using `setInterval`/`node-cron`; concurrency cap
  (e.g. `p-limit`) so N servers don't open N SSH connections at once.
- Started from `src/index.ts` behind an env flag `ENABLE_MONITOR=true`.
- Reuses existing `exec`, `parseMetrics`, and persists via Prisma — no new SSH code.
- Emits `server:status` over Socket.IO so open dashboards update live (event already in contract).

### Rule evaluation
- Load enabled `AlertRule`s (cache, refresh each tick).
- For each server's fresh metric, check matching rules.
- **Cooldown:** skip if a `Notification` for the same (serverId, ruleId) exists within
  `cooldownSeconds`. Prevents alert storms.

---

## 2. Notification System

```
threshold tripped
   ├─ severity = WARNING  → push (FCM) to registered devices
   └─ severity = CRITICAL → push (FCM) + email (Resend)
```

### Push — Firebase Cloud Messaging
- Backend: `firebase-admin`; send to tokens in `DeviceToken`.
- Mobile: `expo-notifications` + FCM; register token on launch →
  `POST /api/notifications/register { token, platform }`.
- Prune tokens FCM reports as unregistered.

### Email — Resend
- `resend` SDK; `RESEND_API_KEY` env; **CRITICAL only** to avoid noise.
- Template: server name, metric, value vs threshold, timestamp, deep link.

### New env vars
```
ENABLE_MONITOR=true
MONITOR_INTERVAL_MS=30000
FIREBASE_SERVICE_ACCOUNT=<base64 json>   # or GOOGLE_APPLICATION_CREDENTIALS path
RESEND_API_KEY=...
ALERT_EMAIL_TO=ops@example.com
```

### New endpoints
| Method | Path | Purpose |
|---|---|---|
| GET/POST/PUT/DELETE | `/api/alert-rules` | manage thresholds |
| GET | `/api/notifications` | recent notifications |
| POST | `/api/notifications/register` | register a device push token |

---

## 3. Dependencies on Auth (Phase 2)
Monitoring/notifications assume Phase 2 auth so rules, tokens, and notifications scope to a
user/org. Order: **auth + RBAC → device-token registration → monitor worker → notification
dispatch**. See `phase wise roadmap.md` Phase 2.

## 4. Build Order
1. Add Phase 2 Prisma models + migrate.
2. `src/workers/monitor.ts` (metrics poll + persist + `server:status`), flag-gated. *(no alerts yet)*
3. `AlertRule` CRUD + evaluation in the worker; write `Notification` rows.
4. FCM push dispatch + mobile token registration.
5. Resend email for CRITICAL.
6. Mobile: alert-rules screen + notifications inbox; foreground push handling.
