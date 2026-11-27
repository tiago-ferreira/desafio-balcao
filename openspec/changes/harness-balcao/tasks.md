# Tasks: Harness Engineering do Balcão

## 1. Ambiente e Automação de Ciclo de Vida (Up, Down, Worktrees)

- [x] 1.1 Implementar script de alocação determinística de portas e banco por hash de diretório em `scripts/env-config.sh` e verificar gerando configurações para dois caminhos distintos
- [x] 1.2 Ajustar `prisma/seed.ts` para torná-lo estritamente idempotente com `upsert` e verificar executando o seed duas vezes consecutivas sem erro
- [x] 1.3 Implementar script `scripts/up.sh` (com `npm run up`) que sobe Postgres, aplica migrations, roda seed e inicia API, Worker e Web com gravação de PIDs em `.run/`
- [x] 1.4 Implementar script `scripts/down.sh` (com `npm run down`) que encerra apenas os processos da respectiva cópia e verificar conferindo que processos externos não são afetados
- [x] 1.5 Testar subida simultânea de duas worktrees (`copia-a` e `copia-b`) e validar isolamento de portas, banco de dados e diretório de anexos

## 2. Infraestrutura e Orquestrador dos Gates

- [x] 2.1 Instalar e configurar `dependency-cruiser` com regras para G4, G6 (incluindo `type-only imports`), G7, G8 (incluindo `type-only imports`), G9 e regra própria G11 (repositórios sem HTTP)
- [x] 2.2 Configurar ESLint com regras estritas para G2 (unused vars, imports, no-explicit-any) e regra própria G12 (banimento de console.log)
- [x] 2.3 Instalar e configurar `knip` para validação de G10 (dead code, unused exports e dependências órfãs)
- [x] 2.4 Criar script unificado `scripts/gates.sh` (com `npm run gates`) que roda todas as checagens sem parar na primeira falha e formata a saída em `<RULE_ID> <arquivo>`
- [x] 2.5 Criar arquivos versionados de violação para as regras próprias G11 e G12 em pasta de exemplos e verificar que os gates falham quando aplicadas

## 3. Refatoração do Código Legado

- [x] 3.1 Refatorar rotas em `api/src/http/` eliminando importações de `@prisma/client` e `api/src/repositories/` (G4) e verificar com gate G4
- [x] 3.2 Isolar leituras de `process.env` exclusivamente em `api/src/config/` e `import.meta.env` em `web/src/config/` (G5) e verificar com gate G5
- [x] 3.3 Refatorar serviços em `api/src/services/` eliminando dependências de `express`, `multer` e tipos de `api/src/http/` (G6) e verificar com gate G6
- [x] 3.4 Isolar uso de `openai` exclusivamente em `api/src/integrations/` (G7) e verificar com gate G7
- [x] 3.5 Isolar `web/` de qualquer importação de `api/` (G8) e verificar com gate G8
- [x] 3.6 Eliminar ciclos de importação em `api/src/` e `web/src/` (G9) e verificar com gate G9
- [x] 3.7 Remover código morto, exports e dependências não utilizadas em `api/` e `web/` (G10) e verificar com gate G10
- [x] 3.8 Resolver erros remanescentes de TypeScript (G1) e ESLint (G2) e garantir que testes unitários passem (G3)

## 4. Git Hook Pre-commit e Validação dos Gates

- [x] 4.1 Criar pre-commit hook em `.githooks/pre-commit` executando verificação de tipos e lint, e configurar ativação automática no `up.sh`
- [x] 4.2 Testar bloqueio do pre-commit contra commits intencionais com erro de tipo e variável não utilizada
- [x] 4.3 Executar `bash kit-gates/verificar.sh . "npm run gates"` e validar que todas as violações G1 a G10 são classificadas como `barrada`

## 5. Documentação e Registro de Incidentes

- [x] 5.1 Criar `AGENTS.md` na raiz com no máximo 60 linhas contendo o índice operacional e comandos essenciais
- [x] 5.2 Atualizar `CLAUDE.md` para redirecionar para `AGENTS.md`
- [x] 5.3 Registrar pelo menos 3 incidentes reais ocorridos durante o desenvolvimento em `docs/incidentes.md` com causa, correção e hash de commit
- [x] 5.4 Reescrever `README.md` com todas as seções obrigatórias para humanos (como rodar, seed, gates, decisões e link de incidentes)

## 6. Validação Integrada Final

- [x] 6.1 Executar a suíte de testes caixa-preta oficial (`blackbox/`) contra duas worktrees simultâneas e verificar que ambas passam com 100% de sucesso
- [x] 6.2 Validar ausência total de comentários de supressão (`eslint-disable`, `@ts-ignore`, etc.) na base de código
