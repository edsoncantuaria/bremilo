# Bremilo

**[English](README.md)** · [Português](README.pt-BR.md) · [Español](README.es.md)

Network hub and operations panel for regional fiber ISPs: a public coverage and installation site, the provider's day-to-day management, and a self-service subscriber area.

## What it is

Bremilo is a single web application (Angular 20 frontend served by a Hono + Node.js server with SQLite) for a regional fiber provider. The interface is available in Portuguese, English and Spanish; monetary values are stored in cents and shown in Brazilian reais.

### Public site

- **CEP coverage check** against the provider's registered district/ZIP-range table; only registered ranges answer as covered and uncovered ZIPs become a registered lead.
- **Plans on a speed ruler**: proportional Mbps scale, price, installation fee, loyalty period, benefits and equipment.
- **Installation request**: name, e-mail, phone, address, CEP, plan, date and window; covered requests create an installation visit, uncovered ones are kept as coverage interest.
- **Campaign landing**: editable campaign title and text, CTA conversion tracking, and the hero photo with credit.

### Provider panel

- **Operations**: day view of installations and visits, open leads and exceptions, lead status changes and conversion of a lead into a subscriber with contract and first invoice.
- **Network**: coverage ranges by city, district and CEP start/end with overlap validation, active/inactive state, and uncovered-ZIP demand from leads.
- **Plans**: create/edit plans with equipment photo (validated by magic bytes), featured flag, active/inactive state and removal.
- **Subscribers and contracts**: subscriber registry with photo, contract status (active, suspended, cancelled) and plan-change requests.
- **Billing**: monthly invoice generation without duplicates, manual partial or full payments, installments from 1 to 12, invoice cancellation that preserves the paid amount, and second-copy code.
- **Support**: tickets with photo, replies and status, technical visits scheduling and lifecycle (scheduled, on the way, pending, completed, cancelled).
- **Reports and account**: real calculated metrics, CSV export (subscribers, invoices, leads, tickets), full JSON backup, provider profile, logo, WhatsApp and campaign text.

### Subscriber area

- **Overview**: plan, contract, open invoices, upcoming visits and support tickets.
- **Invoices**: balance, partial or full payment in 1–12 installments, second copy and payment history.
- **Support**: open a ticket with optional photo, follow replies and request technical visits; reschedule or cancel scheduled visits.
- **Speed test**: real in-browser download, upload and ping measurement against the server, recorded in the subscriber's history.
- **Plan change**: request another active plan; the provider confirms before changing the contract price.

## What it is not

- It does not move money or confirm a payment without a configured provider. With `PAYMENT_PROVIDER` empty or missing credentials, checkout fails visibly and honestly; manual partial/full payment records remain available to the provider.
- Payment webhooks are signature-verified and idempotent on the server, but no payment is confirmed automatically without a configured provider and its webhook secret.
- Password recovery requires a real SMTP server; without `SMTP_HOST` the API returns a clear error instead of pretending to send e-mail.
- There is no invented geographic map: coverage is a tabular registry by city, district and CEP range.

## Screens

![Bremilo landing page with fiber photo and CEP coverage check](capturas-depois/landing-inicial-1440.png)

| Operations                                                                             | Coverage and network                                                                 |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| <img src="capturas-depois/sistema-1440.png" alt="Provider operations panel" width="560"> | <img src="capturas-depois/rede-1440.png" alt="Coverage ranges by district and CEP" width="560"> |
| <img src="capturas-depois/planos-1440.png" alt="Plans on a speed ruler" width="560">    | <img src="capturas-depois/assinante-1440.png" alt="Subscribers and contracts" width="560"> |
| <img src="capturas-depois/fatura-1440.png" alt="Billing with invoices and payments" width="560"> | <img src="capturas-depois/suporte-1440.png" alt="Support tickets and technical visits" width="560"> |
| <img src="capturas-depois/relatorio-1440.png" alt="Reports, metrics and export" width="560"> | <img src="capturas-depois/login-1440.png" alt="Login screen" width="560">            |

| Landing (390 px)                                                                 | Operations (390 px)                                                                   |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| <img src="capturas-depois/landing-390.png" alt="Landing page at 390 px" width="220"> | <img src="capturas-depois/sistema-390.png" alt="Operations panel at 390 px" width="220"> |
| <img src="capturas-depois/mobile-390.png" alt="Mobile landing at 390 px" width="220"> | <img src="capturas-depois/area-assinante-390.png" alt="Subscriber invoices at 390 px" width="220"> |

## Stack and architecture

- **Frontend** — Angular 20 standalone components with signals, strict TypeScript, bundled `@fontsource/plus-jakarta-sans` and `@fontsource/ibm-plex-mono` fonts, and inline `lucide-static` icons (no CDN).
- **Backend** — Hono on Node.js (`@hono/node-server`), `node:sqlite` (`DatabaseSync`, WAL mode, foreign keys on), `tsx` runtime and `nodemailer` for SMTP. The same process serves the API and the built frontend from `dist/bremilo/browser`.
- **Data** — SQLite tables for providers, users, sessions, reset tokens, coverage areas, plans, leads, subscribers, contracts, invoices, payments, tickets, visits, speed tests, plan changes, conversions and audit trail. Prices and payments are integer cents; dates are ISO strings.
- **Auth and security** — scrypt password hashes, HttpOnly session cookies with hashed tokens at rest (14-day session), server-side role checks (`admin` and `subscriber`) and provider/subscriber ownership checks, in-memory rate limiting, upload validation by magic bytes (PNG, JPEG, WebP, max 2.8 MB data URL), and HMAC verification on payment webhooks. Secrets live only in environment variables.
- **Design** — light operations workspace with an indigo-ink sidebar, cyan action accent, semantic colors paired with icons and labels, proportional speed ruler, time rail for installations/visits, own modal/drawer/calendar/select/upload controls, collapsible sidebar and mobile bottom bar.

```
server/             Hono API, SQLite schema, auth, payments, mail, seed
src/app/            Angular views (landing, operations, network, plans, subscribers, billing, support, reports, subscriber)
shared/             shared types
test/               Vitest API tests
e2e/                Playwright end-to-end tests
scripts/            icon generation and real screenshot capture
capturas-depois/    current screenshots (1440 and 390)
capturas-antes/     older screenshots kept for comparison
docs/               decisions and assets
public/             hero photo, flags, favicon, manifest
```

## Requirements

- Node.js 24.11 or newer and npm (`package.json` engines require `node >=24.11`).
- Playwright Chromium for end-to-end tests and screenshots (`npx playwright install chromium`).

## Environment variables

Copy `.env.example` to `.env` and adjust. Never commit `.env` or secrets.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `8787` | HTTP port of the Node server. |
| `DATABASE_PATH` | `data/bremilo.db` | SQLite database file (WAL mode). |
| `APP_URL` | `http://localhost:8787` | Public base URL used in payment return links, recovery e-mail links and Secure cookie detection. |
| `COOKIE_SECURE` | auto | `1` forces the Secure cookie flag, `0` disables it; when empty, it is enabled only when `APP_URL` starts with `https://`. |
| `SMTP_HOST` | empty | SMTP host for password recovery. Empty makes recovery fail with a visible error. |
| `SMTP_PORT` | `587` | SMTP port. |
| `SMTP_SECURE` | empty | `1` enables implicit TLS on the SMTP connection. |
| `SMTP_USER` | empty | SMTP username; enables SMTP auth when set. |
| `SMTP_PASS` | empty | SMTP password. |
| `SMTP_FROM` | `SMTP_USER` or `bremilo@localhost` | Sender address. |
| `PAYMENT_PROVIDER` | empty | Checkout provider: `stripe`, `mercadopago` or `pix`. Empty makes checkout fail visibly; manual records remain available. |
| `MERCADOPAGO_ACCESS_TOKEN` | empty | Mercado Pago access token for checkout preferences. |
| `MERCADOPAGO_WEBHOOK_SECRET` | empty | Secret used to verify Mercado Pago `x-signature`. Without it, Mercado Pago webhooks are rejected. |
| `STRIPE_SECRET_KEY` | empty | Stripe secret key for Checkout Sessions. |
| `STRIPE_WEBHOOK_SECRET` | empty | Secret used to verify the Stripe `Stripe-Signature` header. Without it, Stripe webhooks are rejected. |
| `PIX_PROVIDER_URL`, `PIX_PROVIDER_KEY` | empty | Generic Pix API endpoint and bearer key. Both are required for `PAYMENT_PROVIDER=pix`. |
| `PIX_WEBHOOK_SECRET` | empty | Secret used to verify the Pix `x-webhook-signature` HMAC. Without it, Pix webhooks are rejected. |
| `SEED_DEMO` | empty | `1` loads clearly fictional demo data on an empty database. Never enable in production. |

## Run locally

```bash
npm ci
cp .env.example .env
npm run dev          # Angular dev server with /api proxied to http://localhost:8787
```

In another terminal, start the API server:

```bash
npm start            # tsx server/index.ts, serves API + built frontend
```

For a production-like local run, build first and then start:

```bash
npm run build
npm start
```

With `SEED_DEMO=1` on an empty database, the demo seed creates a fictional provider (`Bremilo Fibra`), coverage ranges in Niterói, São Gonçalo and Maricá, three plans, sample subscribers, invoices, a ticket, a visit and leads. Demo accounts:

| Area | E-mail | Password |
| --- | --- | --- |
| Provider admin | `admin@bremilo.example` | `bremilo-admin-2026` |
| Subscriber | `carlos@exemplo.com` | `bremilo-assinante-2026` |

These are fictional sample accounts for development only; any provider can also be created through the registration screen.

## Tests

```bash
npm run check        # tsc server + ngc app + eslint
npm test             # Vitest API tests (13 tests)
npm run build        # Angular production build
npm run test:e2e     # Playwright end-to-end suite
npm run screenshots  # build + regenerate capturas-depois/ and docs/assets/
```

`npm test` covers coverage checks and leads, login/session cookie and role isolation, visible failure of password recovery without SMTP, provider registration, image validation by magic bytes, invoice generation without duplicates, CSV export, visible failure of payment without provider, partial payment and 1–12 installment validation, signed Pix webhook idempotent update, subscriber ticket/visit/speed test/plan-change flows and real speed-test byte endpoints.

`npm run test:e2e` starts its own server on port 8791 (`E2E_PORT` overrides it) with `SEED_DEMO=1` and a local Pix test double, and checks the public coverage/plan/installation flow, provider login/network/plans/lead conversion/partial payment, subscriber partial payment/ticket/speed test, and no horizontal overflow at 390, 768, 1366 and 1440 px.

## API and webhooks

- Health: `GET /health` returns `{ ok: true, service: "bremilo" }`.
- Public: `GET /api/public?p=<slug>` (provider, active plans, active coverage), `POST /api/coverage/check`, `POST /api/leads`, `POST /api/conversions`.
- Auth: `POST /api/auth/register` (creates provider and admin), `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/forgot`, `POST /api/auth/reset`, `GET /api/me`.
- Provider (`admin` session cookie): `GET /api/admin/overview`, `PUT /api/admin/provider`, `POST /api/admin/coverage`, `DELETE /api/admin/coverage/:id`, `POST /api/admin/plans`, `DELETE /api/admin/plans/:id`, `PATCH /api/admin/leads/:id`, `POST /api/admin/leads/:id/convert`, `POST /api/admin/subscribers`, `PATCH /api/admin/contracts/:id`, `POST /api/admin/invoices/:id/payments`, `PATCH /api/admin/invoices/:id/cancel`, `PATCH /api/admin/plan-changes/:id`, `PATCH /api/admin/tickets/:id`, `POST /api/admin/visits`, `PATCH /api/admin/visits/:id`, `POST /api/admin/invoices/generate`, `GET /api/admin/export.csv?kind=assinantes|faturas|leads|chamados`, `GET /api/admin/backup.json`.
- Subscriber (`subscriber` session cookie): `GET /api/subscriber/overview`, `POST /api/subscriber/pay`, `POST /api/subscriber/tickets`, `POST /api/subscriber/visits`, `PATCH /api/subscriber/visits/:id`, `POST /api/subscriber/speedtests`, `POST /api/subscriber/plan-change`.
- Speed test: `GET /api/speedtest/ping`, `GET /api/speedtest/download?bytes=...` (100,000 to 8,000,000 bytes), `POST /api/speedtest/upload`.

Payment webhook: `POST /api/webhooks/:provider` (`stripe`, `mercadopago` or `pix`) reads the raw body and verifies the signature before changing anything:

- **Stripe** — `Stripe-Signature: t=<ts>,v1=<hex>`, HMAC-SHA256 with `STRIPE_WEBHOOK_SECRET` over `${t}.${rawBody}`.
- **Mercado Pago** — `x-signature: ts=<ts>,v1=<hex>` and `x-request-id`, HMAC-SHA256 with `MERCADOPAGO_WEBHOOK_SECRET` over `id:<id>;request-id:<requestId>;ts:<ts>;`.
- **Pix** — `x-webhook-signature: <hex>`, HMAC-SHA256 with `PIX_WEBHOOK_SECRET` over the raw body.

Invalid signatures return `401`. A paid event marks the matching pending payment as `confirmado`, adds its amount to the invoice `paid_cents` (capped at the invoice amount) and updates status to `paga` or `parcial`, preserving a cancelled invoice status; an already confirmed payment returns `{ ok: true, idempotent: true }`.

## Production deployment

1. Use Node.js 24.11+ and run `npm ci && npm run build`.
2. Set `DATABASE_PATH`, `APP_URL` with the public `https://` origin and `COOKIE_SECURE=1` behind a TLS-terminating reverse proxy. Keep `SEED_DEMO` unset/0.
3. Configure `SMTP_*` for password recovery and, for automatic checkout, `PAYMENT_PROVIDER` with the matching provider credentials and webhook secrets. Without them the manual payment operations remain available and failures are shown in the interface.
4. Start with `npm start` and check `GET /health`. The Node process serves both `/api` and the built Angular assets from `dist/bremilo/browser`.
5. Back up the SQLite database file (plus `-wal`/`-shm` files, or use SQLite backup tooling) and use `GET /api/admin/backup.json` for a JSON export while authenticated as the provider admin.
6. Keep `.env` outside version control and rotate SMTP/payment keys as needed.

GitHub Actions CI (`.github/workflows/ci.yml`) runs `npm ci`, `npm run check`, `npm test`, `npm run build` and `npm run test:e2e` on Ubuntu with Node 24 and Chromium.

## Photo credit

Hero photo: Wikimedia Commons — “Easton Utilities Fiber Optic Cable Work Demonstration (20230920-USDA-RD-CDP-4778).jpg”, USDA Rural Development (USDAgov), public domain (US Federal Government work). File: `public/images/hero-fiber.jpg`. Flag icon license: `public/flags/LICENSE-flag-icons.txt`.

## License

[MIT](LICENSE) © Edson Cantuaria
