# CoreUp

App de academia que monta a rotina semanal de treino a partir das preferencias
do aluno, acompanha a execucao e registra a evolucao corporal.

Construido como aplicacao mobile-first: no celular a interface tem 430px de
largura maxima e navegacao inferior, no formato de um app nativo. A partir de
1024px a navegacao vai para a lateral e as telas com listas usam duas colunas.

## Stack

- **Next.js 16** com App Router e React 19
- **TypeScript** em modo estrito
- **Tailwind CSS 4** via plugin PostCSS
- **Prisma 6** sobre PostgreSQL (Neon)
- **Zod 4** para validacao de entrada
- **bcrypt** e **jsonwebtoken** para autenticacao

## Funcionalidades

| Aba | O que faz |
| --- | --- |
| Inicio | treino do dia e resumo do plano salvo (treinos, exercicios, tempo e grupos) |
| Montar | gerador de plano a partir de objetivo, nivel, dias, tempo, equipamentos e favoritos |
| Treino | plano salvo da semana, com remocao de dias |
| Exercicios | busca sem acento e por sinonimo em 389 exercicios, com filtros, ordenacao e guia de execucao |
| Aval. | treinos prontos, com avaliacoes de profissionais de Educacao Fisica e botao para usar o treino |
| Evolucao | meta semanal, sequencia, carga, volume, 1RM estimado, medidas e historico |
| Admin | cadastros profissionais, com busca e historico das decisoes (so `ADMIN`) |

O perfil (foto no topo) reune edicao da conta, confirmacao de e-mail, download
dos dados e exclusao.

## Como rodar

```bash
npm install
cp .env.example .env   # preencha com as URLs do Neon
npm run prisma:deploy  # aplica as migrations no banco
npm run prisma:generate
npm run admin:create   # cria a conta de administrador (primeiro acesso)
npm run dev
```

Para alterar o schema, edite `prisma/schema.prisma` e rode
`npm run prisma:migrate -- --name descricao-da-mudanca`. A migration gerada em
`prisma/migrations/` deve ir para o git.

### Deploy na Vercel

O banco e um Postgres do Neon criado pela aba **Storage** da Vercel, que injeta
`DATABASE_URL` e `DATABASE_URL_UNPOOLED` no projeto. O script `build` roda
`prisma migrate deploy` antes do `next build`, entao cada deploy aplica as
migrations pendentes automaticamente.

A aplicacao sobe em `http://localhost:3000`. Crie uma conta pela tela de
cadastro para comecar.

### Variaveis de ambiente

| Variavel | Obrigatoria | Descricao |
| --- | --- | --- |
| `DATABASE_URL` | sim | URL do Postgres com pooling, usada pelo app |
| `DATABASE_URL_UNPOOLED` | sim | URL direta do Postgres, usada pelas migrations |
| `JWT_SECRET` | em producao | segredo de assinatura das sessoes |
| `SESSION_TTL_DAYS` | nao | validade da sessao em dias, padrao `30` |
| `GMAIL_USER` | para enviar e-mails | conta do Gmail que envia os e-mails |
| `GMAIL_APP_PASSWORD` | para enviar e-mails | [senha de app](https://myaccount.google.com/apppasswords) dessa conta, nao a senha normal |
| `RESEND_API_KEY` | alternativa ao Gmail | chave do [Resend](https://resend.com) |
| `EMAIL_FROM` | alternativa ao Gmail | remetente, de um dominio verificado no Resend |
| `APP_URL` | recomendada | endereco publico usado nos links dos e-mails; na Vercel, o padrao e o dominio de producao |

Se os dois estiverem configurados, o Gmail e usado. Ao trocar de provedor,
atualize tambem a Politica de Privacidade, que cita quem envia os e-mails.

Sem nenhum dos dois, em desenvolvimento o link do e-mail aparece
no terminal. Em producao, "Esqueci minha senha" avisa que o envio nao esta
disponivel e o aviso de confirmar e-mail fica oculto. A pagina inicial e
estatica, entao faca um novo deploy depois de mudar essas variaveis.

Sem `JWT_SECRET` a aplicacao usa um segredo de desenvolvimento e recusa subir
em producao.

## API

Rotas autenticadas esperam o cabecalho `Authorization: Bearer <token>`.

| Metodo | Rota | Auth | Descricao |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | nao | cria conta e ja devolve sessao, exige `acceptPrivacy: true`; `accountType: "PROFESSIONAL"` exige `professional` (CREF, UF, especialidade, formacao) |
| `POST` | `/api/auth/login` | nao | autentica e devolve token e usuario, com o `accountType` salvo no cadastro |
| `POST` | `/api/auth/logout` | sim | revoga a sessao atual |
| `POST` | `/api/auth/forgot-password` | nao | envia o link de nova senha; a resposta e a mesma se o e-mail nao tiver conta |
| `POST` | `/api/auth/reset-password` | token do link | troca a senha e encerra todas as sessoes |
| `POST` | `/api/auth/verify-email` | token do link | confirma o e-mail |
| `POST` | `/api/auth/verify-email/resend` | sim | reenvia o link de confirmacao |
| `GET` | `/api/me` | sim | dados do usuario logado |
| `GET` | `/api/me/export` | sim | todos os dados da conta em JSON |
| `DELETE` | `/api/me` | sim | exclui a conta e os dados dela (a solicitacao profissional e mantida sem e-mail), exige `password` no corpo |
| `GET` | `/api/exercises` | nao | catalogo, filtra por `q`, `grupoMuscular`, `nivel` |
| `GET` | `/api/exercises/[id]` | nao | exercicio unico |
| `GET` | `/api/plan` | sim | plano semanal salvo e preferencias do gerador |
| `PUT` | `/api/plan` | sim | substitui o plano inteiro e salva as preferencias |
| `PUT` | `/api/preferences` | sim | salva as preferencias do gerador |
| `GET` | `/api/workouts` | sim | treinos do usuario, filtra por `weekday` |
| `POST` | `/api/workouts` | sim | cria treino com exercicios |
| `GET` | `/api/workouts/[id]` | sim | treino unico |
| `PUT` | `/api/workouts/[id]` | sim | atualiza treino |
| `DELETE` | `/api/workouts/[id]` | sim | remove treino |
| `GET` | `/api/history` | sim | ultimos 50 registros de execucao |
| `POST` | `/api/history` | sim | registra treino executado |
| `GET` | `/api/body-metrics` | sim | ultimas 100 medicoes |
| `POST` | `/api/body-metrics` | sim | registra medicao e atualiza o perfil |
| `GET` | `/api/reviews` | sim | avaliacoes profissionais dos treinos do catalogo |
| `PUT` | `/api/reviews/[workoutKey]` | profissional ou admin | cria ou edita a avaliacao do usuario logado |
| `DELETE` | `/api/reviews/[workoutKey]` | profissional ou admin | remove a avaliacao do usuario logado |
| `POST` | `/api/professional-requests` | sim | nova solicitacao profissional de quem ja tem conta (ex.: apos rejeicao, com outro CREF) |
| `GET` | `/api/notifications` | sim | ultimas 50 notificacoes e total de nao lidas |
| `PATCH` | `/api/notifications` | sim | marca como lidas as notificacoes em `ids` (ou todas) |
| `GET` | `/api/admin/professional-requests` | admin | solicitacoes, filtra por `status` e busca por `q` (nome, e-mail, CREF), com contagem por status |
| `GET` | `/api/admin/audit` | admin | ultimas 200 decisoes sobre cadastros profissionais |
| `GET` | `/api/admin/professional-requests/[id]` | admin | detalhes de uma solicitacao |
| `POST` | `/api/admin/professional-requests/[id]/approve` | admin | aprova; exige `crefChecked: true` |
| `POST` | `/api/admin/professional-requests/[id]/reject` | admin | rejeita; `reason` opcional |
| `GET` | `/api/health` | nao | healthcheck |

## Como o gerador monta o treino

O plano nao e sorteado. Cada vaga do dia tem um grupo muscular definido; os
exercicios desse grupo recebem uma pontuacao e o de maior nota fica com a vaga:

- **+80** se e favorito do aluno
- **+16** se e um movimento composto na primeira vaga do dia
- **+8** se o aluno e iniciante e o exercicio tambem
- **+4** se usa carga externa e o aluno nao e iniciante
- **-12** se e avancado e o aluno e intermediario
- **-6** por vez que o mesmo padrao de movimento ja apareceu na semana

Um padrao de movimento entra no maximo uma vez por dia enquanto houver opcoes. O
desempate e pelo `id`, entao as mesmas preferencias sempre geram o mesmo plano.
As series, as pausas e a troca de aparelho entram na conta do tempo, que limita
quantos exercicios cabem na sessao. No fim, o gerador garante abdomen na semana
e sinaliza nas notas os grupos que ficaram de fora.

Os equipamentos escolhidos filtram o catalogo antes da pontuacao.

## Estrutura

```
prisma/schema.prisma      models e enums do banco
prisma/migrations/        historico de migrations do banco
src/app/api/              rotas REST
src/components/           CoreUpApp e componentes de UI
src/data/exercises.json   catalogo: 389 exercicios ativos e os arquivados
src/lib/                  auth, prisma, schemas, gerador de treino
src/types/fitness.ts      tipos de dominio
```

## Sobre os dados

O catalogo de exercicios e um JSON estatico, nao uma tabela. Por isso as rotas
que recebem `exerciseId` validam manualmente contra o catalogo antes de gravar,
ja que nao existe chave estrangeira cobrindo essa relacao.

Exercicios com `"arquivado": true` saem da biblioteca e do gerador, mas
continuam no arquivo para que planos e historicos antigos mostrem o nome certo.
Nao apague nem reutilize um `id`.

## Seguranca e LGPD

- **Limite de tentativas:** login bloqueia por 15 minutos apos 5 senhas erradas
  no mesmo e-mail ou 20 no mesmo IP; cadastro aceita 5 contas por IP por hora;
  exclusao de conta bloqueia apos 5 senhas erradas. As tentativas ficam na
  tabela `AuthAttempt`, porque na Vercel cada requisicao pode cair numa
  instancia diferente. A API responde `429` com o cabecalho `Retry-After`.
- **Consentimento:** o cadastro exige aceite da Politica de Privacidade e do uso
  dos dados de saude. A data fica em `User.privacyAcceptedAt`.
- **Politica de Privacidade:** pagina em `/privacidade`. O e-mail de contato e a
  data de atualizacao ficam em `src/lib/legal.ts`.
- **Exclusao de conta:** perfil, em "Dados da conta". Apaga o usuario e, em
  cascata, sessoes, treinos, historico e medidas.
- **Portabilidade:** no mesmo lugar, "Baixar meus dados" gera um JSON com tudo
  da conta, sem hash de senha, sessoes ou tokens.
- **Links por e-mail:** o token vale 1 hora (senha) ou 24 horas (confirmacao),
  so funciona uma vez, fica no banco apenas como hash e vai depois do `#` do
  endereco, para nao aparecer em logs.

## Papeis e aprovacao de profissionais

| Papel (`User.accountType`) | Acesso |
| --- | --- |
| `USER` | todas as funcionalidades comuns |
| `PROFESSIONAL` | tudo do `USER` + avaliar treinos; so existe depois de aprovado |
| `ADMIN` | tudo dos anteriores + area administrativa (aba Admin) |

O papel e lido do banco em toda requisicao. O login nao pede o tipo de conta.

### Primeiro acesso do administrador

```bash
npm run admin:create
```

O script pede e-mail, nome e senha no terminal (a senha nao aparece ao digitar)
e cria a conta ja como `ADMIN`. Tambem aceita `ADMIN_EMAIL`, `ADMIN_NAME` e
`ADMIN_PASSWORD` como variaveis de ambiente. Se o e-mail ja existir, a conta e
promovida a `ADMIN` sem trocar a senha. Depois disso, entre pelo login normal.
O cadastro do app nunca cria administradores.

### Fluxo do cadastro profissional

1. A pessoa escolhe "Profissional de Educacao Fisica" no cadastro. A conta e
   criada como `USER` e uma `ProfessionalRequest` fica `PENDING`.
2. Todo `ADMIN` recebe uma notificacao persistida (`Notification`).
3. Na aba Admin, o administrador confere o CREF no CONFEF/CREF do estado e
   aprova (precisa marcar a confirmacao) ou rejeita (motivo opcional). Data e
   responsavel ficam registrados na solicitacao e na trilha `AuditLog`, que
   guarda os nomes em texto e sobrevive a exclusao das contas.
4. Ao aprovar, a conta vira `PROFESSIONAL`. Nas duas decisoes, o profissional
   recebe uma notificacao. O app relê a conta a cada 30 s e quando a janela
   volta ao foco, entao o status muda sem novo cadastro.

### Regras do CREF

- O numero e normalizado para o formato oficial `000000-G` (6 digitos e
  categoria G ou P); aceita variacoes como `cref 12345 g/sp`.
- `ProfessionalRequest.crefKey` (`000000/UF`) e unico no banco e ignora a
  categoria, entao trocar G por P ou usar outro e-mail nao libera o registro.
  Cadastros simultaneos com o mesmo CREF esbarram nesse indice.
- Uma solicitacao `PENDING`, `APPROVED` ou `REJECTED` bloqueia o CREF para
  sempre. Excluir a conta nao apaga a solicitacao (`userId` vira `null`).
- Quem foi rejeitado pode enviar uma nova solicitacao com outro CREF pelo perfil.

### Treinos avaliaveis

Ficam em `src/data/reviewable-workouts.ts`. A chave de cada treino liga as
avaliacoes gravadas em `WorkoutReview`; nao altere uma chave existente.
