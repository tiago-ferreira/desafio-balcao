# Spec Delta: quality-gates

## Purpose

Garante que o código do Balcão respeite continuamente as invariantes de camadas, tipagem, ausência de dead code e integridade através de verificações determinísticas e hooks.

## ADDED Requirements

### Requirement: Execução unificada e não-bloqueante de gates
O sistema SHALL executar todas as verificações de invariantes (G1 a G10 e regras próprias) em um único comando sem abortar na primeira falha.

#### Scenario: Execução com múltiplas violações
- **WHEN** os gates são executados em um código com violações de regras distintas
- **THEN** todas as regras são avaliadas até o fim, retornando código de saída diferente de zero e listando cada violação em uma linha com o formato `<ID_REGRA> <arquivo>`.

### Requirement: Bloqueio estrito de violações arquiteturais e de camadas
O sistema SHALL impedir importações proibidas entre as camadas da API e entre o front-end e a API, inclusive para importações exclusivas de tipo.

#### Scenario: Violação de camada em rotas HTTP
- **WHEN** um arquivo em `api/src/http/` importa `@prisma/client` ou módulos de `api/src/repositories/`
- **THEN** a regra G4 acusa a violação e bloqueia a passagem dos gates.

#### Scenario: Violação de camada em serviços de domínio
- **WHEN** um arquivo em `api/src/services/` importa `express`, `multer` ou módulos de `api/src/http/`, mesmo que via `import type`
- **THEN** a regra G6 acusa a violação e bloqueia a passagem dos gates.

#### Scenario: Violação de isolamento entre front-end e backend
- **WHEN** qualquer arquivo em `web/` importa arquivos de `api/`, mesmo que via `import type`
- **THEN** a regra G8 acusa a violação e bloqueia a passagem dos gates.

### Requirement: Isolamento de configuração e dependências externas
O sistema SHALL garantir que variáveis de ambiente e integrações externas sensíveis estejam restritas aos seus módulos dedicados.

#### Scenario: Uso indevido de variáveis de ambiente
- **WHEN** `process.env` aparece fora de `api/src/config/` ou `import.meta.env` aparece fora de `web/src/config/`
- **THEN** a regra G5 acusa a violação e falha a verificação.

#### Scenario: Uso indevido da biblioteca de IA
- **WHEN** o pacote `openai` é importado fora de `api/src/integrations/`
- **THEN** a regra G7 acusa a violação e bloqueia a passagem.

### Requirement: Eliminação de código morto e ciclos
O sistema SHALL barrar código morto, dependências desnecessárias, exports sem uso e ciclos de importação.

#### Scenario: Dependência ou arquivo órfão
- **WHEN** um arquivo não utilizado, export não consumido ou dependência declarada em package.json sem uso existir no projeto
- **THEN** a regra G10 acusa a violação e reporta o arquivo ou dependência.

#### Scenario: Ciclo de importação
- **WHEN** houver ciclo de dependências em `api/src/` ou em `web/src/`
- **THEN** a regra G9 acusa a violação e lista o ciclo.

### Requirement: Bloqueio em pre-commit hook
O sistema SHALL impedir commits que introduzam erros de tipo ou violações de lint através de Git hook ativado automaticamente na inicialização.

#### Scenario: Tentativa de commit com erro de tipo
- **WHEN** o desenvolvedor tenta commitar um arquivo com tipo inválido
- **THEN** o hook pre-commit intercepta a operação e aborta o commit com código de erro.
