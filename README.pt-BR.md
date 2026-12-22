# Bremilo

[English](README.md) · **[Português](README.pt-BR.md)** · [Español](README.es.md)

Central de rede e painel operacional para provedores regionais de fibra: site público de cobertura e instalação, gestão do dia a dia do provedor e área de autoatendimento do assinante.

## O que é

Bremilo é uma única aplicação web (frontend Angular 20 servido por um servidor Hono + Node.js com SQLite) para provedor regional de fibra. A interface está disponível em português, inglês e espanhol; valores monetários são armazenados em centavos e exibidos em reais.

### Site público

- **Consulta de cobertura por CEP** contra a base tabular de bairros/faixas de CEP cadastrada pelo provedor; só faixas cadastradas respondem como cobertas e CEPs fora da cobertura viram lead registrado.
- **Planos na régua de velocidade**: escala proporcional em Mbps, preço, taxa de instalação, fidelidade, benefícios e equipamento.
- **Pedido de instalação**: nome, e-mail, telefone, endereço, CEP, plano, data e período; pedidos cobertos criam visita de instalação e os sem cobertura ficam registrados como interesse de cobertura.
- **Landing de campanha**: título e texto de campanha editáveis, rastreamento de conversão por CTA e foto hero com crédito.

### Painel do provedor

- **Operação**: visão do dia de instalações e visitas, leads abertos e exceções, mudança de status de lead e conversão de lead em assinante com contrato e primeira fatura.
- **Rede**: faixas de cobertura por cidade, bairro e CEP inicial/final com validação de sobreposição, estado ativo/inativo e demanda de CEPs sem cobertura a partir dos leads.
- **Planos**: criar/editar planos com foto do equipamento (validada por magic bytes), destaque, ativar/desativar e remoção.
- **Assinantes e contratos**: cadastro de assinantes com foto, status de contrato (ativo, suspenso, cancelado) e pedidos de troca de plano.
- **Cobrança**: geração mensal de faturas sem duplicar, pagamentos manuais parciais ou totais, parcelamento de 1 a 12 vezes, cancelamento de fatura preservando o valor pago e código da 2ª via.
- **Suporte**: chamados com foto, respostas e status, agendamento e ciclo de vida de visitas técnicas (agendada, a caminho, pendência, concluída, cancelada).
- **Relatórios e conta**: métricas reais calculadas, exportação CSV (assinantes, faturas, leads, chamados), backup JSON completo, perfil do provedor, logo, WhatsApp e texto da campanha.

### Área do assinante

- **Início**: plano, contrato, faturas em aberto, próximas visitas e chamados de suporte.
- **Faturas**: saldo, pagamento parcial ou total em 1–12 vezes, 2ª via e histórico de pagamentos.
- **Suporte**: abrir chamado com foto opcional, acompanhar respostas e pedir visitas técnicas; remarcar ou cancelar visitas agendadas.
- **Teste de velocidade**: medição real no navegador de download, upload e ping contra o servidor, gravada no histórico do assinante.
- **Troca de plano**: solicitar outro plano ativo; o provedor confirma antes de alterar o preço do contrato.

## O que não é

- Não movimenta dinheiro nem confirma pagamento sem provedor configurado. Com `PAYMENT_PROVIDER` vazio ou sem credenciais, a cobrança falha de forma visível e honesta; o registro manual de pagamento parcial/total continua disponível ao provedor.
- Os webhooks de pagamento são verificados por assinatura e idempotentes no servidor, mas nenhum pagamento é confirmado automaticamente sem provedor configurado e seu segredo de webhook.
- A recuperação de senha exige um servidor SMTP real; sem `SMTP_HOST` a API retorna erro claro em vez de fingir envio de e-mail.
- Não existe mapa geográfico inventado: a cobertura é um cadastro tabular por cidade, bairro e faixa de CEP.

## Telas

![Landing do Bremilo com foto de fibra e consulta de cobertura por CEP](capturas-depois/landing-inicial-1440.png)

| Operação                                                                               | Cobertura e rede                                                                     |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| <img src="capturas-depois/sistema-1440.png" alt="Painel de operação do provedor" width="560"> | <img src="capturas-depois/rede-1440.png" alt="Faixas de cobertura por bairro e CEP" width="560"> |
| <img src="capturas-depois/planos-1440.png" alt="Planos na régua de velocidade" width="560"> | <img src="capturas-depois/assinante-1440.png" alt="Assinantes e contratos" width="560"> |
| <img src="capturas-depois/fatura-1440.png" alt="Cobrança com faturas e pagamentos" width="560"> | <img src="capturas-depois/suporte-1440.png" alt="Chamados de suporte e visitas técnicas" width="560"> |
| <img src="capturas-depois/relatorio-1440.png" alt="Relatórios, métricas e exportação" width="560"> | <img src="capturas-depois/login-1440.png" alt="Tela de login" width="560">          |

| Landing (390 px)                                                                 | Operação (390 px)                                                                     |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| <img src="capturas-depois/landing-390.png" alt="Landing em 390 px" width="220">  | <img src="capturas-depois/sistema-390.png" alt="Painel de operação em 390 px" width="220"> |
| <img src="capturas-depois/mobile-390.png" alt="Landing mobile em 390 px" width="220"> | <img src="capturas-depois/area-assinante-390.png" alt="Faturas do assinante em 390 px" width="220"> |

## Tecnologia e arquitetura

- **Frontend** — Angular 20 com componentes standalone e signals, TypeScript estrito, fontes `@fontsource/plus-jakarta-sans` e `@fontsource/ibm-plex-mono` embutidas e ícones `lucide-static` inline (sem CDN).
- **Backend** — Hono no Node.js (`@hono/node-server`), `node:sqlite` (`DatabaseSync`, modo WAL, chaves estrangeiras ligadas), runtime `tsx` e `nodemailer` para SMTP. O mesmo processo serve a API e o frontend compilado em `dist/bremilo/browser`.
- **Dados** — tabelas SQLite de provedores, usuários, sessões, tokens de redefinição, áreas de cobertura, planos, leads, assinantes, contratos, faturas, pagamentos, chamados, visitas, testes de velocidade, trocas de plano, conversões e trilha de auditoria. Preços e pagamentos são inteiros em centavos; datas são strings ISO.
- **Autenticação e segurança** — senhas com hash scrypt, cookies de sessão HttpOnly com tokens com hash em repouso (sessão de 14 dias), verificação de papel no servidor (`admin` e `subscriber`) e de propriedade por provedor/assinante, limite de requisições em memória, validação de upload por magic bytes (PNG, JPEG, WebP, data URL de até 2,8 MB) e verificação HMAC nos webhooks de pagamento. Segredos ficam apenas em variáveis de ambiente.
- **Design** — mesa de operação clara com sidebar índigo-tinta, acento ciano de ação, cores semânticas sempre com ícone e rótulo, régua proporcional de velocidade, trilho de horário para instalações/visitas, controles próprios de modal/drawer/calendário/select/upload, sidebar colapsável e barra inferior no celular.

```
server/             API Hono, esquema SQLite, autenticação, pagamentos, e-mail, seed
src/app/            telas Angular (landing, operação, rede, planos, assinantes, cobrança, suporte, relatórios, assinante)
shared/             tipos compartilhados
test/               testes de API em Vitest
e2e/                testes ponta a ponta em Playwright
scripts/            geração de ícones e captura real de telas
capturas-depois/    capturas atuais (1440 e 390)
capturas-antes/     capturas antigas mantidas para comparação
docs/               decisões e assets
public/             foto hero, bandeiras, favicon, manifest
```

## Requisitos

- Node.js 24.11 ou mais novo e npm (`package.json` exige `node >=24.11`).
- Playwright Chromium para testes ponta a ponta e capturas (`npx playwright install chromium`).

## Variáveis de ambiente

Copie `.env.example` para `.env` e ajuste. Nunca comite `.env` nem segredos.

| Variável | Padrão | Para quê |
| --- | --- | --- |
| `PORT` | `8787` | Porta HTTP do servidor Node. |
| `DATABASE_PATH` | `data/bremilo.db` | Arquivo do banco SQLite (modo WAL). |
| `APP_URL` | `http://localhost:8787` | URL pública base usada nos links de retorno de pagamento, links de recuperação de senha e detecção de cookie Secure. |
| `COOKIE_SECURE` | automático | `1` força o atributo Secure do cookie, `0` desliga; vazio ativa apenas quando `APP_URL` começa com `https://`. |
| `SMTP_HOST` | vazio | Host SMTP para recuperação de senha. Vazio faz a recuperação falhar com erro visível. |
| `SMTP_PORT` | `587` | Porta SMTP. |
| `SMTP_SECURE` | vazio | `1` ativa TLS implícito na conexão SMTP. |
| `SMTP_USER` | vazio | Usuário SMTP; ativa autenticação SMTP quando definido. |
| `SMTP_PASS` | vazio | Senha SMTP. |
| `SMTP_FROM` | `SMTP_USER` ou `bremilo@localhost` | Endereço remetente. |
| `PAYMENT_PROVIDER` | vazio | Provedor de cobrança: `stripe`, `mercadopago` ou `pix`. Vazio faz a cobrança falhar visivelmente; o registro manual continua disponível. |
| `MERCADOPAGO_ACCESS_TOKEN` | vazio | Access token do Mercado Pago para preferências de checkout. |
| `MERCADOPAGO_WEBHOOK_SECRET` | vazio | Segredo para verificar o `x-signature` do Mercado Pago. Sem ele, os webhooks do Mercado Pago são rejeitados. |
| `STRIPE_SECRET_KEY` | vazio | Chave secreta do Stripe para Checkout Sessions. |
| `STRIPE_WEBHOOK_SECRET` | vazio | Segredo para verificar o cabeçalho `Stripe-Signature` do Stripe. Sem ele, os webhooks do Stripe são rejeitados. |
| `PIX_PROVIDER_URL`, `PIX_PROVIDER_KEY` | vazio | Endpoint e chave bearer da API Pix genérica. Ambos são obrigatórios para `PAYMENT_PROVIDER=pix`. |
| `PIX_WEBHOOK_SECRET` | vazio | Segredo para verificar o HMAC do `x-webhook-signature` do Pix. Sem ele, os webhooks Pix são rejeitados. |
| `SEED_DEMO` | vazio | `1` carrega dados demo claramente fictícios em banco vazio. Nunca ativar em produção. |

## Rodar localmente

```bash
npm ci
cp .env.example .env
npm run dev          # servidor de desenvolvimento Angular com /api redirecionado para http://localhost:8787
```

Em outro terminal, suba o servidor da API:

```bash
npm start            # tsx server/index.ts, serve API + frontend compilado
```

Para uma execução local parecida com produção, compile antes e depois inicie:

```bash
npm run build
npm start
```

Com `SEED_DEMO=1` em banco vazio, o seed demo cria um provedor fictício (`Bremilo Fibra`), faixas de cobertura em Niterói, São Gonçalo e Maricá, três planos, assinantes de exemplo, faturas, um chamado, uma visita e leads. Contas demo:

| Área | E-mail | Senha |
| --- | --- | --- |
| Administrador do provedor | `admin@bremilo.example` | `bremilo-admin-2026` |
| Assinante | `carlos@exemplo.com` | `bremilo-assinante-2026` |

São contas de exemplo fictícias só para desenvolvimento; qualquer provedor também pode ser criado pela tela de cadastro.

## Testes

```bash
npm run check        # tsc server + ngc app + eslint
npm test             # testes de API em Vitest (13 testes)
npm run build        # build de produção Angular
npm run test:e2e     # suíte ponta a ponta Playwright
npm run screenshots  # build + regenera capturas-depois/ e docs/assets/
```

`npm test` cobre consulta de cobertura e leads, login/cookie de sessão e isolamento de papéis, falha visível da recuperação de senha sem SMTP, cadastro de provedor, validação de imagem por magic bytes, geração de faturas sem duplicar, exportação CSV, falha visível de pagamento sem provedor, validação de pagamento parcial e parcelas de 1–12, atualização idempotente por webhook Pix assinado, fluxos de chamado/visita/teste de velocidade/troca de plano do assinante e endpoints reais de bytes do teste de velocidade.

`npm run test:e2e` sobe um servidor próprio na porta 8791 (`E2E_PORT` sobrescreve) com `SEED_DEMO=1` e um dublê local de provedor Pix, e verifica o fluxo público de cobertura/plano/instalação, login do provedor/rede/planos/conversão de lead/pagamento parcial, pagamento parcial/chamado/teste de velocidade do assinante e ausência de overflow horizontal em 390, 768, 1366 e 1440 px.

## API e webhooks

- Saúde: `GET /health` retorna `{ ok: true, service: "bremilo" }`.
- Público: `GET /api/public?p=<slug>` (provedor, planos ativos, cobertura ativa), `POST /api/coverage/check`, `POST /api/leads`, `POST /api/conversions`.
- Autenticação: `POST /api/auth/register` (cria provedor e admin), `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/forgot`, `POST /api/auth/reset`, `GET /api/me`.
- Provedor (cookie de sessão `admin`): `GET /api/admin/overview`, `PUT /api/admin/provider`, `POST /api/admin/coverage`, `DELETE /api/admin/coverage/:id`, `POST /api/admin/plans`, `DELETE /api/admin/plans/:id`, `PATCH /api/admin/leads/:id`, `POST /api/admin/leads/:id/convert`, `POST /api/admin/subscribers`, `PATCH /api/admin/contracts/:id`, `POST /api/admin/invoices/:id/payments`, `PATCH /api/admin/invoices/:id/cancel`, `PATCH /api/admin/plan-changes/:id`, `PATCH /api/admin/tickets/:id`, `POST /api/admin/visits`, `PATCH /api/admin/visits/:id`, `POST /api/admin/invoices/generate`, `GET /api/admin/export.csv?kind=assinantes|faturas|leads|chamados`, `GET /api/admin/backup.json`.
- Assinante (cookie de sessão `subscriber`): `GET /api/subscriber/overview`, `POST /api/subscriber/pay`, `POST /api/subscriber/tickets`, `POST /api/subscriber/visits`, `PATCH /api/subscriber/visits/:id`, `POST /api/subscriber/speedtests`, `POST /api/subscriber/plan-change`.
- Teste de velocidade: `GET /api/speedtest/ping`, `GET /api/speedtest/download?bytes=...` (100.000 a 8.000.000 bytes), `POST /api/speedtest/upload`.

Webhook de pagamento: `POST /api/webhooks/:provider` (`stripe`, `mercadopago` ou `pix`) lê o corpo bruto e verifica a assinatura antes de alterar qualquer coisa:

- **Stripe** — `Stripe-Signature: t=<ts>,v1=<hex>`, HMAC-SHA256 com `STRIPE_WEBHOOK_SECRET` sobre `${t}.${rawBody}`.
- **Mercado Pago** — `x-signature: ts=<ts>,v1=<hex>` e `x-request-id`, HMAC-SHA256 com `MERCADOPAGO_WEBHOOK_SECRET` sobre `id:<id>;request-id:<requestId>;ts:<ts>;`.
- **Pix** — `x-webhook-signature: <hex>`, HMAC-SHA256 com `PIX_WEBHOOK_SECRET` sobre o corpo bruto.

Assinaturas inválidas retornam `401`. Um evento de pagamento confirmado marca o pagamento pendente correspondente como `confirmado`, soma seu valor ao `paid_cents` da fatura (limitado ao valor da fatura) e atualiza o status para `paga` ou `parcial`, preservando o status de fatura cancelada; um pagamento já confirmado retorna `{ ok: true, idempotent: true }`.

## Deploy em produção

1. Use Node.js 24.11+ e rode `npm ci && npm run build`.
2. Defina `DATABASE_PATH`, `APP_URL` com a origem pública `https://` e `COOKIE_SECURE=1` atrás de um proxy reverso que termina TLS. Mantenha `SEED_DEMO` vazio/0.
3. Configure `SMTP_*` para recuperação de senha e, para cobrança automática, `PAYMENT_PROVIDER` com as credenciais do provedor e os segredos de webhook. Sem isso, a operação manual de pagamentos continua disponível e as falhas aparecem na interface.
4. Inicie com `npm start` e verifique `GET /health`. O processo Node serve tanto `/api` quanto os assets Angular compilados em `dist/bremilo/browser`.
5. Faça backup do arquivo SQLite (mais os arquivos `-wal`/`-shm`, ou use ferramenta de backup do SQLite) e use `GET /api/admin/backup.json` para exportação JSON autenticado como admin do provedor.
6. Mantenha `.env` fora do controle de versão e rotacione chaves de SMTP/pagamento quando necessário.

O CI do GitHub Actions (`.github/workflows/ci.yml`) roda `npm ci`, `npm run check`, `npm test`, `npm run build` e `npm run test:e2e` em Ubuntu com Node 24 e Chromium.

## Crédito da foto

Foto hero: Wikimedia Commons — “Easton Utilities Fiber Optic Cable Work Demonstration (20230920-USDA-RD-CDP-4778).jpg”, USDA Rural Development (USDAgov), domínio público (trabalho do governo federal dos EUA). Arquivo: `public/images/hero-fiber.jpg`. Licença das bandeiras: `public/flags/LICENSE-flag-icons.txt`.

## Licença

[MIT](LICENSE) © Edson Cantuaria
