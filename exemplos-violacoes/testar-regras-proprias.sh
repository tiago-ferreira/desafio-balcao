#!/usr/bin/env bash
set -u

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
cd "$ROOT_DIR"

echo "=== Testando Regra G11 (Repositório importando Express) ==="
cp exemplos-violacoes/G11-repositorio-importa-express/violacao.ts.modelo api/src/repositories/violacao-g11.ts
saida_g11=$(npm run gates 2>&1 || true)
rm -f api/src/repositories/violacao-g11.ts

if echo "$saida_g11" | grep -q "G11 api/src/repositories/violacao-g11.ts"; then
  echo "OK: Regra G11 barrou a violação com sucesso!"
else
  echo "FALHA: Regra G11 não barrou a violação."
  echo "$saida_g11"
  exit 1
fi

echo "=== Testando Regra G12 (console.log em produção) ==="
cp exemplos-violacoes/G12-console-em-producao/violacao.ts.modelo api/src/services/violacao-g12.ts
saida_g12=$(npm run gates 2>&1 || true)
rm -f api/src/services/violacao-g12.ts

if echo "$saida_g12" | grep -q "G12 api/src/services/violacao-g12.ts"; then
  echo "OK: Regra G12 barrou a violação com sucesso!"
else
  echo "FALHA: Regra G12 não barrou a violação."
  echo "$saida_g12"
  exit 1
fi

echo "=== SUCESSO: Todas as regras próprias (G11 e G12) foram testadas e barradas! ==="
