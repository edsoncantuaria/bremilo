# Bremilo

Central de rede e gestão para provedor regional de fibra.

## O que faz
- **Site público**: consulta de cobertura por CEP (base real por bairro/faixa), planos na régua de velocidade, pedido de instalação com data/período e captura de lead fora da cobertura.
- **Provedor**: operação do dia (instalações/visitas), rede (faixas de CEP com demanda sem cobertura), planos (foto do equipamento, destaque, ativar/desativar), assinantes/contratos, cobrança (faturas, pagamento parcial/total 1–12x, cancelamento preservando pago), suporte (chamados com foto, resposta, visitas técnicas), relatórios/exportação CSV/backup JSON, conta.
- **Assinante**: plano/contrato, faturas com saldo e 2ª via, pagamento parcial/total, chamados com foto, agendamento de visita, teste de velocidade real (download/upload/ping), pedido de troca de plano.

## Limites honestos
- Pagamento real depende de env (`Mercado Pago`, `Stripe`, `Pix` genérico ou manual). Sem chave/configuração, a cobrança falha de forma visível e honesta; o registro manual parcial/total continua disponível.
- Webhook de pagamento é assinado/idempotente no servidor; sem provedor configurado não há confirmação automática.
- E-mail de recuperação exige SMTP configurado; sem env a API retorna erro claro.
- Sem mapa geográfico inventado: cobertura é cadastro tabular por bairro/faixa de CEP.

## Telas
Landing (consulta CEP + prova de plano/instalação) · Operação · Rede · Planos · Assinantes · Cobrança · Suporte · Relatórios · Conta · Área do assinante (Início/Faturas/Suporte/Velocidade).

## Rodar local
```bash
npm ci
cp .env.example .env
npm run dev
# API/servidor: npm run start (ou npm run build && PORT=8787 npx tsx server/index.ts)
```

## Env / chaves
Ver `.env.example`. Principais: `PORT`, `DATABASE_PATH`, `SEED_DEMO` (somente demo), `AUTH_COOKIE_SECURE`, `APP_BASE_URL`, SMTP (`SMTP_*`), pagamento (`PAYMENT_PROVIDER`, `MERCADOPAGO_*`, `STRIPE_*`, `PIX_*`).

## Produção
- `SEED_DEMO=0` (ou ausente). Não usar seed demo em produção.
- `AUTH_COOKIE_SECURE=1` atrás de HTTPS.
- Configurar SMTP para recuperação de senha.
- Configurar provedor de pagamento + webhook assinado; sem isso manter operação manual.
- Backup: `GET /api/admin/backup.json` (admin autenticado).

## Validação
```bash
npm run check
npm test
npm run build
npm run test:e2e
```

## Foto
Hero: Wikimedia Commons — “Easton Utilities Fiber Optic Cable Work Demonstration (20230920-USDA-RD-CDP-4778).jpg”, USDA Rural Development (USDAgov), domínio público. Arquivo: `public/images/hero-fiber.jpg`.
