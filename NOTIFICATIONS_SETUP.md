# Push Notifications — Setup Guide

Firebase Cloud Messaging (FCM) push, with an **ongoing live-metrics notification** on Android.
Built with `@react-native-firebase/*` + `@notifee/react-native` (client) and `firebase-admin` (server).

> ⚠️ This requires a **custom dev build / EAS build** — it will NOT work in Expo Go.

## 1. Firebase project
1. Create a Firebase project at https://console.firebase.google.com.
2. Add an **Android app** with package `co.quippy.pulse`. Download **`google-services.json`** and place it at `Client/google-services.json`.
3. (iOS later) Add an iOS app with bundle id `co.quippy.pulse`, download `GoogleService-Info.plist`, and add the APNs key under Project Settings → Cloud Messaging.

## 2. Server credentials
1. Firebase Console → Project Settings → **Service accounts** → *Generate new private key* → downloads a JSON.
2. Set it as a single-line env var on the server (Render → Environment):
   ```
   FIREBASE_SERVICE_ACCOUNT={"type":"service_account","project_id":"...", ... }
   ```
   (Paste the whole JSON as the value.) If unset, the server logs instead of sending — safe no-op.
3. Optional: `LIVE_NOTIFY_INTERVAL_SECONDS` (default 120) — min seconds between live-metric pushes per server.

## 3. Build the app
```bash
cd Client
# regenerate native projects with the new config plugins + google-services.json
npx expo prebuild --clean
# run a dev build on a device/emulator
npx expo run:android
```

## 4. How it works
- On adding a server (or via **Server → Notifications**), the app asks for permission, fetches the FCM token, and `POST`s it to `/api/notifications/register`.
- Per-server toggles (`/api/notifications/subscription/:id`): status changes, threshold alerts (CPU/RAM/Disk %), deploy results, and the **ongoing live-metric notification**.
- The server's metrics collector (remembered servers, background) evaluates thresholds + status transitions and pushes a **data-only** message each cycle for live metrics; the app updates a sticky Notifee notification in place.

## Platform notes
- **Android**: full support incl. the ongoing live-metric badge.
- **iOS**: discrete alert pushes only (no live badge). Needs the APNs key from step 1.
- Background live updates are throttled by the OS (Doze/FCM) — cadence is "every few minutes", not per-second.
- Background collection only runs for servers whose password is **remembered** (the collector needs stored credentials).
