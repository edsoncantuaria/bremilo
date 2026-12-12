# Decisions

## Identity

- **Name:** Zelink — coined, short. Collision check on 2026-12-12: no exact software product named Zelink found (near names ZetaLink, ZeoLink and Zanlink are different marks in other markets); Orvian was discarded because exact software companies already use it.
- **Field:** deep teal-green `#063F33` (hue ~165°) on the landing and coverage map, 40°+ away from the previous three systems (Rivta navy, Bivon magenta, Dozra rust). Contained lime `#B7E26B` for action and fiber nodes. The app is dense and quiet on neutral `#E9EBE7`/`#F8F9F6` with the brand as accent only.
- **Form:** coverage map with fiber nodes and dashed fiber lines, plus a speed ruler whose bars are proportional to plan download. Both appear on the landing, the provider main screen and mobile.
- **Navigation:** the coverage strip — a deep-green band fixed at the bottom that becomes the mobile bottom bar; no sidebar, no top bar with sidebar.
- **Anti-patterns:** no two-column hero with preview card, no identical card grid (plans are ruler rows, data is tables), no sidebar, no pastel field, no cloned green/amber/red trio (states use teal, ochre-dark and brick with icon + label).
- **Type:** Mulish only, self-hosted variable font. Radius 6–8px, tabular numbers for money and speed, AA contrast, `prefers-reduced-motion` respected, explanations in ⓘ popovers.

## Product

- Coverage answers come only from districts/ZIP ranges the provider registered; an uncovered ZIP becomes a registered interest lead, never an invented promise.
- The campaign landing from the absorbed landing-pages issue lives as the `#campanha` section with editable title/text and click conversion tracking.
- Speed test measures real download/upload/ping against this server in the browser and records the result; no invented numbers.
- Payments are created on the provider chosen by environment (Mercado Pago, Stripe or a generic Pix API). Without credentials the action fails visibly; test doubles exist only under `SEED_DEMO=1` in tests and screenshots.
- Password recovery requires real SMTP and fails visibly without it; the token is never returned to the browser or logged.

## Stack

Angular 20 (zoneless standalone) differs from the previous system's SolidJS; Hono + `node:sqlite` keeps the backend a single Node process that also serves the built frontend. SQLite file backup is the operator's responsibility, documented in the README.
