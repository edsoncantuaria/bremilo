import { createHmac, timingSafeEqual } from 'node:crypto';

export interface Checkout { provider: string; externalId: string; checkoutUrl: string | null; status: string; }
interface FetchLike { (url: string, init: { method: string; headers: Record<string, string>; body: string }): Promise<{ ok: boolean; json(): Promise<unknown> }>; }
const asRecord = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null ? v as Record<string, unknown> : {});

/** Cria cobrança no provedor configurado por ambiente. Sem credencial, falha visível. */
export async function createCheckout(input: { invoiceCode: string; amountCents: number; installments: number; method: string; email: string }, fetchFn: FetchLike = fetch as FetchLike): Promise<Checkout> {
  const provider = (process.env.PAYMENT_PROVIDER || '').toLowerCase();
  const appUrl = process.env.APP_URL || 'http://localhost:8787';
  if (provider === 'stripe') {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) throw new Error('STRIPE_SECRET_KEY não configurada');
    const body = new URLSearchParams({ mode: 'payment', success_url: `${appUrl}/?pagamento=ok`, cancel_url: `${appUrl}/?pagamento=cancelado`, 'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': 'brl', 'line_items[0][price_data][unit_amount]': String(input.amountCents), 'line_items[0][price_data][product_data][name]': `Fatura ${input.invoiceCode}`, client_reference_id: input.invoiceCode, customer_email: input.email });
    const res = await fetchFn('https://api.stripe.com/v1/checkout/sessions', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString() });
    const data = asRecord(await res.json());
    if (!res.ok || typeof data.id !== 'string') throw new Error('Stripe recusou a cobrança');
    return { provider, externalId: data.id, checkoutUrl: typeof data.url === 'string' ? data.url : null, status: 'pendente' };
  }
  if (provider === 'mercadopago') {
    const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
    if (!token) throw new Error('MERCADOPAGO_ACCESS_TOKEN não configurado');
    const res = await fetchFn('https://api.mercadopago.com/checkout/preferences', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ items: [{ title: `Fatura ${input.invoiceCode}`, quantity: 1, currency_id: 'BRL', unit_price: input.amountCents / 100 }], external_reference: input.invoiceCode, payer: { email: input.email }, payment_methods: { installments: input.installments }, back_urls: { success: `${appUrl}/?pagamento=ok`, failure: `${appUrl}/?pagamento=falha` }, notification_url: `${appUrl}/api/webhooks/mercadopago` }) });
    const data = asRecord(await res.json());
    if (!res.ok || typeof data.id !== 'string') throw new Error('Mercado Pago recusou a cobrança');
    return { provider, externalId: data.id, checkoutUrl: typeof data.init_point === 'string' ? data.init_point : null, status: 'pendente' };
  }
  if (provider === 'pix') {
    const endpoint = process.env.PIX_PROVIDER_URL; const key = process.env.PIX_PROVIDER_KEY;
    if (!endpoint || !key) throw new Error('PIX_PROVIDER_URL/PIX_PROVIDER_KEY não configurados');
    const res = await fetchFn(endpoint, { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ reference: input.invoiceCode, amountCents: input.amountCents, installments: input.installments, method: input.method, email: input.email }) });
    const data = asRecord(await res.json());
    if (!res.ok || typeof data.id !== 'string') throw new Error('Provedor Pix recusou a cobrança');
    return { provider, externalId: data.id, checkoutUrl: typeof data.checkoutUrl === 'string' ? data.checkoutUrl : null, status: 'pendente' };
  }
  throw new Error('Pagamento não configurado: defina PAYMENT_PROVIDER (mercadopago, stripe ou pix) e as credenciais no ambiente.');
}
export function verifyWebhook(provider: string, rawBody: string, headers: Record<string, string | undefined>): boolean {
  if (provider === 'stripe') {
    const secret = process.env.STRIPE_WEBHOOK_SECRET; const sig = headers['stripe-signature'];
    if (!secret || !sig) return false;
    const parts = Object.fromEntries(sig.split(',').map((p) => p.split('=') as [string, string]));
    if (!parts.t || !parts.v1) return false;
    const expected = createHmac('sha256', secret).update(`${parts.t}.${rawBody}`).digest('hex');
    return safeEqual(expected, parts.v1);
  }
  if (provider === 'mercadopago') {
    const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET; const sig = headers['x-signature']; const requestId = headers['x-request-id'];
    if (!secret || !sig) return false;
    const parts = Object.fromEntries(sig.split(',').map((p) => p.trim().split('=') as [string, string]));
    const data = asRecord(safeJson(rawBody)); const nested = asRecord(data.data);
    const id = String(nested.id ?? data.id ?? '');
    const manifest = `id:${id};request-id:${requestId ?? ''};ts:${parts.ts ?? ''};`;
    const expected = createHmac('sha256', secret).update(manifest).digest('hex');
    return !!parts.v1 && safeEqual(expected, parts.v1);
  }
  const secret = process.env.PIX_WEBHOOK_SECRET; const sig = headers['x-webhook-signature'];
  if (!secret || !sig) return false;
  return safeEqual(createHmac('sha256', secret).update(rawBody).digest('hex'), sig);
}
function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a); const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
export function safeJson(raw: string): unknown { try { return JSON.parse(raw) as unknown; } catch { return {}; } }
