# Zelink

Sitio, mapa de cobertura, planes, área del abonado y gestión para un proveedor regional de fibra, en un solo producto. Consulto si la fibra llega a mi calle por código postal, contrato eligiendo el día de instalación y luego pago mi factura (todo o una parte, de 1 a 12 cuotas), abro tickets con foto, agendo visitas técnicas y mido mi velocidad real en el navegador. El proveedor registra barrios y rangos de código postal, planes con foto del equipo, abonados, contratos y facturas, y sigue pedidos, tickets, instalaciones y métricas reales con exportación CSV.

![Landing de Zelink con mapa de cobertura](docs/assets/landing-1440.png)
![Planes en la regla de velocidad](docs/assets/planos-1440.png)

English: [README.md](README.md) · Português: [README.pt-BR.md](README.pt-BR.md)

## Stack

Angular 20 + TypeScript (zoneless, componentes propios, sin UI nativa del navegador), Hono en Node 24 con `node:sqlite`, fuente Mulish autoalojada, Vitest y Playwright.

## Cómo lo ejecuto

```bash
npm ci
npm run build
npm start          # http://localhost:8787
```

Primer uso: abro el sitio, entro en "Mi área" y registro la cuenta del proveedor. Después registro barrios de cobertura y planes: el sitio solo responde cobertura con esa base registrada.

`SEED_DEMO=1 npm start` carga datos ficticios etiquetados, solo para pruebas y capturas. Nunca viene activado.

## Configuración

Variables en `.env.example`: servidor y base (`PORT`, `DATABASE_PATH`, `APP_URL`, `COOKIE_SECURE`), correo de recuperación (`SMTP_*`) y pago (`PAYMENT_PROVIDER` = `mercadopago`, `stripe` o `pix`, con credenciales y secretos de webhook). Webhooks en `/api/webhooks/<proveedor>`, siempre con firma verificada antes de liquidar una factura.

## Verificación

```bash
npm run check && npm test && npm run build && npm run test:e2e
```

## Licencia

MIT — ver [LICENSE](LICENSE).
