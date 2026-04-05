#!/usr/bin/env bash
# Run the API and Vite dev servers together. Requires MongoDB and server/.env for the API.
# Stop both with Ctrl+C.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$ROOT"

pids=()
cleanup() {
  local pid
  for pid in "${pids[@]}"; do
    kill "$pid" 2>/dev/null || true
  done
}
trap cleanup EXIT INT TERM

npm run dev:server & pids+=($!)
npm run dev:client & pids+=($!)

echo "Starting server and client (Ctrl+C to stop both)..."
wait
