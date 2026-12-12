# Security

Report vulnerabilities privately to the repository owner instead of opening a public issue.

- Passwords are hashed with scrypt; sessions are HttpOnly cookies with hashed tokens at rest.
- Password recovery sends a real email through SMTP and never returns the token to the browser.
- Payment webhooks (Mercado Pago, Stripe, Pix) are signature-verified before any invoice changes.
- Uploads are validated by magic bytes (PNG, JPEG, WebP) and size-limited.
- Authorization is enforced on the server by role and provider/subscriber ownership.
- Secrets live only in environment variables; see `.env.example` for names.
