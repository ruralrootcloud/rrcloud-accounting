#!/usr/bin/env bash
# Install npm dependencies for the whole monorepo (client + server workspaces).
# Run from anywhere: ./scripts/install-deps.sh
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$ROOT"

echo "Installing npm dependencies from repo root (workspaces: client, server)..."
npm install
echo "Install finished."
