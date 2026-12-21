# Bremilo

Network hub and operations for regional fiber ISPs.

## What it does
- **Public site**: ZIP/CEP coverage check (real district/range base), speed-ruler plans, installation request with date/window, and out-of-coverage lead capture.
- **Provider**: day operations (installs/visits), network ranges (CEP demand outside coverage), plans (equipment photo, featured, active/inactive), subscribers/contracts, billing (invoices, partial/full payments 1–12x, cancellation preserving paid amount), support (tickets with photo, replies, technical visits), reports/CSV export/JSON backup, account.
- **Subscriber**: plan/contract, invoices with balance and second copy, partial/full payment, tickets with photo, visit scheduling, real speed test (download/upload/ping), plan change request.

## Honest limits
- Real payment depends on env (`Mercado Pago`, `Stripe`, generic `Pix`, or manual). Without config, checkout fails visibly and honestly; manual partial/full records remain available.
- Payment webhooks are signed/idempotent on the server; no automatic confirmation without a configured provider.
- Password recovery email requires SMTP; without env the API returns a clear error.
- No invented geographic map: coverage is tabular by district/CEP range.

## Run locally
```bash
npm ci
cp .env.example .env
npm run dev
# server: npm run build && PORT=8787 npx tsx server/index.ts
```

## Env / production
See `.env.example`. Key vars: `PORT`, `DATABASE_PATH`, `SEED_DEMO` (demo only), `AUTH_COOKIE_SECURE`, `APP_BASE_URL`, SMTP (`SMTP_*`), payment (`PAYMENT_PROVIDER`, `MERCADOPAGO_*`, `STRIPE_*`, `PIX_*`).
Production: `SEED_DEMO=0`, `AUTH_COOKIE_SECURE=1` behind HTTPS, configure SMTP and payment/webhook or keep manual operation. Backup: `GET /api/admin/backup.json` (authenticated admin).

## Validation
```bash
npm run check
npm test
npm run build
npm run test:e2e
```

## Photo credit
Hero: Wikimedia Commons — “Easton Utilities Fiber Optic Cable Work Demonstration (20230920-USDA-RD-CDP-4778).jpg”, USDA Rural Development (USDAgov), public domain. File: `public/images/hero-fiber.jpg`.
