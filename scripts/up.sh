#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
# shellcheck source=scripts/env-config.sh
source "$SCRIPT_DIR/env-config.sh"

cd "$ROOT_DIR"

mkdir -p "$RUN_DIR" "$UPLOAD_DIR"

# Ativa hook pre-commit automaticamente se estiver em repo git
if [ -d ".git" ] || git rev-parse --git-dir >/dev/null 2>&1; then
  if [ -d ".githooks" ]; then
    git config core.hooksPath .githooks
  fi
fi

# Instala dependências se necessário
if [ ! -d "node_modules" ] || [ ! -x "node_modules/.bin/eslint" ] || [ ! -x "node_modules/.bin/depcruise" ] || [ ! -x "node_modules/.bin/knip" ]; then
  if [ -f "package-lock.json" ]; then
    npm ci --silent || npm install --no-package-lock --silent
  else
    npm install --no-package-lock --silent
  fi
fi
if [ ! -d "api/node_modules" ]; then
  (cd api && (npm ci --silent || npm install --no-package-lock --silent))
fi
if [ ! -d "web/node_modules" ]; then
  (cd web && (npm ci --silent || npm install --no-package-lock --silent))
fi

# Gera .env isolado para api e web
cat <<EOF > api/.env
DATABASE_URL=${DATABASE_URL}
DATABASE_URL_TEST=${DATABASE_URL_TEST}
JWT_SECRET=dev-secret
AI_MODE=fake
OPENAI_API_KEY=
UPLOAD_DIR=${UPLOAD_DIR}
PORT=${API_PORT}
TRIAGE_INTERVAL_MS=2000
CORS_ORIGIN=http://localhost:${WEB_PORT}
EOF

cat <<EOF > web/.env
VITE_API_URL=${API_URL}
EOF

# Sobe postgres compartilhado
docker compose -p balcao up -d db >/dev/null 2>&1

# Aguarda postgres ficar pronto
until docker compose -p balcao exec -T db pg_isready -U balcao >/dev/null 2>&1; do
  sleep 0.5
done

# Cria base de dados isolada para esta worktree se não existir
docker compose -p balcao exec -T db psql -U balcao -d postgres -tc "SELECT 1 FROM pg_database WHERE datname = '${DB_NAME}'" | grep -q 1 || \
docker compose -p balcao exec -T db psql -U balcao -d postgres -c "CREATE DATABASE \"${DB_NAME}\";" >/dev/null 2>&1

# Gera Prisma Client se necessário e executa migrações e seed idempotente
(cd api && npx prisma generate >/dev/null 2>&1)
(cd api && DATABASE_URL="$DATABASE_URL" npx prisma migrate deploy >/dev/null 2>&1)
(cd api && DATABASE_URL="$DATABASE_URL" npm run seed >/dev/null 2>&1)

# Encerra processos anteriores desta cópia se ainda estiverem rodando
"$SCRIPT_DIR/down.sh" >/dev/null 2>&1 || true

# Inicia API com nohup
nohup bash -c "cd '$ROOT_DIR/api' && exec npm run start" </dev/null > "$RUN_DIR/api.log" 2>&1 &
echo $! > "$RUN_DIR/api.pid"

# Inicia Worker com nohup
nohup bash -c "cd '$ROOT_DIR/api' && exec npm run worker" </dev/null > "$RUN_DIR/worker.log" 2>&1 &
echo $! > "$RUN_DIR/worker.pid"

# Inicia Web com nohup
nohup bash -c "cd '$ROOT_DIR/web' && exec npx vite --port '$WEB_PORT' --strictPort --host" </dev/null > "$RUN_DIR/web.log" 2>&1 &
echo $! > "$RUN_DIR/web.pid"

# Aguarda API responder
API_READY=0
for _ in $(seq 1 40); do
  if curl -sf "http://localhost:${API_PORT}/api/health" >/dev/null 2>&1; then
    API_READY=1
    break
  fi
  sleep 0.5
done
if [ "$API_READY" -ne 1 ]; then
  echo "ERRO: API não respondeu em http://localhost:${API_PORT}/api/health. Verifique ${RUN_DIR}/api.log." >&2
  exit 1
fi

# Aguarda Frontend responder
WEB_READY=0
for _ in $(seq 1 30); do
  if curl -sf "http://localhost:${WEB_PORT}" >/dev/null 2>&1; then
    WEB_READY=1
    break
  fi
  sleep 0.5
done
if [ "$WEB_READY" -ne 1 ]; then
  echo "ERRO: Frontend não respondeu em http://localhost:${WEB_PORT}. Verifique ${RUN_DIR}/web.log." >&2
  exit 1
fi

cat <<EOF
==================================================
Balcão iniciado com sucesso!
- API:      ${API_URL}
- Front:    ${WEB_URL}
- Banco:    ${DB_NAME}
- Anexos:   ${UPLOAD_DIR}
==================================================
EOF
