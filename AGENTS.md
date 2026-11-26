# Balcão — Instruções Operacionais para Agentes

Hub operacional com ponteiros essenciais para agentes executando tarefas neste repositório.

## Comandos Essenciais

- **Subir ambiente**: `npm run up` (aloca portas, banco e diretórios isolados; idempotente).
- **Parar ambiente**: `npm run down` (encerra apenas processos locais sem afetar outros worktrees).
- **Rodar gates de qualidade**: `npm run gates` (avalia G1–G12 determinísticamente sem interrupção).
- **Testes unitários**: `cd api && npm test`
- **Testes caixa-preta**: `cd blackbox && npm test`

## Contas de Acesso (Seed)

| Papel | E-mail | Senha |
|---|---|---|
| Admin | `admin@balcao.dev` | `Admin@123` |
| Atendente | `agente@balcao.dev` | `Agente@123` |
| Cliente | `cliente@balcao.dev` | `Cliente@123` |

## Regras de Arquitetura e Invariantes

- **Fluxo de camadas**: `http/routes` -> `services` -> `repositories` -> `prisma`. Rotas não importam Prisma/repositórios diretamente.
- **Isolamento de ambiente**: `process.env` restrito a `api/src/config/env.ts`; `import.meta.env` restrito a `web/src/config/env.ts`.
- **Serviços puros**: `api/src/services/` não importa Express, Multer ou `http/`.
- **Integrações isoladas**: SDKs externos (ex: `openai`) restritos a `api/src/integrations/`.
- **Isolamento Web/API**: `web/` nunca importa código ou tipos de `api/`.
- **Repositórios desacoplados**: Repositórios não conhecem HTTP/Express nem lidam com requisições.
- **Zero supressões**: Nunca use comentários de supressão (`eslint-disable`, `@ts-ignore`, etc.).
- **Console.log banido**: Use logger estruturado em vez de `console.log` no código de produção.

## Ponteiros e Detalhes

- Arquitetura e invariantes G1–G12: ver `README.md` e `.dependency-cruiser.cjs`.
- Exemplos de violações de regras próprias: ver `exemplos-violacoes/`.
- Histórico de incidentes do harness: ver `docs/incidentes.md`.
- Scripts operacionais: ver `scripts/env-config.sh`, `scripts/up.sh`, `scripts/down.sh`.
