# Contributing

Thanks for helping with Zelink.

1. Fork and create a branch from `main`.
2. `npm ci`, then make your change with tests.
3. Run `npm run check && npm test && npm run build && npm run test:e2e` before opening a pull request.
4. Keep files under 500 lines, no `any`, no native browser UI (own modal, select, calendar and upload components), and neutral copy, with no first person (legal consent and simulated client speech aside).
5. Never commit secrets, `.env` files or real subscriber data. Demo data stays behind `SEED_DEMO=1` and clearly fictional.
