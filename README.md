# SCE Esquadrias · backend

API do SCE Esquadrias em NestJS 11 + TypeORM 1.x, com autenticação JWT e documentação Swagger. O frontend fica em `../sce-esquadrias-frontend`.

## Comandos

```bash
npm install
cp .env.example .env     # opcional: sem .env valem os padroes
npm run start:dev        # API em http://localhost:3000/api, Swagger em http://localhost:3000/api/docs
npm run build && npm run start:prod
npm run test:e2e         # sobe a API com SQLite em memoria
npm run lint
```

Precisa do Node 20.19 ou mais novo.

## Banco de dados

A escolha é feita por variável de ambiente, em `src/config/database.config.ts`:

| Variável | Uso |
|---|---|
| `DB_TYPE` | `postgres` ou `sqlite` (padrão quando não há `.env`) |
| `DB_NAME` | Nome do banco no Postgres, ou arquivo do SQLite (padrão `dados/sce.sqlite`) |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASS` | Conexão do Postgres |
| `DATABASE_URL` | Conexão do Postgres em uma URL só; tem prioridade sobre as de cima |
| `DB_SSL` | `true` para Postgres hospedado que exige SSL |
| `DB_SYNCHRONIZE` | Cria e altera tabelas pelas entidades. Padrão: ligado fora de produção |
| `DB_MIGRATIONS_RUN` | Roda as migrations na subida. Padrão: ligado em produção |
| `PORT` | Porta HTTP (padrão 3000) |
| `CORS_ORIGIN` | Origens liberadas, separadas por vírgula (padrão `http://localhost:4200`) |

Em desenvolvimento o schema acompanha as entidades (`synchronize`). Em produção (`NODE_ENV=production`) ele só muda
por migration:

```bash
npm run migration:generate -- src/migrations/NomeDaMudanca
npm run migration:run
npm run migration:revert
```

O `better-sqlite3` está fixo na 12.4.1: é a última linha com binário pronto para o Node 20. A 13 pede Node 22.

## Autenticação (JWT)

Toda rota exige `Authorization: Bearer <token>`, por um guard global (`src/auth/jwt-auth.guard.ts`). Para liberar uma
rota ou um controller inteiro, use `@Publica()`. Para ler o usuário do token em uma rota, use `@UsuarioAtual()`.
Os dois ficam em `src/auth/auth.decorators.ts`.

| Variável | Uso |
|---|---|
| `JWT_SECRET` | Segredo que assina os tokens. Obrigatório em produção |
| `JWT_EXPIRES_IN` | Validade do token (padrão `8h`) |
| `ADMIN_EMAIL`, `ADMIN_SENHA`, `ADMIN_NOME` | Primeiro usuário, criado na subida só quando a tabela `usuarios` está vazia. Senha com no mínimo 8 caracteres |

Com o `.env` de exemplo, o primeiro login é `admin@sce.local` / `admin12345`. As senhas são gravadas com bcrypt.

O cadastro (`POST /api/auth/cadastro`) é aberto: qualquer pessoa cria uma conta e já recebe o token.

### Esqueci a senha

`POST /api/auth/esqueci-senha` manda por e-mail um link `FRONTEND_URL/redefinir-senha?token=...`, válido por 1 hora e
para um uso. A tela do front lê o `token` da URL e chama `POST /api/auth/redefinir-senha` com `token` e a nova `senha`.

| Variável | Uso |
|---|---|
| `FRONTEND_URL` | Base do link do e-mail (padrão: a primeira origem de `CORS_ORIGIN`) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Servidor de envio. Sem `SMTP_HOST`, fora de produção, o e-mail aparece só no log do servidor |

## Swagger

A tela fica em `/api/docs` e o OpenAPI em `/api/docs-json`. Faça o login em `POST /api/auth/login`, clique em
**Authorize** e cole o `accessToken`. Em produção a documentação só abre com `SWAGGER_ENABLED=true`.

O plugin do Swagger (`nest-cli.json`) documenta os DTOs a partir dos tipos, dos validadores do `class-validator` e
dos comentários `/** */`, sem precisar de `@ApiProperty` em cada campo. Nos controllers, use `@ApiTags` para agrupar.

## Estrutura

| Caminho | Conteúdo |
|---|---|
| `src/main.ts`, `src/app.setup.ts` | Subida do servidor: prefixo `/api`, validação dos DTOs e CORS |
| `src/config/database.config.ts` | Opções do TypeORM, usadas pelo Nest e pela CLI de migrations |
| `src/data-source.ts` | DataSource da CLI do TypeORM |
| `src/config/jwt.config.ts` | Opções do JWT |
| `src/swagger.ts` | Configuração do Swagger |
| `src/auth/` | Login, guard global do JWT e decorators `@Publica()` e `@UsuarioAtual()` |
| `src/usuarios/usuario.entity.ts` | Tabela `usuarios` |
| `src/saude/` | `GET /api/saude`, pública, que também testa o banco |
| `src/cores/` | Cadastro de cores: módulo de exemplo com entidade, DTOs, serviço e controller |
| `src/clientes/` | Cadastro de clientes, com validação de CPF/CNPJ, e as regras comuns com fornecedores (`cadastro.service.ts`) |
| `src/fornecedores/` | Cadastro de fornecedores. Usa a tabela `clientes`, com a marcação `fornecedor`: a mesma empresa pode ser os dois |
| `src/dashboard/` | Números do dashboard, contados pelo mês do envio do orçamento |
| `test/app.e2e-spec.ts` | Teste de ponta a ponta da API |

Para um cadastro novo, copie a pasta `src/cores/` e registre o módulo em `src/app.module.ts`. Todo arquivo
`*.entity.ts` dentro de `src/` é carregado sozinho.

## Rotas

| Método | Rota | Uso |
|---|---|---|
| GET | `/api/saude` | Estado da API e do banco (pública) |
| POST | `/api/auth/login` | Recebe `email` e `senha`, devolve `accessToken` e `usuario` (pública) |
| POST | `/api/auth/cadastro` | Recebe `nome`, `email`, `telefone`, `senha` e `termosDeUso: true`; devolve `accessToken` e `usuario` (pública; e-mail repetido devolve 409) |
| POST | `/api/auth/esqueci-senha` | Recebe `email` e envia o link de redefinição (pública; responde igual se o e-mail não existe) |
| POST | `/api/auth/redefinir-senha` | Recebe `token` e `senha` e troca a senha (pública; token inválido ou vencido devolve 400) |
| GET | `/api/auth/eu` | Usuário do token |
| GET | `/api/auth/perfil` | Nome, e-mail e telefone do usuário do token |
| PATCH | `/api/auth/perfil` | Altera o próprio perfil; trocar o e-mail exige `senhaAtual` (senha errada devolve 400; e-mail repetido, 409) |
| POST | `/api/auth/trocar-senha` | Recebe `senhaAtual` e `novaSenha` |
| GET, PATCH | `/api/parametros` | Parâmetros do cálculo e dados da empresa nos relatórios (`empresa*`) |
| GET | `/api/parametros/logo` | Logo dos relatórios, em data URL (`{ logo }`) |
| PUT, DELETE | `/api/parametros/logo` | Grava (multipart, campo `arquivo`, PNG ou JPG de até 1 MB) ou remove a logo |
| GET | `/api/cores` | Lista as cores |
| GET | `/api/cores/:id` | Uma cor |
| POST | `/api/cores` | Cria (`codigo` e `descricao` obrigatórios; código repetido devolve 409) |
| PATCH | `/api/cores/:id` | Altera |
| DELETE | `/api/cores/:id` | Remove |
| GET | `/api/clientes` | Lista os clientes por nome; `?busca=` filtra por parte do nome, da razão social ou do CPF/CNPJ |
| GET | `/api/clientes/:id` | Um cadastro |
| POST | `/api/clientes` | Cria (`pessoa` `F`/`J` e `nome` obrigatórios; CPF/CNPJ inválido devolve 400 e repetido devolve 409) |
| PATCH | `/api/clientes/:id` | Altera; campo de texto enviado vazio ou `null` é apagado |
| DELETE | `/api/clientes/:id` | Remove (quem também é fornecedor só deixa de ser cliente) |
| GET, POST | `/api/fornecedores` | Como em clientes, mais `fornece` (`perfis`, `vidros`, `ferragens`, `acessorios`, `servicos`), `contato`, `pagamento` e `prazoEntregaDias`. CPF/CNPJ que já é de um cliente acrescenta o papel ao mesmo cadastro |
| GET, PATCH, DELETE | `/api/fornecedores/:id` | Um fornecedor; não exclui o que está em materiais (409) |
| PUT | `/api/obras/:id/situacao` | Recebe `situacao` (`elaboracao`, `enviado`, `aprovado`, `recusado`) e `data` opcional. O envio grava o valor de venda; sem preço formado devolve 400 |
| GET | `/api/dashboard` | Orçado e aprovado por mês, esquadrias mais orçadas e orçamentos sem resposta; `?meses=` 3, 6 ou 12 (padrão); `?completo=true` tira o limite das listas (exportação) |
