#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
# shellcheck source=scripts/env-config.sh
source "$SCRIPT_DIR/env-config.sh"

cd "$ROOT_DIR"

kill_pid_tree() {
  local pid=$1
  if [ -z "$pid" ]; then return 0; fi
  if ! kill -0 "$pid" 2>/dev/null; then return 0; fi
  
  local children
  children=$(pgrep -P "$pid" 2>/dev/null || true)
  for child in $children; do
    kill_pid_tree "$child"
  done
  kill -TERM "$pid" 2>/dev/null || true
  sleep 0.1
  kill -9 "$pid" 2>/dev/null || true
}

if [ -d "$RUN_DIR" ]; then
  for pid_file in "$RUN_DIR"/*.pid; do
    if [ -f "$pid_file" ]; then
      pid=$(cat "$pid_file" 2>/dev/null || true)
      if [ -n "$pid" ]; then
        kill_pid_tree "$pid"
      fi
      rm -f "$pid_file"
    fi
  done
fi

# Libera as portas se ainda estiverem ocupadas
if command -v fuser >/dev/null 2>&1; then
  fuser -k "${API_PORT}/tcp" >/dev/null 2>&1 || true
  fuser -k "${WEB_PORT}/tcp" >/dev/null 2>&1 || true
fi

echo "Balcão encerrado para esta cópia (${ROOT_DIR})."
