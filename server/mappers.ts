type Row = Record<string, unknown>;
const s = (v: unknown): string => (typeof v === 'string' ? v : '');
const n = (v: unknown): number => (typeof v === 'number' ? v : Number(v ?? 0));
const sn = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);
export const mapProvider = (r: Row) => ({ id: n(r.id), name: s(r.name), slug: s(r.slug), legalName: s(r.legal_name), cnpj: s(r.cnpj), email: s(r.email), phone: s(r.phone), whatsapp: s(r.whatsapp), address: s(r.address), logo: sn(r.logo), campaignTitle: s(r.campaign_title), campaignText: s(r.campaign_text) });
export const mapCoverage = (r: Row) => ({ id: n(r.id), providerId: n(r.provider_id), city: s(r.city), district: s(r.district), cepStart: s(r.cep_start), cepEnd: s(r.cep_end), polygon: s(r.polygon), active: n(r.active) });
export const mapPlan = (r: Row) => ({ id: n(r.id), providerId: n(r.provider_id), name: s(r.name), downMbps: n(r.down_mbps), upMbps: n(r.up_mbps), priceCents: n(r.price_cents), installCents: n(r.install_cents), loyaltyMonths: n(r.loyalty_months), benefits: s(r.benefits), equipment: s(r.equipment), photo: sn(r.photo), featured: n(r.featured), active: n(r.active) });
export const mapLead = (r: Row) => ({ id: n(r.id), providerId: n(r.provider_id), name: s(r.name), email: s(r.email), phone: s(r.phone), cep: s(r.cep), address: s(r.address), district: s(r.district), city: s(r.city), planId: r.plan_id == null ? null : n(r.plan_id), planName: sn(r.plan_name), installDate: s(r.install_date), status: s(r.status), covered: n(r.covered), createdAt: s(r.created_at) });
export const mapSubscriber = (r: Row) => ({ id: n(r.id), providerId: n(r.provider_id), name: s(r.name), email: s(r.email), document: s(r.document), phone: s(r.phone), address: s(r.address), cep: s(r.cep), city: s(r.city), district: s(r.district), photo: sn(r.photo), status: s(r.status) });
export const mapContract = (r: Row) => ({ id: n(r.id), providerId: n(r.provider_id), subscriberId: n(r.subscriber_id), planId: n(r.plan_id), planName: s(r.plan_name), code: s(r.code), status: s(r.status), startedAt: s(r.started_at), dueDay: n(r.due_day), priceCents: n(r.price_cents) });
export const mapInvoice = (r: Row) => ({ id: n(r.id), providerId: n(r.provider_id), subscriberId: n(r.subscriber_id), contractId: n(r.contract_id), code: s(r.code), reference: s(r.reference), amountCents: n(r.amount_cents), paidCents: n(r.paid_cents), dueDate: s(r.due_date), status: s(r.status), barcode: s(r.barcode) });
export const mapPayment = (r: Row) => ({
  id: n(r.id), invoiceId: n(r.invoice_id),
  invoiceCode: r.invoice_code ? s(r.invoice_code) : undefined,
  subscriberName: r.subscriber_name ? s(r.subscriber_name) : undefined,
  amountCents: n(r.amount_cents), installments: n(r.installments), method: s(r.method),
  provider: s(r.provider), status: s(r.status), externalId: sn(r.external_id),
  checkoutUrl: sn(r.checkout_url), createdAt: s(r.created_at),
});
export const mapTicket = (r: Row) => ({ id: n(r.id), providerId: n(r.provider_id), subscriberId: n(r.subscriber_id), subject: s(r.subject), category: s(r.category), description: s(r.description), reply: s(r.reply), photo: sn(r.photo), status: s(r.status), createdAt: s(r.created_at) });
export const mapVisit = (r: Row) => ({ id: n(r.id), providerId: n(r.provider_id), subscriberId: r.subscriber_id == null ? null : n(r.subscriber_id), leadId: r.lead_id == null ? null : n(r.lead_id), kind: s(r.kind), date: s(r.date), window: s(r.window), status: s(r.status), notes: s(r.notes) });
export const mapSpeed = (r: Row) => ({
  id: n(r.id), subscriberId: n(r.subscriber_id),
  subscriberName: r.subscriber_name ? s(r.subscriber_name) : undefined,
  downMbps: n(r.down_mbps), upMbps: n(r.up_mbps), pingMs: n(r.ping_ms), createdAt: s(r.created_at),
});
export const mapPlanChange = (r: Row) => ({ id: n(r.id), subscriberId: n(r.subscriber_id), subscriberName: s(r.subscriber_name), contractId: n(r.contract_id), contractCode: s(r.contract_code), planId: n(r.plan_id), planName: s(r.plan_name), status: s(r.status), createdAt: s(r.created_at) });
export type { Row };
