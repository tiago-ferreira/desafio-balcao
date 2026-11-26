#!/usr/bin/env bash
set -euo pipefail

REPO_A="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
REPO_B="/tmp/copia-b"

echo "=== 1. Preparando worktrees ==="
if [ ! -d "$REPO_B" ]; then
  git worktree add -b teste-b "$REPO_B" main
fi
# Sincroniza scripts atualizados para a copia-b
cp -r "$REPO_A/scripts" "$REPO_B/"
cp "$REPO_A/package.json" "$REPO_B/"

echo "=== 2. Subindo copia-a ==="
(cd "$REPO_A" && ./scripts/up.sh)
source "$REPO_A/scripts/env-config.sh" "$REPO_A"
API_A="$API_URL"
PORT_A="$API_PORT"
UPLOAD_A="$UPLOAD_DIR"
DB_A="$DB_NAME"

echo "=== 3. Subindo copia-b ==="
(cd "$REPO_B" && ./scripts/up.sh)
source "$REPO_B/scripts/env-config.sh" "$REPO_B"
API_B="$API_URL"
PORT_B="$API_PORT"
UPLOAD_B="$UPLOAD_DIR"
DB_B="$DB_NAME"

echo "=== 4. Validando portas e bancos distintos ==="
echo "Copia A: API=$API_A, DB=$DB_A, Anexos=$UPLOAD_A"
echo "Copia B: API=$API_B, DB=$DB_B, Anexos=$UPLOAD_B"

if [ "$PORT_A" -eq "$PORT_B" ]; then
  echo "ERRO: Portas colidiram! ($PORT_A)"
  exit 1
fi
if [ "$DB_A" = "$DB_B" ]; then
  echo "ERRO: Bancos colidiram! ($DB_A)"
  exit 1
fi
if [ "$UPLOAD_A" = "$UPLOAD_B" ]; then
  echo "ERRO: Pastas de anexos colidiram!"
  exit 1
fi

echo "=== 5. Validando que ambas as APIs estao no ar ==="
curl -sf "$API_A/api/health" || { echo "ERRO: API A nao responde"; exit 1; }
curl -sf "$API_B/api/health" || { echo "ERRO: API B nao responde"; exit 1; }
echo "OK: Ambas as APIs respondendo simultaneamente!"

echo "=== 6. Validando isolamento de dados e anexos ==="
# Cria arquivo de anexo na pasta da copia-a
mkdir -p "$UPLOAD_A" "$UPLOAD_B"
echo "conteudo isolado copia-a" > "$UPLOAD_A/teste-isolamento.txt"

if [ -f "$UPLOAD_B/teste-isolamento.txt" ]; then
  echo "ERRO: Arquivo de anexo vazou para a copia B!"
  exit 1
fi
echo "OK: Anexos estritamente isolados!"

echo "=== 7. Validando derrubada isolada (down em copia-b nao afeta copia-a) ==="
(cd "$REPO_B" && ./scripts/down.sh)

# Copia-a DEVE continuar respondendo
curl -sf "$API_A/api/health" || { echo "ERRO: API A caiu apos down na copia B!"; exit 1; }
echo "OK: API A continua respondendo normalmente apos queda da Copia B!"

# Copia-b DEVE ter caido
if curl -sf "$API_B/api/health" >/dev/null 2>&1; then
  echo "ERRO: API B ainda responde apos down!"
  exit 1
fi
echo "OK: API B encerrou corretamente!"

echo "=== 8. Encerrando copia-a ==="
(cd "$REPO_A" && ./scripts/down.sh)
if curl -sf "$API_A/api/health" >/dev/null 2>&1; then
  echo "ERRO: API A ainda responde apos down!"
  exit 1
fi
echo "OK: API A encerrou corretamente!"

echo "=== SUCESSO: Todos os testes de isolamento de worktree passaram! ==="
