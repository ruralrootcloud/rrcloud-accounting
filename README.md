# RRCloud Accounting (MVP)

Monorepo: **Express + MongoDB** API (`server/`) and **Vite + React + Tailwind** client (`client/`).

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

## Scripts

| Command | Description |
|--------|-------------|
| `npm run dev:server` | API with `--watch` |
| `npm run dev:client` | Vite dev server |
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
