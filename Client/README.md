# Pulse — Client

React Native + Expo mobile app for Pulse (VPS management). NativeWind (Tailwind), Expo Router,
TanStack Query, socket.io-client, xterm.js-in-WebView terminal, JWT auth (SecureStore),
react-native-firebase + Notifee push notifications.

> Part of the **Pulse** polyrepo. The backend lives in `../Server`. See `../system.md`,
> `../architecture.md`, and `../NOTIFICATIONS_SETUP.md` (push setup + custom build).

> **Auth:** the app opens to a login screen; register an account (first one is OWNER).
> The JWT is stored in SecureStore and sent on every request + socket handshake.

## Setup

```bash
npm install
npm run android      # Android emulator (priority target)
# or
npm start            # Expo dev server, scan QR with Expo Go
```

## Pointing at the backend

The app talks to the backend at `API_URL` (see `src/lib/env.ts`):

| Scenario | Value |
|---|---|
| Android emulator | `http://10.0.2.2:4000` (default, set in `app.json` → `extra.apiUrl`) |
| Physical device | set `EXPO_PUBLIC_API_URL=http://<your-LAN-ip>:4000` before `npm start` |
| iOS simulator | `http://localhost:4000` |

Make sure `../Server` is running (`npm run dev`).

## Terminal (Android-first)

The interactive terminal renders xterm.js inside a `react-native-webview` (`assets/terminal.html`)
bridged to the backend SSH PTY over Socket.IO. An on-screen accessory key row supplies
Esc/Tab/Ctrl/arrows that Android soft keyboards lack. See `../architecture.md` §8.1.

> The POC loads xterm.js from CDN (needs internet on the device). To run fully offline,
> inline xterm + the fit addon into `assets/terminal.html`.

## Structure

```
app/                       Expo Router screens
  _layout.tsx              Auth + Toast + Socket + CommandRunner providers, AuthGate, dark Stack
  index.tsx                servers list
  servers/[id]/index.tsx   server dashboard (metrics + trend charts + system/inventory summary)
  servers/[id]/            terminal · logs · deploy · metrics (graphs) · inventory · notifications · edit
  ai/index.tsx             AI chat with command buttons + step-by-step
  files/ · commands/ · activity/
src/
  api/                     fetch client (auth + x-vps-password headers) + Query hooks
  auth/                    AuthProvider, AuthGate, LoginScreen
  socket/                  Socket.IO provider (JWT in handshake)
  notifications/           push.ts (FCM/Notifee) + background.ts handler
  components/              MetricCard, MetricChart, StatusBadge, TerminalWebView, KeyRow,
                           CommandButton, CommandRunner, ConfirmCommandModal, UnlockGate
  lib/                     env, queryClient, authToken, vpsPasswords, commandRisk
  types/contract.ts        MIRROR of Server/src/types/contract.ts
```

## Notifications & build

Push (incl. the Android ongoing live-metric notification) uses `@react-native-firebase/*` +
`@notifee/react-native` — these need a **custom dev/EAS build** and `google-services.json`
(won't work in Expo Go). The native calls are guarded, so the app still runs without them.
Full steps: `../NOTIFICATIONS_SETUP.md`.

## Type sync

`src/types/contract.ts` is a verbatim copy of `Server/src/types/contract.ts`.
Re-copy whenever the backend contract changes.
