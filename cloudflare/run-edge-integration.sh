#!/usr/bin/env bash
# Runs the real Node backend and the edge Worker under `wrangler dev` (workerd),
# then exercises the edge with cloudflare/edge-integration.mjs.
# Usage: bash cloudflare/run-edge-integration.sh   (WRANGLER=/path/to/wrangler optional)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WRANGLER="${WRANGLER:-npx --yes wrangler@4}"
BACKEND_PORT="${BACKEND_PORT:-3917}"
EDGE_PORT="${EDGE_PORT:-8917}"
cleanup() { kill "${BPID:-}" "${EPID:-}" 2>/dev/null || true; }
trap cleanup EXIT

cd "$ROOT"
PORT="$BACKEND_PORT" node src/server.mjs >/tmp/naw-backend.log 2>&1 & BPID=$!
cd "$ROOT/cloudflare"
$WRANGLER dev --port "$EDGE_PORT" --var "BACKEND_ORIGIN:http://127.0.0.1:$BACKEND_PORT" >/tmp/naw-edge.log 2>&1 & EPID=$!

for i in $(seq 1 60); do
  if curl -sf "http://127.0.0.1:$EDGE_PORT/edge-health" >/dev/null 2>&1 && \
     curl -sf "http://127.0.0.1:$BACKEND_PORT/health" >/dev/null 2>&1; then break; fi
  sleep 1
done
node "$ROOT/cloudflare/edge-integration.mjs" "http://127.0.0.1:$EDGE_PORT"
