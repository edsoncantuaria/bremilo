# Zelink

Site, mapa de cobertura, planos, área do assinante e gestão para provedor regional de fibra — num produto só. Consulta de cobertura pelo CEP, contratação com dia de instalação, pagamento da fatura (tudo ou uma parte, de 1 a 12 vezes), chamado com foto, visita técnica e medição de velocidade real no navegador. O provedor cadastra bairros e faixas de CEP, planos com foto do equipamento, assinantes, contratos e faturas, e acompanha pedidos, chamados, instalações e métricas reais com exportação CSV.

![Landing do Zelink como campo verde-petróleo em tela cheia com o mapa de cobertura e nós lima](docs/assets/landing-1440.png)
![Planos na régua de velocidade](docs/assets/planos-1440.png)
![Mapa e planos do provedor](docs/assets/admin-mapa-1440.png)
![Faturas do assinante](docs/assets/assinante-1440.png)

English: [README.md](README.md) · Español: [README.es.md](README.es.md)

## O que tem dentro

- **Site público** em pt-BR, inglês e espanhol: landing com mapa de nós de fibra, planos na régua de velocidade, consulta de cobertura por CEP contra a base cadastrada (sem inventar cobertura), landing de campanha com rastreio de clique, FAQ e WhatsApp configurável.
- **Contratação**: pedido com endereço, plano e dia de instalação no calendário próprio; funil de pedidos no painel.
- **Área do assinante**: contrato, faturas com 2ª via imprimível, pagamento parcial e parcelado (Mercado Pago, Stripe ou Pix por ambiente, webhook assinado), histórico, chamado com foto, visita técnica agendada, teste de velocidade medido no navegador e pedido de troca de plano.
- **Painel do provedor**: logo e dados do provedor, cobertura por cidade/bairro/faixa de CEP com polígono, planos com foto do roteador, assinantes com foto e contrato, geração de faturas do mês, faturas vencidas, chamados, instalações do dia, métricas reais e CSV.
- **Conta completa**: cadastro do provedor, login com sessão HttpOnly, senha com scrypt, recuperação por e-mail SMTP real, rate limit e autorização por papel no servidor.

## Stack

Angular 20 + TypeScript (zoneless, componentes próprios, zero UI nativa), Hono em Node 24 com `node:sqlite`, fonte Mulish self-hosted, Vitest e Playwright.

## Como executar

```bash
npm ci
npm run build
npm start          # http://localhost:8787
```

Primeiro uso: abra o site, entre em "Área do assinante" e cadastre a conta do provedor. Depois cadastre bairros de cobertura e planos — o site só responde cobertura com essa base.

`SEED_DEMO=1 npm start` carrega dados fictícios rotulados, só para testes e capturas. Nunca vem ligado.

## Configuração

Variáveis em `.env.example`: servidor e banco (`PORT`, `DATABASE_PATH`, `APP_URL`, `COOKIE_SECURE`), e-mail de recuperação (`SMTP_*`) e pagamento (`PAYMENT_PROVIDER` = `mercadopago`, `stripe` ou `pix`, com as credenciais e segredos de webhook de cada um). Webhooks em `/api/webhooks/<provedor>`, sempre com assinatura verificada antes de baixar fatura.

## Verificação

```bash
npm run check && npm test && npm run build && npm run test:e2e
npm run screenshots
```

Roda de clone limpo com `npm ci`, sem segredo e sem rede externa (dublês nos testes).

## Deploy

Build, variáveis de ambiente, `npm start` atrás do proxy reverso com HTTPS, webhook do provedor de pagamento apontando para `/api/webhooks/<provedor>` e backup do arquivo SQLite.

## Licença

MIT — ver [LICENSE](LICENSE).
