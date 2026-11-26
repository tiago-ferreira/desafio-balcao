# Design: Harness Engineering do Balcão

## Context

O Balcão é composto por uma API Node/Express com Prisma ORM conectando a um Postgres, um worker em background para triagem de chamados via IA, e uma aplicação React com Vite no front-end. O repositório original foi concebido para uma única instância com configurações fixas e manuais (portas 4000 e 5173, banco único `balcao`, pasta de uploads estática). Além disso, diversas regras de fronteira de camadas são violadas na base de código legada.

Consulte `proposal.md` para a motivação completa e `specs/` para os contratos de comportamento.

## Goals / Non-Goals

**Goals:**
- Prover isolamento determinístico para execução paralela de múltiplas worktrees sem colisão de portas, banco de dados ou arquivos de anexos.
- Fornecer comandos de ciclo de vida atômicos: subida (`up.sh`) e descida (`down.sh`) em comando único.
- Garantir que a suíte de testes caixa-preta oficial passe sem regressões contra qualquer cópia.
- Implementar e passar em todas as invariantes G1 a G10 e 2 regras customizadas (G11 e G12) com saída compatível com o `kit-gates/verificar.sh`.
- Ativar git hook de pre-commit automaticamente após a subida.
- Documentar a interface para agentes em `AGENTS.md` (<= 60 linhas).

**Non-Goals:**
- Não alterar o contrato HTTP público da API (rotas, status, bodies e headers devem permanecer idênticos).
- Não criar novas features de negócio nem corrigir supostos bugs visuais/de negócio preexistentes.
- Não substituir as tecnologias base (Express, Prisma, Postgres, React, Vite).
- Não gerenciar infraestrutura em nuvem, CI/CD externa ou múltiplos hosts (o foco é o ambiente local/worktrees).

## Decisions

### 1. Isolamento de Worktrees via Hash do Diretório
- **Decisão**: Calcular um hash determinístico curto baseado no caminho absoluto do diretório da worktree (ex.: `cksum` ou primeiros caracteres de hash).
  - Porta da API: `4000 + offset`
  - Porta do Web: `5173 + offset`
  - Nome do banco de dados: `balcao_<offset>`
  - Pasta de anexos: `.storage/<offset>/anexos`
  - PIDs dos processos: `.run/api.pid`, `.run/worker.pid`, `.run/web.pid`
- **Alternativas consideradas**:
  - *Alocação aleatória de portas em tempo de execução*: Descartada por não ser determinística e dificultar conexões estáveis durante sessões do agente.
  - *Múltiplos containers docker de Postgres*: Descartada pelo overhead excessivo de memória/CPU ao rodar 3+ containers de banco simultâneos.

### 2. Postgres Compartilhado com Bancos Dedicados
- **Decisão**: Usar um único container Postgres (via Docker Compose) mapeado na porta 5432 padrão. O script de subida executa um comando SQL `CREATE DATABASE balcao_<offset>` caso o banco não exista, gerando um `DATABASE_URL` exclusivo para a cópia.
- **Alternativas consideradas**:
  - *Bancos SQLite por worktree*: Descartada porque o sistema base utiliza Postgres e features específicas do Prisma com Postgres.

### 3. Idempotência do Seed
- **Decisão**: Ajustar `prisma/seed.ts` para utilizar `prisma.user.upsert` baseado no campo único de e-mail (admin, atendente, cliente), e criar chamados/dados iniciais apenas se ainda não existirem.
- **Alternativas consideradas**:
  - *Truncate de tabelas a cada seed*: Descartada pois causaria perda de dados se o comando de subida fosse acionado em um ambiente com chamados de teste já criados.

### 4. Orquestrador de Gates e Matriz de Ferramentas
- **Decisão**: Criar um orquestrador (`scripts/gates.sh` ou runner TypeScript) que executa todas as suítes e formata o resultado final no padrão `<RULE_ID> <arquivo>`.
  - **G1 (Tipagem)**: `tsc --noEmit` em `api/` e `web/`.
  - **G2 (Lint)**: ESLint configurado com `@typescript-eslint/no-explicit-any`, `no-unused-vars` e `unused-imports`.
  - **G3 (Testes Unitários)**: Execução da suíte unitária da API (`api/src/**/*.test.ts`).
  - **G4, G6, G7, G8, G9 (Fronteiras e Ciclos)**: `dependency-cruiser`. Ele analisa a AST do TypeScript, suporta regras estritas de `type-only imports` (G6 e G8) e detecta dependências circulares (G9).
  - **G5 (Isolamento de Variáveis de Ambiente)**: `dependency-cruiser` ou verificação estática via script/regex para garantir `process.env` restrito a `api/src/config/` e `import.meta.env` a `web/src/config/`.
  - **G10 (Dead Code & Deps Órfãs)**: `knip` para detectar arquivos não utilizados, exports mortos e dependências não utilizadas em `package.json`.
  - **G11 (Regra Própria - Repositórios sem HTTP)**: `dependency-cruiser` proibindo `api/src/repositories/` de importar `express`, tipos HTTP ou `api/src/http/`.
  - **G12 (Regra Própria - Banimento de console.*)**: ESLint `no-console` em `api/src/` e `web/src/`, permitindo logs apenas via serviço de log dedicado ou em testes.

### 5. Hook Pre-commit Automático
- **Decisão**: Versionar os hooks em `.githooks/` e configurar `git config core.hooksPath .githooks` durante a execução do script `up.sh`.
- **Alternativas consideradas**:
  - *Husky*: Descartada para evitar dependências extras e problemas com permissões de execução em clones limpos.

## Risks / Trade-offs

- **[Conflito de portas se o hash colidir]** → Mitigado utilizando verificação adicional de porta aberta com fallback incremental caso a porta já esteja ocupada.
- **[Refatoração de rotas e services quebrar suíte blackbox]** → Mitigado executando a suíte de testes caixa-preta oficial a cada refatoração de camada.
- **[Knip reportar falso positivo em arquivos de configuração ou seeds]** → Mitigado com configuração explícita de entrypoints no `knip.json`.
