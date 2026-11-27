#!/usr/bin/env bash
set -euo pipefail

REPO_A="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
REPO_B="/tmp/copia-b"

echo "=========================================================="
echo "Iniciando Validação de Blackbox em Multi-tenancy Simultâneo"
echo "=========================================================="

echo "=== 1. Preparando worktrees ==="
if [ ! -d "$REPO_B" ]; then
  git worktree add -b teste-b "$REPO_B" main
fi
# Sincroniza scripts e arquivos atualizados para a copia-b
cp -r "$REPO_A/scripts" "$REPO_B/"
cp "$REPO_A/package.json" "$REPO_B/"
cp -r "$REPO_A/api" "$REPO_B/"
cp -r "$REPO_A/web" "$REPO_B/"
cp -r "$REPO_A/blackbox" "$REPO_B/"

echo "=== 2. Subindo copia-a ==="
(cd "$REPO_A" && ./scripts/up.sh)
source "$REPO_A/scripts/env-config.sh" "$REPO_A"
API_A="$API_URL"
PORT_A="$API_PORT"

echo "=== 3. Subindo copia-b ==="
(cd "$REPO_B" && ./scripts/up.sh)
source "$REPO_B/scripts/env-config.sh" "$REPO_B"
API_B="$API_URL"
PORT_B="$API_PORT"

echo "=== 4. Validando portas distintas ==="
echo "Instância A: API em $API_A (Porta $PORT_A)"
echo "Instância B: API em $API_B (Porta $PORT_B)"
if [ "$PORT_A" -eq "$PORT_B" ]; then
  echo "ERRO: Portas colidiram! ($PORT_A)"
  exit 1
fi

echo "=== 5. Executando Blackbox contra Instância A ($API_A) ==="
(cd "$REPO_A/blackbox" && API_URL="$API_A" npm test)

echo "=== 6. Executando Blackbox contra Instância B ($API_B) ==="
(cd "$REPO_B/blackbox" && API_URL="$API_B" npm test)

echo "=== 7. Encerrando ambas as instâncias ==="
(cd "$REPO_B" && ./scripts/down.sh)
(cd "$REPO_A" && ./scripts/down.sh)

echo "=========================================================="
echo "SUCESSO: Ambas as worktrees passaram 100% nos testes caixa-preta!"
echo "=========================================================="
