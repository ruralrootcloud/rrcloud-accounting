# RRCloud Accounting (MVP)

Monorepo: **Express + MongoDB** API (`server/`), **Vite + React + Tailwind** web client (`client/`), and a separate **Expo + React Native** Android app (`mobile/`).

## Prerequisites

- Node.js 20+
- MongoDB (local or [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)) for the API

## Configuration

### Server

Copy [server/.env.example](server/.env.example) to `server/.env` and set:

- `MONGODB_URI` — connection string. For a local MongoDB with `root` / `changeme` on the `admin` auth DB, use  
  `mongodb://root:changeme@localhost:27017/rrcloud-accounting?authSource=admin`  
  Shell access with the same credentials:  
  `mongosh "mongodb://root:changeme@localhost:27017/rrcloud-accounting?authSource=admin"`
- `JWT_SECRET` — long random string for signing tokens
- `PORT` — optional, default `5021`
- `LOW_STOCK_THRESHOLD` — optional, default `5` (used by dashboard summary)

### Client

Optional: create `client/.env` with `VITE_API_URL` if the API is not proxied in dev (e.g. production build pointing at a separate API host). Leave unset to use relative `/api` URLs (works with the Vite dev proxy).

### Mobile (Expo / Android)

The native app does **not** use the Vite proxy. Copy [mobile/.env.example](mobile/.env.example) to `mobile/.env` and set **`EXPO_PUBLIC_API_URL`** to the full origin of the API (scheme + host + port, no path):

| Where you run the app | Typical `EXPO_PUBLIC_API_URL` |
|------------------------|--------------------------------|
| Production backend | `https://backend-accounting.ruralrootcloud.com` (no trailing slash) |
| Local dev — Android emulator | `http://10.0.2.2:5021` (emulator loopback to your machine; API must listen on all interfaces or localhost) |
| Local dev — physical device on same Wi‑Fi | `http://<your-computer-LAN-IP>:5021` (firewall must allow inbound on the API port) |

For local development, the API default port in this repo is **5021** (see `server/src/index.js`). Start the server (`npm run dev:server`) before launching the app when using a local URL.

**Android emulator / `adb`:** Pressing `a` in Expo needs the [Android SDK](https://developer.android.com/studio) (Android Studio is the usual install) and **`adb`** on your `PATH`. After installing, set the SDK root and platform-tools, for example in `~/.bashrc`:

```bash
export ANDROID_HOME=$HOME/Android/Sdk
export PATH=$PATH:$ANDROID_HOME/platform-tools
```

Use the path shown in Android Studio → **Settings → Languages & Frameworks → Android SDK** (it may be `~/Android/Sdk` or another folder). Restart the terminal, run `adb version`, then `npm run dev:mobile` and press `a` again. If you do not install the SDK, use a **physical device** with [Expo Go](https://expo.dev/go) and scan the QR code instead (no `adb` required).

**Expo and `ANDROID_HOME`:** Some tools look for `~/Android/sdk` (lowercase). If your SDK is only at `~/Android/Sdk`, add a symlink: `ln -sfn "$HOME/Android/Sdk" "$HOME/Android/sdk"`. The `mobile` package runs Expo via [mobile/scripts/expo-with-android-env.sh](mobile/scripts/expo-with-android-env.sh) so `ANDROID_HOME` defaults to `$HOME/Android/Sdk` even when your IDE terminal does not load `~/.bashrc`.

**“No Android connected device / no emulators”:** Create and start a **virtual device** in Android Studio (**Device Manager**), or connect a phone with **USB debugging** enabled. Expo cannot start an emulator until at least one AVD exists.

## Run locally

From the repo root:

```bash
npm install
```

Terminal 1 — API (requires MongoDB running and `server/.env`):

```bash
npm run dev:server
```

Terminal 2 — web app:

```bash
npm run dev:client
```

Open the URL printed by Vite (usually `http://localhost:5020`). The client proxies `/api` to `http://127.0.0.1:5021`.

Terminal 3 — Expo (Android; requires `mobile/.env` with `EXPO_PUBLIC_API_URL` as above):

```bash
npm run dev:mobile
```

Then press `a` in the Expo CLI to open the Android emulator, or scan the QR code with Expo Go on a device.

## Scripts

| Command | Description |
|--------|-------------|
| `npm run dev:server` | API with `--watch` |
| `npm run dev:client` | Vite dev server |
| `npm run dev:mobile` | Expo dev server (`mobile/`) |
| `npm run build -w client` | Production build of the SPA |
| `npm test -w server` | Jest: health check + skipped integration tests by default |
| `npm run test:integration -w server` | Full API integration tests (needs MongoDB) |
| `npm run seed:server` | Seed demo user, transactions, and inventory (needs `server/.env` and MongoDB) |

## Server tests

- **Default** `npm test -w server` runs **GET /api/health** (no database required).
- **Integration** tests are **skipped** unless you set `TEST_MONGODB_URI` to a dedicated test database URI, or set `RUN_INTEGRATION_TESTS=1` to use the default `mongodb://127.0.0.1:27017/rrcloud-accounting-test` (MongoDB must be running).

Example:

```bash
set TEST_MONGODB_URI=mongodb://127.0.0.1:27017/rrcloud-accounting-test
npm test -w server
```

On Windows PowerShell:

```powershell
$env:TEST_MONGODB_URI="mongodb://127.0.0.1:27017/rrcloud-accounting-test"; npm test -w server
```

## API overview

- `POST /api/auth/register`, `POST /api/auth/login`
- `GET/POST/PUT/DELETE /api/transactions` — JWT required; data scoped by user
- `GET/POST/PUT/DELETE /api/inventory` — same
- `GET /api/dashboard/summary` — totals and low-stock list

See [PRD.md](PRD.md) for product scope.
