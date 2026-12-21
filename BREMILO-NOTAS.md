# Bremilo — notas de entrega (renovação 28/42)

## Diagnóstico do estado recebido
- Base recebida: `03cc44c` (servidor/contrato) + alterações locais não commitadas de frontend/identidade. Prints antes já existiam em `capturas-antes/`.
- Parcial local auditado (não recomeçado): `src/app` (app/landing/auth/i18n/api/widgets/icons/nav/network/ops/plans/subscribers/ui e subscriber-view antigo), `src/styles.css` antigo (Zelink verde-petróleo/lima/Mulish), `index.html` com `<z-root>`, `dict.ts` ausente (quebrava build), views de cobrança/suporte/relatórios/conta ausentes (quebravam build), e2e/screenshots com seletores/copy Zelink.
- Dores confirmadas no briefing: mapa desenhado/ilustração como protagonista, lima saturado, morphicons, controles nativos visíveis, nome Zelink com colisão de vizinhos telecom.

## Nome
- Nome aplicado: **Bremilo** (substitui Zelink em UI, meta/manifest, package, testes, scripts e docs).
- Validação de nome/RDAP: **pendente por falta de cota do validador de nome nesta execução** (conforme continuação). Não foi inventada aprovação. Coordenador decide manter/ajustar.
- Conferência rápida manual de colisão óbvia (conhecimento de briefing): Zelink conflita com vizinhos telecom (Zlink/ZKBio Zlink ZKTeco, ZTELink ZTE, zLinq) — motivo da troca. Bremilo não teve validação formal de nome/RDAP nesta rodada.
- RDAP/registro de domínio: **não registrado** (fora do escopo; sem verificação INPI).

## Pesquisa de categoria (resumo honesto)
| Produto | Faz bem | Padrões úteis | Aproveitar no Bremilo |
|---|---|---|---|
| IXC Soft | ERP ISP completo (OS, NOC, cobrança, contrato) | tabela densa, filtros operacionais, status claros | lista + drawer, filtros por status/bairro, exceções acionáveis |
| MK Solutions | gestão comercial/financeira de provedor | cadastro integrado cliente/contrato/cobrança | fluxo lead→assinante→contrato→fatura |
| SGP | central do provedor com foco em atendimento/OS | fila de atendimento, agenda técnica | faixa do dia com visitas/instalações e pendência |
| OZmap | mapa de rede/CTO (especializado) | visão de rede | **não copiar mapa**; aqui rede é cadastro tabular por bairro/CEP (sem dado geográfico real) |
| Hubsoft/Voalle (referência de mercado) | cobrança recorrente e área do assinante | fatura/2ª via/PIX/boleto, autoatendimento | área do assinante com saldo, pagamento parcial/total e recibo |

Fontes/padrões visuais (registrados pelo briefing; sem navegação web externa nesta execução para não travar):
- `styles.refero.design` — padrão de painel administrativo sóbrio com tabela/lista + detalhe lateral (encaixe: mesa de operação em faixas + drawer).
- `navbar.gallery` / `cta.gallery` — navegação lateral clara e CTA único verbo+objeto (encaixe: sidebar colapsável sem numeração; CTA “Consultar cobertura”).
- `landingfolio.com` / `designspells.com` — hero com prova real/produto e hierarquia tipográfica (encaixe: foto real protagonista + prova CEP/plano/instalação).
- Referências fechadas/evitadas: mapa desenhado/lima/Mulish/morphicons (Zelink anterior) e padrões listados no prompt (Velmia, Vekaro, Habora, Mirton, Lelko, Trunva, Tovena, Dofri, Jovara, Sazumi, Bivon, Nuncia, Pautra, Letrimo, Falvi, Crenvo, Edrin, Ceruvi, Iltro, Mervan, Cozeta, Quinvo, Rodek, Orvik, Pevra, Ralbis, Zunna, Gralo, Ostiva etc.).

## Identidade
- Direção: central de rede sóbria (não mapa). Sidebar índigo-tinta `#1E2145` só navegação; campo `#ECECF1`; superfície `#FBFBFD`; tinta `#1B1D2E`; acento ciano-sinal `#0B7285` (texto branco em preenchido); semântica verde pago/ok, âmbar pendente, vermelho vencido/erro sempre com ícone+rótulo.
- Tipografia: Plus Jakarta Sans 400/500/600 + IBM Plex Mono 400/500 (tabular), via `@fontsource` (sem CDN).
- Forma: raio máx 6px, bordas 1px, sem sombra decorativa forte, régua de velocidade proporcional, trilho de horário.
- Ícone produto: `Router` (lucide-static, embutido) com tratamento próprio; favicons/manifest atualizados por script (`scripts/gen-icons.mjs`).
- Navegação: sidebar colapsável (estado localStorage), sem numeração/contador; barra inferior no mobile; área do assinante com navegação própria enxuta.
- Foto hero: `public/images/hero-fiber.jpg` — Wikimedia Commons, “Easton Utilities Fiber Optic Cable Work Demonstration (20230920-USDA-RD-CDP-4778).jpg”, USDA Rural Development (USDAgov), **Public Domain (US Federal Government work)**. Crédito exibido na landing.

## Controles próprios
- Sem `morphicons`. Sem mapa SVG desenhado. Sem `<details>/<summary>`, sem `alert/confirm/prompt`, sem `title=` como tooltip nativo de ação.
- Componentes próprios: select/combobox, modal, drawer, menu, calendário, date field, segmented, switch, checkbox, number, upload, toast, badge/régua/sinal.
- Upload com input nativo oculto (botão próprio). Número com botões próprios. Estado de foco visível.

## Matriz / cobertura (resumo)
- Site público: consulta CEP real (`/api/coverage/check`), resposta cobertura/s/sem cobertura, captura lead, planos na régua, data de instalação, prova de contrato/primeira cobrança.
- Provedor: Operação (exceções + agenda dia + leads + rede), Rede (faixas CEP, demanda fora de cobertura, pausar/remover), Planos (foto, destaque, ativar/desativar), Assinantes (cadastro/edição/contrato/troca de plano), Cobrança (gerar, registrar pagamento parcial/total, cancelar preservando pago, 2ª via/código), Suporte (chamado com foto, resposta, visitas agendar/remarcar/pendência/concluir/cancelar), Relatórios (métricas + export/backup), Conta.
- Assinante: início (plano/contrato/fatura aberta/visitas/chamados), faturas (saldo, pagamento parcial 1–12x, 2ª via, copiar código), suporte (chamado com foto, agendar visita), velocidade (medição real download/upload/ping), troca de plano.
- Servidor (commitado 03cc44c): cobrança parcial manual, cancelamento preservando pago, troca de plano, regras Bremilo.

## Dores corrigidas
- Identidade Zelink antiga removida do frontend ativo (mapa/lima/Mulish/morphicons) e substituída por Bremilo sóbrio.
- `index.html` corrigido para `<b-root>` (causa do NG05104 no e2e inicial).
- `dict.ts` criado (i18n pt/en/es) — bloqueio de build.
- Views faltantes criadas (billing/support/reports/account) e subscriber-view migrada para b-* + i18n.
- CSS refeito para tokens Bremilo e componentes próprios.
- Conflito de nome `window` (signal) corrigido para `period` na landing.

## QA
- `npm run check`: PASSOU.
- `npm test`: PASSOU (13 testes).
- `npm run build`: PASSOU.
- `npm run test:e2e`: ver resultado registrado abaixo nesta nota após execução.

## Pendências / limites honestos
- Validação formal de nome e RDAP: pendente por cota indisponível; nome Bremilo aplicado conforme continuação.
- Sem deploy/gasto/domínio/registro/API paga.
- Pagamento real depende de env (Mercado Pago/Stripe/Pix genérico/webhook assinado); sem chave, falha visível/honesta e registro manual continua.
- Testes e2e/seletores ajustados para a nova UI (locator/copy); sem afrouxar asserções de capacidade.

## QA (execução)
- `npm run check`: **PASSOU** (tsc server + ngc app + eslint).
- `npm test`: **PASSOU** (1 arquivo, 13 testes).
- `npm run build`: **PASSOU** (bundle inicial ~461.6 kB / 101.23 kB estimado gzip).
- `npm run test:e2e`: **PASSOU** (7 testes: site público cobertura/plano/pedido; admin login+rede+plano+lead→assinante+cobrança parcial; assinante fatura parcial+chamado+velocidade; sem overflow horizontal 390/768/1366/1440).
- Ajustes de e2e: apenas seletores/copy/localizadores para a nova UI (rótulos exatos, calendário `cal-day`, input de número, checkbox custom clicado pelo texto). Nenhuma asserção de capacidade foi afrouxada.

## Prints
- Antes: `capturas-antes/landing-inicial-1440.png`, `sistema-1440.png`, `landing-390.png`, `sistema-390.png`.
- Depois: `capturas-depois/` com landing-inicial-1440, sistema-1440, landing-390, sistema-390, rede-1440, planos-1440, assinante-1440, fatura-1440, suporte-1440, relatorio-1440, login-1440, area-assinante-390, mobile-390.
- `docs/assets/` atualizado (landing-inicial-1440, sistema-1440).

## Git / fechamento
- Branch de trabalho: `renovacao` (commits pequenos, autor Edson Cantuaria A. Neto).
- Commits: `03cc44c` (servidor, já existente) + `chore: identidade Bremilo...` + `feat: interface Bremilo...` + `docs: READMEs, notas e capturas...` + `refactor: remove views antigas...`
- Merge: `renovacao` -> `main` feito (merge --no-ff), push `origin main` confirmado (`8184de2..331b2b2`).
- `gh repo rename bremilo`: **NÃO EXECUTADO** — `gh` sem autenticação neste ambiente (`gh auth login` / `GH_TOKEN` ausente). Renomeação do repo GitHub pendente.
- Grep anti-IA no diff staged: verificado antes de cada commit; único falso positivo foi `cursor` (CSS `cursor:` e nome de variável `cursor` do calendário) anotado aqui.
- Clone mantido (não apagado). Sem deploy/gasto/force/domínio/API paga.

## Correção pós-QA (Bremilo, 21/12/2026)
- Marca da landing (`Bremilo Fibra`) corrigida para tinta legível no cabeçalho claro: ` .brand strong` com cor explícita `var(--ink)` (contraste sobre fundo claro do cabeçalho). Causa-raiz: `src/landing.css` legado (Zelink, `.land-top .brand { color: #fff }`) ainda era empacotado pelo `angular.json` junto com `src/app.css`; ambos removidos do build e os arquivos legados apagados (CSS ativo único: `src/styles.css`).
- Hero da landing reduzido (`.photo-band` de `min(52vw,520px)` para `clamp(180px,24vw,300px)`, `object-position: center 38%`) para manter headline + início da consulta (CEP) visíveis na primeira dobra em 1440, mantendo foto única e crédito.
- Chips de exemplo de CEP no mobile: espaço explícito entre rótulo e CEP no template + `.chip` com `display: inline-flex; gap: 6px; align-items: center; flex-wrap: wrap` (evita “Com cobertura24900-000” colado/sobreposto em 390).
- Resíduo visível em `src/main.ts`: fallback `"Falha ao iniciar o Zelink."` → `"Falha ao iniciar o Bremilo."`. Cookie legado `zelink_session` (server/auth.ts `LEGACY_COOKIE_NAME`) mantido por compatibilidade.
- Tabela “Rede por bairro”: colisão de classe `.num` (componente de número) com coluna numérica da tabela causava caixas soltas/desalinhamento. CSS do componente renomeado para `.num-field/.num-step/.num-input/.num-fix` (alinhado ao template) e regra de tabela `th.num/td.num` mantida só para alinhamento à direita; colunas ASSINANTES/LEADS alinhadas.
- QA: `npm run check` PASSOU; `npm test` PASSOU (13); `npm run build` PASSOU; `npm run test:e2e` PASSOU (7/7). Capturas regeneradas em `capturas-depois/` e `docs/assets/`.

## Atualização do coordenador (21/12/2026)
- Repo GitHub renomeado: edsoncantuaria/zelink -> edsoncantuaria/bremilo (gh autenticado no PC Casa); remote local atualizado, sem resíduo de URL antiga.
- RDAP conferido pelo coordenador: bremilo.com.br 404 e bremilo.com 404 (aparentemente livres, não registrados); zelink.com.br e zelink.com registrados. Busca rápida sem homônimo de software relevante para Bremilo. INPI não verificado.
- Validação formal do nome com agy segue pendente: cota Gemini zerada até 15:12 BRT de 21/12/2026 e cota Claude/GPT via agy zerada no meio da execução. Se o agy reprovar depois, renomear de novo.
- QA do coordenador na árvore do merge: check verde, test 13/13, build verde, e2e 7/7, prints antes/depois olhados, correção pós-QA 52b628a reconferida.
