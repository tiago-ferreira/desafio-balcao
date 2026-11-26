# Proposal: Harness Engineering do Balcão

## Why

O Balcão é uma aplicação legada de central de chamados com IA que necessita ser operada em modo multi-agente e desenvolvimento paralelo (SDD / worktrees). Atualmente, a inicialização é manual e frágil (6 passos em 3 terminais), não suporta múltiplas instâncias concorrentes devido a conflitos de portas, banco e armazenamento, e o código viola princípios de arquitetura de camadas e qualidade de código. O harness fornecerá isolamento completo de instâncias, automação determinística de ambiente, gates mecânicos rigorosos (G1 a G10 + regras próprias) e documentação confiável para que agentes e desenvolvedores trabalhem de forma autônoma sem regressões.

## What Changes

- **Ambiente Automatizado e Multi-Tenancy**:
  - Script único de subida (`up.sh` / `npm run up`) que inicializa API, worker de triagem e front-end com banco migrado e seed idempotente em um único comando.
  - Alocação determinística e dinâmica de portas, banco de dados Postgres e diretório de anexos com base no hash/caminho da worktree, permitindo múltiplas cópias concorrentes sem conflitos.
  - Script único de desligamento (`down.sh` / `npm run down`) que encerra apenas os processos da respectiva cópia via PIDs isolados.
- **Gates Mecânicos Determinísticos**:
  - Comando único de validação de gates (`npm run gates`) que executa todas as verificações sem interromper na primeira falha e formata a saída em `<RULE_ID> <arquivo>`.
  - Implementação das 10 invariantes obrigatórias (G1: tipos, G2: lint, G3: testes unitários, G4: HTTP sem Prisma/repositórios, G5: isolamento de variáveis de ambiente, G6: services sem Express/HTTP/tipos, G7: OpenAI isolada em integrações, G8: web sem dependências da API, G9: sem dependências circulares, G10: sem código morto, exports não utilizados ou dependências órfãs).
  - Implementação de 2 regras próprias do projeto (G11: repositórios sem dependências de protocolo HTTP, G12: ausência de chamadas `console.*` em código de produção).
  - Correção de todas as violações preexistentes na base de código sem o uso de supressões (`eslint-disable`, `@ts-ignore`, etc.).
- **Git Hooks Automáticos**:
  - Configuração automática de Git pre-commit hook na subida para impedir commits com erros de tipo ou violações de lint.
- **Documentação para Agentes e Humanos**:
  - Criação de `AGENTS.md` enxuto (<= 60 linhas) como índice operacional com progressive disclosure.
  - Redirecionamento do `CLAUDE.md` para o `AGENTS.md`.
  - Reescrita do `README.md` com instruções claras, comandos de execução, contas de seed e detalhamento dos gates.
  - Criação de registro de incidentes (`docs/incidentes.md`) mapeando pelo menos 3 erros de agentes com correções no harness e hashes de commit.

## Capabilities

### New Capabilities
- `environment-isolation`: Capacidade que provê ciclo de vida automatizado e isolado de instâncias do Balcão em worktrees paralelas (up, down, portas dinâmicas, banco por cópia, anexos dedicados, seed idempotente).
- `quality-gates`: Capacidade que executa e reporta determinística e atomicamente a conformidade arquitetural, de tipos, lint, testes e código morto (G1 a G12), integrada ao pre-commit.

### Modified Capabilities
*(Nenhuma capacidade existente modificada; o repositório original não possuía especificações OpenSpec).*

## Impact

- **Código Afetado**: Refatoração interna de camadas em `api/src/http/`, `api/src/services/`, `api/src/repositories/`, `api/src/config/`, `web/src/` e `prisma/seed.ts` para eliminar violações de arquitetura e código morto, sem alterar rotas, payloads, status HTTP ou comportamento de negócio.
- **Dependências**: Adição de ferramentas de desenvolvimento (`dependency-cruiser`, `knip`, configurações estritas de ESLint/TypeScript) para execução determinística dos gates.
- **Processos**: Mudança na forma de execução do projeto por humanos e agentes (subida e descida em um comando).
