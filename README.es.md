# Bremilo

Central de red y gestión para proveedor regional de fibra.

## Qué hace
- **Sitio público**: consulta de cobertura por código postal/CEP (base real por barrio/rango), planes en regla de velocidad, pedido de instalación con fecha/franja y captura de leads fuera de cobertura.
- **Proveedor**: operación del día (instalaciones/visitas), red (rangos de CEP con demanda sin cobertura), planes (foto del equipo, destacado, activar/desactivar), abonados/contratos, cobranza (facturas, pagos parciales/totales 1–12x, cancelación preservando lo pagado), soporte (tickets con foto, respuesta, visitas técnicas), informes/exportación CSV/backup JSON, cuenta.
- **Abonado**: plan/contrato, facturas con saldo y 2ª vía, pago parcial/total, tickets con foto, agenda de visita, prueba de velocidad real (descarga/subida/latencia), solicitud de cambio de plan.

## Límites honestos
- El pago real depende de env (`Mercado Pago`, `Stripe`, `Pix` genérico o manual). Sin configuración, el cobro falla de forma visible y honesta; el registro manual parcial/total sigue disponible.
- Los webhooks de pago son firmados/idempotentes en el servidor; sin proveedor configurado no hay confirmación automática.
- El correo de recuperación exige SMTP configurado; sin env la API devuelve error claro.
- Sin mapa geográfico inventado: la cobertura es registro tabular por barrio/rango de CEP.

## Ejecutar local
```bash
npm ci
cp .env.example .env
npm run dev
# servidor: npm run build && PORT=8787 npx tsx server/index.ts
```

## Env / producción
Ver `.env.example`. Variables clave: `PORT`, `DATABASE_PATH`, `SEED_DEMO` (solo demo), `AUTH_COOKIE_SECURE`, `APP_BASE_URL`, SMTP (`SMTP_*`), pago (`PAYMENT_PROVIDER`, `MERCADOPAGO_*`, `STRIPE_*`, `PIX_*`).
Producción: `SEED_DEMO=0`, `AUTH_COOKIE_SECURE=1` detrás de HTTPS, configurar SMTP y pago/webhook o mantener operación manual. Backup: `GET /api/admin/backup.json` (admin autenticado).

## Validación
```bash
npm run check
npm test
npm run build
npm run test:e2e
```

## Foto
Hero: Wikimedia Commons — “Easton Utilities Fiber Optic Cable Work Demonstration (20230920-USDA-RD-CDP-4778).jpg”, USDA Rural Development (USDAgov), dominio público. Archivo: `public/images/hero-fiber.jpg`.
