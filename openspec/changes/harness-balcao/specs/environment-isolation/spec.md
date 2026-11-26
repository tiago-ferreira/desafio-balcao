# Spec Delta: environment-isolation

## Purpose

Gerencia o ciclo de vida e a execução isolada de múltiplas instâncias concorrentes do Balcão em worktrees paralelas sem conflitos de portas, banco de dados ou arquivos.

## ADDED Requirements

### Requirement: Inicialização automatizada em comando único
O sistema SHALL inicializar API, worker de triagem e front-end web com banco migrado e seed idempotente através de um único comando.

#### Scenario: Execução de subida limpa
- **WHEN** o comando de subida é executado em um clone ou worktree limpa
- **THEN** o Postgres é inicializado, as migrations são aplicadas, o seed é populado, e os serviços da API, worker e front-end sobem sem intervenção manual adicional.

#### Scenario: Subida repetida sem derrubada prévia
- **WHEN** o comando de subida é executado novamente sobre um ambiente já em execução
- **THEN** o comando termina com sucesso sem duplicar registros de seed nem quebrar as contas padrão.

### Requirement: Isolamento completo entre cópias concorrentes
O sistema SHALL alocar portas, base de dados e diretório de anexos exclusivos para cada cópia do repositório a partir de sua localização física.

#### Scenario: Execução simultânea de duas worktrees
- **WHEN** duas worktrees distintas são iniciadas concorrentemente
- **THEN** as portas da API e do front-end são diferentes, os bancos de dados são independentes, e os arquivos anexados em uma cópia não são acessíveis nem compartilhados na outra cópia.

#### Scenario: Triagem independente por cópia
- **WHEN** um chamado é aberto na primeira cópia
- **THEN** o chamado é processado pelo worker da primeira cópia e não aparece na listagem da segunda cópia.

### Requirement: Encerramento atômico e isolado
O sistema SHALL encerrar todos os processos da cópia atual sem afetar os processos de outras cópias ou serviços compartilhados.

#### Scenario: Encerramento de uma cópia
- **WHEN** o comando de derrubada é executado na cópia secundária
- **THEN** os processos da API, worker e front-end dessa cópia são finalizados, e a cópia primária permanece ativa e respondendo em `/api/health`.
