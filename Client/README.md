# Pulse — Client

React Native + Expo mobile app for Pulse (VPS management). NativeWind (Tailwind), Expo Router, TanStack Query, socket.io-client, xterm.js-in-WebView terminal.

> Part of the **Pulse** polyrepo. The backend lives in `../Server`. See `../system.md`, `../architecture.md`, `../phase wise roadmap.md`.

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
  _layout.tsx              providers (QueryClient, Socket) + dark theme
  index.tsx                servers list
  servers/[id]/index.tsx   server detail + metrics
  servers/[id]/terminal.tsx terminal
src/
  api/                     fetch client + TanStack Query hooks
  socket/                  Socket.IO provider
  components/              MetricCard, StatusBadge, TerminalWebView, KeyRow
  lib/                     env, queryClient
  types/contract.ts        MIRROR of Server/src/types/contract.ts
```

## Type sync

`src/types/contract.ts` is a verbatim copy of `Server/src/types/contract.ts`.
Re-copy whenever the backend contract changes.
