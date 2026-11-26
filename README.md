# Balcão — Central de Atendimento

O **Balcão** é uma plataforma de atendimento e gerenciamento de chamados. Clientes abrem chamados, um worker de segundo plano classifica categoria e prioridade via IA, atendentes gerenciam as interações e administradores acompanham estatísticas do sistema.

Este repositório possui uma infraestrutura completa de **Harness Engineering**, garantindo determinismo na subida de ambientes, suporte nativo a múltiplas worktrees simultâneas e uma barreira automatizada de qualidade com 12 gates de arquitetura e código.

Para instruções operacionais sintetizadas para LLMs e agentes de IA, consulte [AGENTS.md](./AGENTS.md).

---

## 🚀 Como Rodar o Projeto

Toda a gestão do ciclo de vida é unificada em comandos simples na raiz do repositório:

### 1. Pré-requisitos
- Node.js 22 ou superior
- Docker e Docker Compose

### 2. Subir o ambiente (`npm run up`)
```bash
npm run up
```
O script executa de forma 100% automatizada e idempotente:
1. Aloca portas determinísticas (`API_PORT`, `WEB_PORT`), banco de dados e pastas de anexos isoladas.
2. Inicia o contêiner compartilhado do PostgreSQL (`balcao-db-1`) se ainda não estiver em execução.
3. Cria o banco de dados dedicado desta cópia/worktree.
4. Gera o Prisma Client, aplica as migrações e roda o seed de dados.
5. Inicia a **API**, o **Worker de Triagem** e o **Frontend Web** desacoplados em segundo plano com logs gravados em `.run/`.
6. Configura o hook de pre-commit no Git local.

Ao final, o terminal exibirá as URLs e portas ativas para acesso:
- **API**: `http://localhost:<API_PORT>`
- **Frontend**: `http://localhost:<WEB_PORT>`

### 3. Encerrar o ambiente (`npm run down`)
```bash
npm run down
```
Encerra imediatamente a API, o Worker e o Frontend da respectiva pasta de trabalho, liberando as portas sem derrubar processos de outras worktrees ou desligar o banco compartilhado.

---

## 👥 Contas de Acesso (Seed)

O banco de dados vem pré-populado de maneira idempotente com os seguintes usuários:

| Papel | E-mail | Senha |
|---|---|---|
| **Administrador** | `admin@balcao.dev` | `Admin@123` |
| **Atendente** | `agente@balcao.dev` | `Agente@123` |
| **Cliente** | `cliente@balcao.dev` | `Cliente@123` |

---

## 🛡️ Gates de Qualidade (`npm run gates`)

O repositório conta com um orquestrador unificado de gates que valida todas as regras em uma única execução determinística. O comando não para na primeira falha e emite uma linha de diagnóstico padronizada por infração:

```bash
npm run gates
```

### Invariantes Verificadas (G1 a G12)

| Gate | Ferramenta | Descrição |
|---|---|---|
| **G1** | `tsc` | Verificação estrita de tipos TypeScript em `api/` e `web/` sem erros de compilação. |
| **G2** | `eslint` | Proibição de variáveis não utilizadas, imports órfãos e tipagem `any` explícita. |
| **G3** | `vitest` | Execução e aprovação de todos os testes unitários da aplicação. |
| **G4** | `depcruise` | Camada HTTP (`api/src/http/routes/`) não pode importar `@prisma/client` nem repositórios. |
| **G5** | `ripgrep` | Acesso a variáveis de ambiente (`process.env` / `import.meta.env`) isolado em `src/config/env.ts`. |
| **G6** | `depcruise` | Camada de domínio (`services/`) não importa `express`, `multer` ou tipos HTTP. |
| **G7** | `depcruise` | SDKs de IA (`openai`) restritos exclusivamente à pasta `api/src/integrations/`. |
| **G8** | `depcruise` | O frontend (`web/`) não importa nenhum código, entidade ou tipo de `api/`. |
| **G9** | `depcruise` | Ausência total de dependências circulares em `api/src/` e `web/src/`. |
| **G10** | `knip` | Código morto, arquivos sem uso, exports órfãos e dependências não utilizadas. |
| **G11** *(Própria)* | `depcruise` | Repositórios (`api/src/repositories/`) não podem importar `express` nem bibliotecas HTTP. |
| **G12** *(Própria)* | `eslint` | Proibição de `console.log` em código de produção em `api/src/` e `web/src/`. |

### Como Testar as Regras Próprias (G11 e G12)

Arquivos contendo violações versionadas estão disponíveis em `exemplos-violacoes/`. Para verificar o comportamento das regras próprias:

```bash
bash exemplos-violacoes/testar-regras-proprias.sh
```
O teste injeta propositalmente:
1. `G11-violacao.ts` em `api/src/repositories/` (importando express): o gate acusa `G11 api/src/repositories/G11-violacao.ts`.
2. `G12-violacao.ts` em `api/src/services/` (chamando `console.log`): o gate acusa `G12 api/src/services/G12-violacao.ts`.
3. Limpa os arquivos temporários e revalida que a base volta a ficar 100% íntegra.

---

## 🪝 Pre-commit Hook

O hook de pre-commit em `.githooks/pre-commit` é ativado automaticamente pelo `npm run up`. Ele intercepta qualquer tentativa de commit que viole a tipagem do TypeScript ou as regras de lint do ESLint, prevenindo regressões acidentais no repositório.

---

## 🏢 Arquitetura e Suporte a Múltiplas Worktrees

### Isolamento de Worktrees
Para permitir o trabalho simultâneo de múltiplos agentes ou desenvolvedores via Git Worktrees sem colisões de ambiente:
- **Portas determinísticas**: `scripts/env-config.sh` gera um offset a partir do hash do caminho absoluto do diretório (`cksum`), garantindo portas exclusivas para API e Web.
- **Banco de Dados lógicos dedicados**: Um único contêiner compartilhado de PostgreSQL (`balcao-db-1`) atende a todas as instâncias, criando bancos isolados como `balcao_<offset>` para cada diretório de trabalho.
- **Uploads desacoplados**: Cada worktree grava anexos em sua própria pasta `.run/uploads/`.
- **Rastreabilidade de processos**: Os PIDs de cada serviço são armazenados em `.run/*.pid`, permitindo desligamento seletivo pelo `npm run down`.

Para testar a subida e isolamento de duas instâncias simultâneas:
```bash
bash scripts/test-worktrees.sh
```

### Arquitetura de Camadas
A base segue estrita separação de responsabilidades:
- `api/src/http/routes/`: Handlers HTTP enxutos que realizam parse/validação de requisição e delegam para a camada de serviços.
- `api/src/services/`: Casos de uso e regras de negócio puras, sem referências a frameworks HTTP.
- `api/src/repositories/`: Interfaces e implementações Prisma desacopladas de regras de negócio e de HTTP.
- `api/src/integrations/`: Adaptadores externos para IA (`openai`) e notificações.
- `api/src/config/`: Ponto único e tipado com Zod para variáveis de ambiente.

---

## 📖 Histórico de Incidentes

Para detalhes sobre incidentes de engenharia enfrentados, causas-raiz investigadas e correções aplicadas ao longo da construção deste harness, consulte [docs/incidentes.md](./docs/incidentes.md).
