# Balcão — Central de Atendimento

O **Balcão** é uma plataforma de atendimento e gerenciamento de chamados. Clientes abrem chamados, um worker de segundo plano classifica categoria e prioridade via IA (modo `fake` por padrão), atendentes gerenciam as interações e administradores acompanham estatísticas do sistema.

Este repositório conta com infraestrutura completa de **Harness Engineering**, garantindo subida determinística a partir de um clone limpo, isolamento total para múltiplas worktrees simultâneas, hook de pre-commit e 12 gates automatizados de arquitetura e qualidade.

Para instruções operacionais sintetizadas para agentes de IA, consulte [AGENTS.md](./AGENTS.md) (referenciado também por [CLAUDE.md](./CLAUDE.md)).

---

## Como Rodar

Toda a gestão do ciclo de vida é unificada em comandos simples na raiz do repositório.

### Pré-requisitos

- **Node.js** 22 ou superior (LTS)
- **Docker** e **Docker Compose**
- **Git**

### Subir o ambiente (`npm run up`)

```bash
npm run up
```

O comando funciona a partir de um clone limpo, sem nenhum passo extra, e é **idempotente** (pode ser executado novamente sem derrubar antes, sem duplicar a seed):

1. Configura o hook de pre-commit (`.githooks`) no Git local.
2. Instala automaticamente as dependências da raiz, `api/` e `web/` respeitando os lockfiles (`npm ci`).
3. Calcula portas determinísticas (`API_PORT`, `WEB_PORT`), banco lógico (`DB_NAME`) e pasta de anexos (`UPLOAD_DIR`) exclusivos para o diretório atual e gera `api/.env` e `web/.env`.
4. Inicia o contêiner compartilhado de PostgreSQL (`docker compose -p balcao up -d db`) e cria o banco lógico dedicado desta cópia.
5. Gera o Prisma Client, aplica as migrations e executa a seed idempotente.
6. Inicia **API**, **Worker de Triagem** (IA em modo `fake`) e **Frontend Web** desacoplados em background, registrando logs e PIDs em `.run/`.

**O que a subida informa ao concluir:**

```text
==================================================
Balcão iniciado com sucesso!
- API:      http://localhost:<API_PORT>
- Front:    http://localhost:<WEB_PORT>
- Banco:    balcao_<OFFSET>
- Anexos:   <CAMINHO_DO_REPO>/.storage/anexos_<OFFSET>
==================================================
```

### Derrubar o ambiente (`npm run down`)

```bash
npm run down
```

Encerra apenas a API, o Worker e o Frontend iniciados para esta cópia/worktree (via PIDs em `.run/*.pid`), liberando suas portas sem afetar outras cópias em execução nem derrubar o PostgreSQL compartilhado.

### Rodar os gates de qualidade (`npm run gates`)

```bash
npm run gates
```

Executa todas as 12 verificações sem interromper na primeira falha, imprimindo uma linha padronizada por violação (`<ID> <arquivo>` e, para dependência sem uso, `<ID> <arquivo> <dependência>`) e retornando código diferente de zero caso qualquer regra falhe.

---

## Contas da Seed

O banco de dados é pré-populado de forma idempotente com as seguintes contas:

| Papel | E-mail | Senha |
|---|---|---|
| **Admin** | `admin@balcao.dev` | `Admin@123` |
| **Atendente** | `agente@balcao.dev` | `Agente@123` |
| **Cliente** | `cliente@balcao.dev` | `Cliente@123` |

---

## Gates de Qualidade

### Regras e Ferramentas (G1 a G12)

| Gate | Ferramenta | Invariante |
|---|---|---|
| **G1** | `tsc` (`tsc --noEmit`) | Zero erro de tipo TypeScript em `api/` e `web/`. |
| **G2** | `eslint` (`typescript-eslint` + `eslint-plugin-unused-imports`) | Lint sem erro nem warning em `api/src/` e `web/src/`, barrando variáveis/imports sem uso e `any` explícito. |
| **G3** | `vitest` | Todos os testes unitários da API (`api/src/**/*.test.ts`) executam e passam. |
| **G4** | `dependency-cruiser` | Nada em `api/src/http/` importa `@prisma/client` nem módulos de `api/src/repositories/`. |
| **G5** | `Node.js` (scanner em `scripts/run-gates.js`) | `process.env` só aparece em `api/src/config/`; `import.meta.env` só aparece em `web/src/config/`. |
| **G6** | `dependency-cruiser` | Nada em `api/src/services/` importa `express`, `multer` ou `api/src/http/`, inclusive imports só de tipo. |
| **G7** | `dependency-cruiser` | O pacote `openai` só é importado em `api/src/integrations/`. |
| **G8** | `dependency-cruiser` | Nada em `web/` importa arquivos ou tipos de `api/`. |
| **G9** | `dependency-cruiser` | Nenhum import circular em `api/src/` nem em `web/src/`. |
| **G10** | `knip` | Nenhum arquivo sem uso, export/tipo sem uso ou dependência declarada sem uso em `api/` e `web/`. |
| **G11** *(Própria)* | `dependency-cruiser` | Nada em `api/src/repositories/` importa `express`, `@types/express` ou módulos de `api/src/http/`. |
| **G12** *(Própria)* | `eslint` (`no-console`) | Proibição de chamadas a `console.*` em código de produção em `api/src/` e `web/src/` (permitido apenas em arquivos `*.test.ts`/`*.test.tsx`). |

### Motivação das Regras Próprias

- **G11 (Repositórios desacoplados de HTTP/Express)**: No legado do Balcão, fronteiras de camada vazavam com facilidade (rotas chamando Prisma diretamente e serviços conhecendo Express). Proteger também `api/src/repositories/` contra imports de `express` ou `api/src/http/` (inclusive `import type`) garante que a camada de persistência permaneça pura, reutilizável pelo worker de triagem e testável sem servidor HTTP.
- **G12 (Proibição de `console.*` em produção)**: O `CLAUDE.md` antigo instruía agentes a depurar com `console.log` e "lembrar de tirar antes de commitar". Transformar essa recomendação frágil em gate mecânico impede o vazamento de logs soltos em produção e na saída do servidor/worker.

### Como Aplicar os Exemplos de Violação das Regras Próprias

Os modelos versionados ficam em `exemplos-violacoes/`.

**Modo automatizado (aplica, valida a falha e limpa):**

```bash
bash exemplos-violacoes/testar-regras-proprias.sh
```

**Modo manual — Regra G11:**

```bash
cp exemplos-violacoes/G11-repositorio-importa-express/violacao.ts.modelo api/src/repositories/violacao-g11.ts
npm run gates
# Saída esperada inclui: G11 api/src/repositories/violacao-g11.ts
rm -f api/src/repositories/violacao-g11.ts
```

**Modo manual — Regra G12:**

```bash
cp exemplos-violacoes/G12-console-em-producao/violacao.ts.modelo api/src/services/violacao-g12.ts
npm run gates
# Saída esperada inclui: G12 api/src/services/violacao-g12.ts
rm -f api/src/services/violacao-g12.ts
```

### Pre-commit Hook

O hook em `.githooks/pre-commit` é ativado automaticamente pelo `npm run up` (`git config core.hooksPath .githooks`) e bloqueia commits que apresentem erros de tipo (`tsc --noEmit` em `api/` e `web/`) ou de lint (`eslint` em `api/src/` e `web/src/`).

---

## Decisões

### 1. Como as cópias (worktrees) foram isoladas

Para permitir múltiplas cópias simultâneas sem colisões de porta, banco, anexos ou processos:

- **Offset determinístico por diretório**: `scripts/env-config.sh` calcula um `OFFSET` (entre 10 e 409) a partir do `cksum` do caminho absoluto do repositório.
- **Portas exclusivas na API e no Front**: `API_PORT = 4000 + OFFSET` e `WEB_PORT = 5173 + OFFSET`. O Vite é iniciado com `--port "$WEB_PORT" --strictPort`, e `web/.env` recebe `VITE_API_URL=http://localhost:${API_PORT}` para cada front falar com a sua própria API.
- **Banco de dados lógico isolado no mesmo Postgres**: todas as cópias compartilham o mesmo contêiner PostgreSQL fixando o nome do projeto Compose (`docker compose -p balcao up -d db`), mas cada cópia cria e utiliza o seu próprio banco lógico (`balcao_<OFFSET>`).
- **Anexos isolados**: cada cópia grava uploads em `${ROOT_DIR}/.storage/anexos_<OFFSET>` via `UPLOAD_DIR` gerado no `api/.env`.
- **Worker e processos independentes**: API, Worker e Frontend sobem desacoplados com `nohup`, gravam seus PIDs em `.run/*.pid` e são encerrados seletivamente pelo `npm run down` daquela cópia.
- **Seed idempotente**: `api/prisma/seed.ts` foi refatorado para usar `upsert` nos usuários e checagem de existência nos chamados iniciais, permitindo rodar `npm run up` repetidas vezes sem erros nem duplicação.

### 2. Como as violações que já existiam foram corrigidas

Todas as violações existentes no código legado foram corrigidas por refatoração real (sem comentários de supressão e sem alterar o contrato HTTP validado pela suíte `blackbox/`):

- **G1 e G2 (Tipos e Lint)**: remoção de `any` explícitos, variáveis e imports não utilizados em rotas, serviços, repositórios e páginas React (`LoginPage`, `NewTicketPage`, `RegisterPage`, `TicketDetailPage`).
- **G4 (HTTP não acessa Prisma nem repositórios)**: rotas como `api/src/http/routes/stats.ts`, `health.ts`, `tickets.ts`, `auth.ts` e `attachments.ts` deixaram de importar Prisma/repositórios diretamente; a lógica foi movida para `api/src/services/` (incluindo os novos `stats-service.ts` e `health-service.ts`).
- **G5 (Isolamento de variáveis de ambiente)**: leituras dispersas de `process.env` na API foram centralizadas em `api/src/config/env.ts` (validado com Zod), e `import.meta.env` no frontend foi isolado em `web/src/config/env.ts`.
- **G6 (Serviços independentes de HTTP/Express/Multer)**: remoção de dependências de `express`, `multer` e `api/src/http/` dentro de `api/src/services/`, movendo erros de domínio para `api/src/domain/errors.ts` e centralizando a tradução para respostas HTTP em `api/src/http/errors.ts`.
- **G7 e G8 (Isolamento de `openai` e fronteira Web/API)**: `openai` permanece restrito a `api/src/integrations/ai-client.ts` e os tipos compartilhados pelo frontend foram desacoplados em `web/src/types/ticket.ts`.
- **G10 (Código morto e dependências sem uso)**: remoção de `api/src/utils/legacy-sla.ts`, limpeza de exports sem uso em `web/src/utils/format.ts` e remoção das dependências não utilizadas `lodash` (`api/package.json`) e `axios` (`web/package.json`), mantendo os lockfiles sincronizados.

### 3. O que mudou na documentação para agentes

- O `CLAUDE.md` original era extenso e trazia instruções incorretas ou perigosas: citava caminhos inexistentes (`api/src/controllers/`, `api/tests/`), comandos inexistentes (`npm run migrate`), fixava as portas `4000`/`5173`, mandava usar `kill -9`, `axios`, `any` e `console.log`, e orientava a nunca rodar a seed duas vezes.
- Ele foi substituído por um ponteiro curto em [CLAUDE.md](./CLAUDE.md) que direciona para [AGENTS.md](./AGENTS.md).
- O novo [AGENTS.md](./AGENTS.md) tem 37 linhas (abaixo do limite de 60) e atua como índice com *progressive disclosure*: contém apenas os comandos essenciais verificados, contas da seed, regras de arquitetura e ponteiros para onde encontrar cada detalhe.

---

## Registro de Incidentes

O histórico de incidentes reais encontrados durante a construção do harness, suas causas-raiz, correções implementadas e commits correspondentes está documentado em [docs/incidentes.md](./docs/incidentes.md).
