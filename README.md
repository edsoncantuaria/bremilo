# Zelink

Site, coverage map, plans, subscriber area and back office for a regional fiber ISP — in one product. Coverage check by ZIP code, subscription with an installation date, bill payment (in full or in part, 1–12 installments), support tickets with photos, technical visits and real speed measurement in the browser. The provider registers districts and ZIP ranges, plans with equipment photos, subscribers, contracts and invoices, and follows leads, tickets, installations and real metrics with CSV export.

![Zelink landing as a full-screen petrol coverage map with lime fiber nodes](docs/assets/landing-1440.png)
![Plans on the speed ruler](docs/assets/planos-1440.png)
The provider home opens with the petrol-and-lime fiber coverage map visible by default (collapsible), clickable exception badges, dense plan and lead lists with detail and form drawers, and actions in menus.

![Provider map and plans](docs/assets/admin-mapa-1440.png)
![Subscriber invoices](docs/assets/assinante-1440.png)

Português: [README.pt-BR.md](README.pt-BR.md) · Español: [README.es.md](README.es.md)

## Stack

- Angular 20 + TypeScript (zoneless, standalone components, own widgets — no native browser UI)
- Hono on Node 24 with `node:sqlite` (migrations in code, WAL)
- Mulish variable font, self-hosted
- Vitest unit/integration tests, Playwright end-to-end (390/768/1366/1440)

## Run

```bash
npm ci
npm run build
npm start          # http://localhost:8787
```

First use: open the site, choose "Área do assinante" and register the provider account. Then register coverage districts and plans — the public site answers ZIP checks only from that registered base.

For screenshots and tests only, `SEED_DEMO=1 npm start` loads clearly fictional sample data. It is never on by default.

## Configuration (environment)

Copy `.env.example` values into your environment:

| Variable | Purpose |
|---|---|
| `PORT`, `DATABASE_PATH`, `APP_URL`, `COOKIE_SECURE` | server, SQLite file, public URL, secure cookie |
| `SMTP_HOST/PORT/SECURE/USER/PASS/FROM` | password recovery email (real SMTP; without it, recovery fails visibly) |
| `PAYMENT_PROVIDER` | `mercadopago`, `stripe` or `pix` |
| `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET` | Mercado Pago checkout + signed webhook |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Stripe Checkout + signed webhook |
| `PIX_PROVIDER_URL`, `PIX_PROVIDER_KEY`, `PIX_WEBHOOK_SECRET` | generic Pix provider API + HMAC webhook |

Webhooks: `POST /api/webhooks/mercadopago`, `/api/webhooks/stripe`, `/api/webhooks/pix` — all signature-verified before any invoice is settled. Partial payments keep the remaining balance open.

## Develop and verify

```bash
npm run check      # typecheck (server + Angular templates) and lint
npm test           # Vitest
npm run build      # Angular production build
npm run test:e2e   # Playwright flows + overflow checks
npm run screenshots
```

Everything runs from a clean clone with `npm ci`, no secrets and no external network: tests use doubles for payment and mail.

## Deploy

Build, set the environment variables above, run `npm start` behind your reverse proxy (HTTPS), and point the payment provider webhook to `/api/webhooks/<provider>`. Back up the SQLite file at `DATABASE_PATH`.

## License

MIT — see [LICENSE](LICENSE).
