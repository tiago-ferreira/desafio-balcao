#!/usr/bin/env bash
# scripts/env-config.sh - Alocação determinística de portas, banco e diretórios por worktree

get_root_dir() {
  local target="${1:-}"
  if [ -n "$target" ]; then
    if [ -d "$target" ]; then
      (cd "$target" && pwd -P)
    else
      echo "$target"
    fi
  else
    local script_dir
    script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
    (cd "$script_dir/.." && pwd -P)
  fi
}

ROOT_DIR="$(get_root_dir "${1:-}")"

# Calcula offset determinístico com cksum (POSIX standard)
CHECKSUM=$(printf "%s" "$ROOT_DIR" | cksum | awk '{print $1}')
OFFSET=$(( (CHECKSUM % 400) + 10 ))

# Portas e identificadores isolados
API_PORT=$(( 4000 + OFFSET ))
WEB_PORT=$(( 5173 + OFFSET ))
DB_NAME="balcao_${OFFSET}"
POSTGRES_PORT="${POSTGRES_PORT:-5432}"
DATABASE_URL="postgresql://balcao:balcao@localhost:${POSTGRES_PORT}/${DB_NAME}"
DATABASE_URL_TEST="postgresql://balcao:balcao@localhost:${POSTGRES_PORT}/${DB_NAME}_test"
UPLOAD_DIR="${ROOT_DIR}/.storage/anexos_${OFFSET}"
RUN_DIR="${ROOT_DIR}/.run"
API_URL="http://localhost:${API_PORT}"
WEB_URL="http://localhost:${WEB_PORT}"

export ROOT_DIR OFFSET API_PORT WEB_PORT DB_NAME DATABASE_URL DATABASE_URL_TEST UPLOAD_DIR RUN_DIR API_URL WEB_URL

# Se executado diretamente (não via source), exibe as variáveis
if [ "${BASH_SOURCE[0]}" = "$0" ]; then
  cat <<EOF
ROOT_DIR=${ROOT_DIR}
OFFSET=${OFFSET}
API_PORT=${API_PORT}
WEB_PORT=${WEB_PORT}
DB_NAME=${DB_NAME}
DATABASE_URL=${DATABASE_URL}
DATABASE_URL_TEST=${DATABASE_URL_TEST}
UPLOAD_DIR=${UPLOAD_DIR}
RUN_DIR=${RUN_DIR}
API_URL=${API_URL}
WEB_URL=${WEB_URL}
EOF
fi
