#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

# -----------------------------
# Config (override via env)
# -----------------------------
: "${DATABASE_URL:=postgres://nepal_user:pick-a-strong-password@localhost:5432/nepal_disaster}"
: "${JWT_SECRET:=dev-secret}"
: "${BACKEND_PORT:=3001}"
: "${FRONTEND_PORT:=5173}"
: "${BASE_PATH:=/}"
: "${VITE_HOST:=127.0.0.1}"

# Whether to (re)install dependencies; set to 1 if you want.
: "${INSTALL_DEPS:=0}"

# Whether to run DB migration via drizzle-kit push.
: "${MIGRATE_DB:=1}"

# Auto-pick next free frontend port if FRONTEND_PORT is taken.
: "${AUTO_FRONTEND_PORT:=1}"

ensure_pnpm() {
  if command -v pnpm >/dev/null 2>&1; then
    echo "pnpm"
    return 0
  fi

  # Use Corepack to create a local pnpm shim (no system-wide symlinks).
  export COREPACK_HOME="$ROOT_DIR/.corepack-home"
  corepack enable --install-directory "$ROOT_DIR/.corepack-bin" pnpm >/dev/null
  echo "$ROOT_DIR/.corepack-bin/pnpm"
}

is_listening() {
  local port="$1"
  lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1
}

choose_frontend_port() {
  local start_port="$1"
  local port="$start_port"
  local i
  for i in $(seq 0 20); do
    if ! is_listening "$port"; then
      echo "$port"
      return 0
    fi
    port=$((port + 1))
  done
  echo "$start_port"
}

PNPM="$(ensure_pnpm)"
echo "Using pnpm: $PNPM"

if [[ "$INSTALL_DEPS" == "1" ]]; then
  "$PNPM" install
fi

export DATABASE_URL
export JWT_SECRET

if [[ "$MIGRATE_DB" == "1" ]]; then
  echo "Running DB migration (drizzle-kit push)..."
  "$PNPM" --filter @workspace/db run push
fi

BACKEND_PID=""
FRONTEND_PID=""

if [[ ! "$AUTO_FRONTEND_PORT" =~ ^(0|false)$ ]]; then
  FRONT_PORT="$(choose_frontend_port "$FRONTEND_PORT")"
else
  FRONT_PORT="$FRONTEND_PORT"
fi

echo "Starting backend on port $BACKEND_PORT..."
if is_listening "$BACKEND_PORT"; then
  echo "Backend already listening on $BACKEND_PORT, skipping start."
else
  (
    export PORT="$BACKEND_PORT"
    export JWT_SECRET="$JWT_SECRET"
    export DATABASE_URL="$DATABASE_URL"
    "$PNPM" --filter @workspace/api-server run start
  ) &
  BACKEND_PID=$!
fi

echo "Starting frontend on port $FRONT_PORT..."
if is_listening "$FRONT_PORT"; then
  echo "Frontend already listening on $FRONT_PORT, skipping start."
else
  (
    cd "$ROOT_DIR/artifacts/disaster-dashboard"
    export PORT="$FRONT_PORT"
    export BASE_PATH="$BASE_PATH"
    export VITE_HOST="$VITE_HOST"
    "$PNPM" exec vite --config vite.config.ts --host "$VITE_HOST" --port "$FRONT_PORT"
  ) &
  FRONTEND_PID=$!
fi

echo "Dev running."
echo "Backend:   http://127.0.0.1:${BACKEND_PORT}/api/healthz"
echo "Frontend:  http://127.0.0.1:${FRONT_PORT}/"

cleanup() {
  if [[ -n "$BACKEND_PID" ]]; then kill "$BACKEND_PID" >/dev/null 2>&1 || true; fi
  if [[ -n "$FRONTEND_PID" ]]; then kill "$FRONTEND_PID" >/dev/null 2>&1 || true; fi
}
trap cleanup INT TERM

wait

