# Bremilo

[English](README.md) · [Português](README.pt-BR.md) · **[Español](README.es.md)**

Central de red y panel operativo para proveedores regionales de fibra: sitio público de cobertura e instalación, gestión diaria del proveedor y área de autoservicio del abonado.

## Qué es

Bremilo es una única aplicación web (frontend Angular 20 servido por un servidor Hono + Node.js con SQLite) para un proveedor regional de fibra. La interfaz está disponible en portugués, inglés y español; los importes monetarios se guardan en centavos y se muestran en reales brasileños.

### Sitio público

- **Consulta de cobertura por CEP** contra la base tabular de barrios/rangos de CEP registrada por el proveedor; solo los rangos registrados responden como cubiertos y los CEP fuera de cobertura quedan como lead registrado.
- **Planes en la regla de velocidad**: escala proporcional en Mbps, precio, tasa de instalación, fidelidad, beneficios y equipo.
- **Solicitud de instalación**: nombre, correo, teléfono, dirección, CEP, plan, fecha y franja; las solicitudes cubiertas crean una visita de instalación y las no cubiertas quedan registradas como interés de cobertura.
- **Landing de campaña**: título y texto de campaña editables, seguimiento de conversión por CTA y foto hero con crédito.

### Panel del proveedor

- **Operación**: vista del día de instalaciones y visitas, leads abiertos y excepciones, cambio de estado de lead y conversión de lead en abonado con contrato y primera factura.
- **Red**: rangos de cobertura por ciudad, barrio y CEP inicial/final con validación de solapamiento, estado activo/inactivo y demanda de CEP sin cobertura a partir de los leads.
- **Planes**: crear/editar planes con foto del equipo (validada por magic bytes), destacado, activar/desactivar y eliminación.
- **Abonados y contratos**: registro de abonados con foto, estado de contrato (activo, suspendido, cancelado) y solicitudes de cambio de plan.
- **Cobranza**: generación mensual de facturas sin duplicar, pagos manuales parciales o totales, cuotas de 1 a 12, cancelación de factura preservando el importe pagado y código de 2ª vía.
- **Soporte**: tickets con foto, respuestas y estado, programación y ciclo de vida de visitas técnicas (programada, en camino, pendiente, completada, cancelada).
- **Informes y cuenta**: métricas reales calculadas, exportación CSV (abonados, facturas, leads, tickets), backup JSON completo, perfil del proveedor, logo, WhatsApp y texto de campaña.

### Área del abonado

- **Inicio**: plan, contrato, facturas abiertas, próximas visitas y tickets de soporte.
- **Facturas**: saldo, pago parcial o total en 1–12 cuotas, 2ª vía e historial de pagos.
- **Soporte**: abrir ticket con foto opcional, seguir respuestas y pedir visitas técnicas; reprogramar o cancelar visitas programadas.
- **Prueba de velocidad**: medición real en el navegador de descarga, subida y ping contra el servidor, guardada en el historial del abonado.
- **Cambio de plan**: solicitar otro plan activo; el proveedor confirma antes de cambiar el precio del contrato.

## Qué no es

- No mueve dinero ni confirma pagos sin proveedor configurado. Con `PAYMENT_PROVIDER` vacío o sin credenciales, el cobro falla de forma visible y honesta; el registro manual de pago parcial/total sigue disponible para el proveedor.
- Los webhooks de pago se verifican por firma y son idempotentes en el servidor, pero ningún pago se confirma automáticamente sin proveedor configurado y su secreto de webhook.
- La recuperación de contraseña exige un servidor SMTP real; sin `SMTP_HOST` la API devuelve un error claro en lugar de simular el envío de correo.
- No existe mapa geográfico inventado: la cobertura es un registro tabular por ciudad, barrio y rango de CEP.

## Pantallas

![Landing de Bremilo con foto de fibra y consulta de cobertura por CEP](capturas-depois/landing-inicial-1440.png)

| Operación                                                                             | Cobertura y red                                                                      |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| <img src="capturas-depois/sistema-1440.png" alt="Panel de operación del proveedor" width="560"> | <img src="capturas-depois/rede-1440.png" alt="Rangos de cobertura por barrio y CEP" width="560"> |
| <img src="capturas-depois/planos-1440.png" alt="Planes en la regla de velocidad" width="560"> | <img src="capturas-depois/assinante-1440.png" alt="Abonados y contratos" width="560"> |
| <img src="capturas-depois/fatura-1440.png" alt="Cobranza con facturas y pagos" width="560"> | <img src="capturas-depois/suporte-1440.png" alt="Tickets de soporte y visitas técnicas" width="560"> |
| <img src="capturas-depois/relatorio-1440.png" alt="Informes, métricas y exportación" width="560"> | <img src="capturas-depois/login-1440.png" alt="Pantalla de inicio de sesión" width="560"> |

| Landing (390 px)                                                                 | Operación (390 px)                                                                     |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| <img src="capturas-depois/landing-390.png" alt="Landing en 390 px" width="220">  | <img src="capturas-depois/sistema-390.png" alt="Panel de operación en 390 px" width="220"> |
| <img src="capturas-depois/mobile-390.png" alt="Landing móvil en 390 px" width="220"> | <img src="capturas-depois/area-assinante-390.png" alt="Facturas del abonado en 390 px" width="220"> |

## Tecnología y arquitectura

- **Frontend** — Angular 20 con componentes standalone y signals, TypeScript estricto, fuentes `@fontsource/plus-jakarta-sans` y `@fontsource/ibm-plex-mono` integradas e iconos `lucide-static` inline (sin CDN).
- **Backend** — Hono en Node.js (`@hono/node-server`), `node:sqlite` (`DatabaseSync`, modo WAL, claves foráneas activas), runtime `tsx` y `nodemailer` para SMTP. El mismo proceso sirve la API y el frontend compilado en `dist/bremilo/browser`.
- **Datos** — tablas SQLite de proveedores, usuarios, sesiones, tokens de restablecimiento, áreas de cobertura, planes, leads, abonados, contratos, facturas, pagos, tickets, visitas, pruebas de velocidad, cambios de plan, conversiones y rastro de auditoría. Precios y pagos son enteros en centavos; las fechas son cadenas ISO.
- **Autenticación y seguridad** — contraseñas con hash scrypt, cookies de sesión HttpOnly con tokens con hash en reposo (sesión de 14 días), verificación de rol en el servidor (`admin` y `subscriber`) y de propiedad por proveedor/abonado, límite de peticiones en memoria, validación de subida por magic bytes (PNG, JPEG, WebP, data URL de hasta 2,8 MB) y verificación HMAC en los webhooks de pago. Los secretos viven solo en variables de entorno.
- **Diseño** — mesa de operación clara con sidebar índigo-tinta, acento cian de acción, colores semánticos siempre con icono y etiqueta, regla proporcional de velocidad, riel de horario para instalaciones/visitas, controles propios de modal/drawer/calendario/select/upload, sidebar colapsable y barra inferior en móvil.

```
server/             API Hono, esquema SQLite, autenticación, pagos, correo, seed
src/app/            pantallas Angular (landing, operación, red, planes, abonados, cobranza, soporte, informes, abonado)
shared/             tipos compartidos
test/               pruebas de API en Vitest
e2e/                pruebas de extremo a extremo en Playwright
scripts/            generación de iconos y captura real de pantallas
capturas-depois/    capturas actuales (1440 y 390)
capturas-antes/     capturas antiguas conservadas para comparación
docs/               decisiones y assets
public/             foto hero, banderas, favicon, manifest
```

## Requisitos

- Node.js 24.11 o superior y npm (`package.json` exige `node >=24.11`).
- Playwright Chromium para pruebas de extremo a extremo y capturas (`npx playwright install chromium`).

## Variables de entorno

Copie `.env.example` a `.env` y ajuste. Nunca haga commit de `.env` ni de secretos.

| Variable | Predeterminado | Para qué |
| --- | --- | --- |
| `PORT` | `8787` | Puerto HTTP del servidor Node. |
| `DATABASE_PATH` | `data/bremilo.db` | Archivo de base de datos SQLite (modo WAL). |
| `APP_URL` | `http://localhost:8787` | URL pública base usada en enlaces de retorno de pago, enlaces de recuperación de contraseña y detección de cookie Secure. |
| `COOKIE_SECURE` | automático | `1` fuerza el atributo Secure de la cookie, `0` lo desactiva; vacío lo activa solo cuando `APP_URL` empieza con `https://`. |
| `SMTP_HOST` | vacío | Host SMTP para recuperación de contraseña. Vacío hace fallar la recuperación con error visible. |
| `SMTP_PORT` | `587` | Puerto SMTP. |
| `SMTP_SECURE` | vacío | `1` activa TLS implícito en la conexión SMTP. |
| `SMTP_USER` | vacío | Usuario SMTP; activa autenticación SMTP cuando se define. |
| `SMTP_PASS` | vacío | Contraseña SMTP. |
| `SMTP_FROM` | `SMTP_USER` o `bremilo@localhost` | Dirección remitente. |
| `PAYMENT_PROVIDER` | vacío | Proveedor de cobro: `stripe`, `mercadopago` o `pix`. Vacío hace fallar el cobro de forma visible; el registro manual sigue disponible. |
| `MERCADOPAGO_ACCESS_TOKEN` | vacío | Access token de Mercado Pago para preferencias de checkout. |
| `MERCADOPAGO_WEBHOOK_SECRET` | vacío | Secreto para verificar el `x-signature` de Mercado Pago. Sin él, los webhooks de Mercado Pago se rechazan. |
| `STRIPE_SECRET_KEY` | vacío | Clave secreta de Stripe para Checkout Sessions. |
| `STRIPE_WEBHOOK_SECRET` | vacío | Secreto para verificar el encabezado `Stripe-Signature` de Stripe. Sin él, los webhooks de Stripe se rechazan. |
| `PIX_PROVIDER_URL`, `PIX_PROVIDER_KEY` | vacío | Endpoint y clave bearer de la API Pix genérica. Ambos son obligatorios para `PAYMENT_PROVIDER=pix`. |
| `PIX_WEBHOOK_SECRET` | vacío | Secreto para verificar el HMAC del `x-webhook-signature` de Pix. Sin él, los webhooks Pix se rechazan. |
| `SEED_DEMO` | vacío | `1` carga datos demo claramente ficticios en una base vacía. Nunca activar en producción. |

## Ejecutar en local

```bash
npm ci
cp .env.example .env
npm run dev          # servidor de desarrollo Angular con /api redirigido a http://localhost:8787
```

En otra terminal, levante el servidor de la API:

```bash
npm start            # tsx server/index.ts, sirve API + frontend compilado
```

Para una ejecución local similar a producción, compile primero y luego inicie:

```bash
npm run build
npm start
```

Con `SEED_DEMO=1` en una base vacía, el seed demo crea un proveedor ficticio (`Bremilo Fibra`), rangos de cobertura en Niterói, São Gonçalo y Maricá, tres planes, abonados de ejemplo, facturas, un ticket, una visita y leads. Cuentas demo:

| Área | Correo | Contraseña |
| --- | --- | --- |
| Administrador del proveedor | `admin@bremilo.example` | `bremilo-admin-2026` |
| Abonado | `carlos@exemplo.com` | `bremilo-assinante-2026` |

Son cuentas de ejemplo ficticias solo para desarrollo; cualquier proveedor también puede crearse desde la pantalla de registro.

## Pruebas

```bash
npm run check        # tsc server + ngc app + eslint
npm test             # pruebas de API en Vitest (13 pruebas)
npm run build        # build de producción Angular
npm run test:e2e     # suite de extremo a extremo Playwright
npm run screenshots  # build + regenera capturas-depois/ y docs/assets/
```

`npm test` cubre consulta de cobertura y leads, login/cookie de sesión y aislamiento de roles, fallo visible de la recuperación de contraseña sin SMTP, registro de proveedor, validación de imagen por magic bytes, generación de facturas sin duplicar, exportación CSV, fallo visible de pago sin proveedor, validación de pago parcial y cuotas de 1–12, actualización idempotente por webhook Pix firmado, flujos de ticket/visita/prueba de velocidad/cambio de plan del abonado y endpoints reales de bytes de la prueba de velocidad.

`npm run test:e2e` levanta su propio servidor en el puerto 8791 (`E2E_PORT` lo sobrescribe) con `SEED_DEMO=1` y un doble local de proveedor Pix, y verifica el flujo público de cobertura/plan/instalación, login del proveedor/red/planes/conversión de lead/pago parcial, pago parcial/ticket/prueba de velocidad del abonado y ausencia de overflow horizontal en 390, 768, 1366 y 1440 px.

## API y webhooks

- Salud: `GET /health` devuelve `{ ok: true, service: "bremilo" }`.
- Público: `GET /api/public?p=<slug>` (proveedor, planes activos, cobertura activa), `POST /api/coverage/check`, `POST /api/leads`, `POST /api/conversions`.
- Autenticación: `POST /api/auth/register` (crea proveedor y admin), `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/forgot`, `POST /api/auth/reset`, `GET /api/me`.
- Proveedor (cookie de sesión `admin`): `GET /api/admin/overview`, `PUT /api/admin/provider`, `POST /api/admin/coverage`, `DELETE /api/admin/coverage/:id`, `POST /api/admin/plans`, `DELETE /api/admin/plans/:id`, `PATCH /api/admin/leads/:id`, `POST /api/admin/leads/:id/convert`, `POST /api/admin/subscribers`, `PATCH /api/admin/contracts/:id`, `POST /api/admin/invoices/:id/payments`, `PATCH /api/admin/invoices/:id/cancel`, `PATCH /api/admin/plan-changes/:id`, `PATCH /api/admin/tickets/:id`, `POST /api/admin/visits`, `PATCH /api/admin/visits/:id`, `POST /api/admin/invoices/generate`, `GET /api/admin/export.csv?kind=assinantes|faturas|leads|chamados`, `GET /api/admin/backup.json`.
- Abonado (cookie de sesión `subscriber`): `GET /api/subscriber/overview`, `POST /api/subscriber/pay`, `POST /api/subscriber/tickets`, `POST /api/subscriber/visits`, `PATCH /api/subscriber/visits/:id`, `POST /api/subscriber/speedtests`, `POST /api/subscriber/plan-change`.
- Prueba de velocidad: `GET /api/speedtest/ping`, `GET /api/speedtest/download?bytes=...` (100.000 a 8.000.000 bytes), `POST /api/speedtest/upload`.

Webhook de pago: `POST /api/webhooks/:provider` (`stripe`, `mercadopago` o `pix`) lee el cuerpo bruto y verifica la firma antes de cambiar cualquier cosa:

- **Stripe** — `Stripe-Signature: t=<ts>,v1=<hex>`, HMAC-SHA256 con `STRIPE_WEBHOOK_SECRET` sobre `${t}.${rawBody}`.
- **Mercado Pago** — `x-signature: ts=<ts>,v1=<hex>` y `x-request-id`, HMAC-SHA256 con `MERCADOPAGO_WEBHOOK_SECRET` sobre `id:<id>;request-id:<requestId>;ts:<ts>;`.
- **Pix** — `x-webhook-signature: <hex>`, HMAC-SHA256 con `PIX_WEBHOOK_SECRET` sobre el cuerpo bruto.

Las firmas inválidas devuelven `401`. Un evento de pago confirmado marca el pago pendiente correspondiente como `confirmado`, suma su importe al `paid_cents` de la factura (limitado al importe de la factura) y actualiza el estado a `paga` o `parcial`, preservando el estado de factura cancelada; un pago ya confirmado devuelve `{ ok: true, idempotent: true }`.

## Despliegue en producción

1. Use Node.js 24.11+ y ejecute `npm ci && npm run build`.
2. Defina `DATABASE_PATH`, `APP_URL` con el origen público `https://` y `COOKIE_SECURE=1` detrás de un proxy inverso que termina TLS. Mantenga `SEED_DEMO` vacío/0.
3. Configure `SMTP_*` para recuperación de contraseña y, para cobro automático, `PAYMENT_PROVIDER` con las credenciales del proveedor y los secretos de webhook. Sin eso, la operación manual de pagos sigue disponible y los fallos se muestran en la interfaz.
4. Inicie con `npm start` y verifique `GET /health`. El proceso Node sirve tanto `/api` como los assets Angular compilados en `dist/bremilo/browser`.
5. Haga backup del archivo SQLite (más los archivos `-wal`/`-shm`, o use herramienta de backup de SQLite) y use `GET /api/admin/backup.json` para exportación JSON autenticada como admin del proveedor.
6. Mantenga `.env` fuera del control de versiones y rote claves de SMTP/pago cuando sea necesario.

El CI de GitHub Actions (`.github/workflows/ci.yml`) ejecuta `npm ci`, `npm run check`, `npm test`, `npm run build` y `npm run test:e2e` en Ubuntu con Node 24 y Chromium.

## Crédito de la foto

Foto hero: Wikimedia Commons — “Easton Utilities Fiber Optic Cable Work Demonstration (20230920-USDA-RD-CDP-4778).jpg”, USDA Rural Development (USDAgov), dominio público (trabajo del gobierno federal de EE. UU.). Archivo: `public/images/hero-fiber.jpg`. Licencia de las banderas: `public/flags/LICENSE-flag-icons.txt`.

## Licencia

[MIT](LICENSE) © Edson Cantuaria
