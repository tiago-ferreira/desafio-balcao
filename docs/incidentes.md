# Registro de Incidentes — Engenharia de Harness do Balcão

Este documento registra incidentes reais ocorridos durante a preparação do ambiente, refatoração e implementação dos gates no projeto Balcão, documentando a causa raiz e a correção correspondente no harness com os respectivos commits.

---

## Incidente 1: Encerramento prematuro de processos em background ao fechar a sessão

- **Data / Fase**: Fase 1 — Automação de Ciclo de Vida
- **Contexto**: Ao invocar `scripts/up.sh` em uma subshell de automação, os serviços da API, Worker e Frontend Vite subiam inicialmente, mas eram encerrados assim que o script principal ou a subshell do agente finalizava a execução.
- **Causa Raiz**: O script iniciava os processos com execução em subshell assíncrona (`(cd api && npm run start) &`). Quando a shell controladora encerrava, sinais de `SIGHUP` eram propagados para toda a árvore de processos filhos, matando a API e o Worker.
- **Correção no Harness**: Substituição pelo desacoplamento explícito com `nohup bash -c "cd '$ROOT_DIR/api' && exec npm run start" </dev/null > "$RUN_DIR/api.log" 2>&1 &`, persistindo o PID real obtido via `$!` em `.run/api.pid`, `.run/worker.pid` e `.run/web.pid`. O script `scripts/down.sh` foi implementado para realizar o encerramento gracioso via envio de sinais `TERM` e `KILL` diretamente aos PIDs registrados.
- **Commit**: [`8e0e62b`](https://github.com/devfullcycle/mba-ia-desafio-harness-legado/commit/8e0e62b) (`feat(harness): automação de ambiente e validação de worktrees simultâneas`)

---

## Incidente 2: Falha do Prisma Client não gerado em worktrees isoladas e limpas

- **Data / Fase**: Fase 1 — Validação de Multi-tenancy / Worktrees
- **Contexto**: Ao criar e subir uma nova worktree isolada do git (`copia-b`), o comando `npm run up` falhava durante a execução da seed com o erro:
  `Cannot find module '.prisma/client/default'`.
- **Causa Raiz**: O client Prisma (`@prisma/client`) é gerado localmente em `api/node_modules/.prisma/client`, diretório ignorado pelo git. Em um diretório ou worktree nova, o client ainda não havia sido sintetizado pelo gerador do Prisma antes da execução de `prisma migrate deploy` e `npm run seed`.
- **Correção no Harness**: Adição da etapa explícita `(cd api && npx prisma generate >/dev/null 2>&1)` no fluxo de `scripts/up.sh`, executada imediatamente antes da aplicação das migrations e da execução do script de seed.
- **Commit**: [`8e0e62b`](https://github.com/devfullcycle/mba-ia-desafio-harness-legado/commit/8e0e62b) (`feat(harness): automação de ambiente e validação de worktrees simultâneas`)

---

## Incidente 3: Conflito de contêineres Docker Compose entre worktrees simultâneas

- **Data / Fase**: Fase 1 — Validação de Multi-tenancy / Worktrees
- **Contexto**: Ao testar duas cópias locais simultâneas (`copia-a` e `copia-b`), a execução do `docker compose up -d` na segunda cópia tentava criar um novo contêiner de banco chamado `copia-b-db-1`, resultando em falha de bind na porta 5432 (`address already in use`) ou criação de instâncias conflitantes.
- **Causa Raiz**: Por padrão, o Docker Compose adota o nome do diretório corrente como prefixo do projeto (`project name`). Worktrees diferentes em pastas distintas geravam projetos compose distintos, tentando criar contêineres separados na mesma porta do host em vez de compartilhar a mesma instância Postgres.
- **Correção no Harness**: Parametrização explícita de todas as chamadas do Docker Compose em `scripts/up.sh` e `scripts/down.sh` com `-p balcao` (ex: `docker compose -p balcao up -d db`). Dessa forma, todas as worktrees conectam-se ao mesmo contêiner `balcao-db-1`, usufruindo de bancos de dados lógicos estritamente isolados (`balcao_<offset>`) determinados por `scripts/env-config.sh`.
- **Commit**: [`8e0e62b`](https://github.com/devfullcycle/mba-ia-desafio-harness-legado/commit/8e0e62b) (`feat(harness): automação de ambiente e validação de worktrees simultâneas`)

---

## Incidente 4: Importações de tipos de pacotes externos contornando regras do Dependency Cruiser

- **Data / Fase**: Fase 2 — Orquestrador de Gates e Dependency Cruiser
- **Contexto**: As regras G6 e G11 proibiam que a camada de domínio e repositório dependesse de bibliotecas HTTP (como `express` e `multer`). No entanto, importações do tipo `import type { Request } from 'express'` continuavam passando sem ser detectadas pelos gates.
- **Causa Raiz**: A configuração do dependency-cruiser com `path: ['^express']` não capturava caminhos que o depcruise resolvia até a pasta de tipos em `node_modules` (`node_modules/@types/express/...` ou `node_modules/express/...`).
- **Correção no Harness**: Atualização do arquivo `.dependency-cruiser.cjs` para utilizar expressões regulares flexíveis `(express|@types/express)` e `(multer|@types/multer)` em `path`, garantindo a interceptação tanto de imports em tempo de execução quanto de importações puras de tipos TypeScript.
- **Commit**: [`eaa37e4`](https://github.com/devfullcycle/mba-ia-desafio-harness-legado/commit/eaa37e4) (`feat(gates): orquestrador de gates determinístico (G1-G12) e exemplos versionados`)
