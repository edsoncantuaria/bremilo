import { describe, expect, it, beforeEach } from 'vitest';
import { createHmac } from 'node:crypto';
import { openDb, type Db } from '../server/db.js';
import { createApp } from '../server/app.js';
import { seedDemo } from '../server/seed.js';
import { validImage } from '../server/auth.js';
import { verifyWebhook } from '../server/payments.js';

const future = (days: number): string => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
let db: Db;
let app: ReturnType<typeof createApp>;
const json = (res: Response) => res.json() as Promise<Record<string, unknown>>;
async function login(email: string, password: string): Promise<string> {
  const res = await app.request('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
  expect(res.status).toBe(200);
  return (res.headers.get('set-cookie') || '').split(';')[0];
}
beforeEach(() => {
  db = openDb(':memory:');
  seedDemo(db);
  app = createApp(db);
});

describe('cobertura e leads', () => {
  it('consulta CEP contra a base cadastrada, sem inventar', async () => {
    const inside = await json(await app.request('/api/coverage/check', { method: 'POST', body: JSON.stringify({ cep: '24230-010' }), headers: { 'Content-Type': 'application/json' } }));
    expect(inside['covered']).toBe(true);
    const outside = await json(await app.request('/api/coverage/check', { method: 'POST', body: JSON.stringify({ cep: '20040-020' }), headers: { 'Content-Type': 'application/json' } }));
    expect(outside['covered']).toBe(false);
  });
  it('lead coberto agenda instalação; sem cobertura fica registrado', async () => {
    const before = (db.prepare("SELECT COUNT(*) c FROM visits WHERE kind='instalação'").get() as { c: number }).c;
    const covered = await json(await app.request('/api/leads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Teste Um', email: 't1@exemplo.com', phone: '21999990000', cep: '24230010', address: 'Rua A, 10', installDate: future(3) }) }));
    expect(covered['covered']).toBe(true);
    const visits = db.prepare("SELECT COUNT(*) c FROM visits WHERE kind='instalação'").get() as { c: number };
    expect(visits.c).toBe(before + 1);
    const outside = await json(await app.request('/api/leads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Teste Dois', email: 't2@exemplo.com', phone: '21999990000', cep: '20040020', address: 'Rua B, 20' }) }));
    expect(outside['covered']).toBe(false);
  });
});

describe('auth e autorização', () => {
  it('login com cookie HttpOnly e papel correto', async () => {
    const res = await app.request('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'admin@bremilo.example', password: 'bremilo-admin-2026' }) });
    expect(res.headers.get('set-cookie')).toContain('HttpOnly');
    const me = await json(await app.request('/api/me', { headers: { cookie: (res.headers.get('set-cookie') || '').split(';')[0] } }));
    expect((me['user'] as Record<string, unknown>)['role']).toBe('admin');
  });
  it('assinante não acessa admin e admin não acessa área do assinante', async () => {
    const subCookie = await login('carlos@exemplo.com', 'bremilo-assinante-2026');
    expect((await app.request('/api/admin/overview', { headers: { cookie: subCookie } })).status).toBe(403);
    const adminCookie = await login('admin@bremilo.example', 'bremilo-admin-2026');
    expect((await app.request('/api/subscriber/overview', { headers: { cookie: adminCookie } })).status).toBe(403);
    expect((await app.request('/api/admin/overview')).status).toBe(403);
  });
  it('senha errada não entra e recuperação sem SMTP falha visível', async () => {
    const bad = await app.request('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'admin@bremilo.example', password: 'errada-errada' }) });
    expect(bad.status).toBe(401);
    delete process.env.SMTP_HOST;
    const forgot = await app.request('/api/auth/forgot', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'admin@bremilo.example' }) });
    expect(forgot.status).toBe(503);
  });
  it('registro cria provedor e conta admin', async () => {
    const res = await app.request('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Novo Dono', providerName: 'Fibra Nova', email: 'dono@fibranona.example', password: 'senha-bem-longa' }) });
    expect(res.status).toBe(201);
    const pub = await json(await app.request('/api/public?p=fibra-nova'));
    expect((pub['provider'] as Record<string, unknown>)['name']).toBe('Fibra Nova');
  });
});

describe('planos, assinantes e faturas', () => {
  it('admin cadastra plano com foto validada por magic bytes', async () => {
    const cookie = await login('admin@bremilo.example', 'bremilo-admin-2026');
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=';
    expect(validImage(png)).toBe(true);
    expect(validImage('data:image/png;base64,aGVsbG8=')).toBe(false);
    const ok = await app.request('/api/admin/plans', { method: 'POST', headers: { 'Content-Type': 'application/json', cookie }, body: JSON.stringify({ name: 'Teste 500', downMbps: 500, upMbps: 250, priceCents: 9990, photo: png }) });
    expect(ok.status).toBe(200);
    const bad = await app.request('/api/admin/plans', { method: 'POST', headers: { 'Content-Type': 'application/json', cookie }, body: JSON.stringify({ name: 'Teste X', downMbps: 500, priceCents: 9990, photo: 'data:image/png;base64,aGVsbG8=' }) });
    expect(bad.status).toBe(400);
  });
  it('gera faturas do mês sem duplicar e exporta CSV', async () => {
    const cookie = await login('admin@bremilo.example', 'bremilo-admin-2026');
    const first = await json(await app.request('/api/admin/invoices/generate', { method: 'POST', headers: { 'Content-Type': 'application/json', cookie }, body: '{}' }));
    const second = await json(await app.request('/api/admin/invoices/generate', { method: 'POST', headers: { 'Content-Type': 'application/json', cookie }, body: '{}' }));
    expect(Number(first['created'])).toBeGreaterThanOrEqual(0);
    expect(second['created']).toBe(0);
    const csv = await app.request('/api/admin/export.csv?kind=assinantes', { headers: { cookie } });
    expect(csv.status).toBe(200);
    expect(await csv.text()).toContain('Carlos Mendes');
  });
});

describe('pagamento parcial, parcelado e webhook', () => {
  it('sem provedor configurado, pagamento falha visível', async () => {
    delete process.env.PAYMENT_PROVIDER;
    const cookie = await login('carlos@exemplo.com', 'bremilo-assinante-2026');
    const overview = await json(await app.request('/api/subscriber/overview', { headers: { cookie } }));
    const invoice = (overview['invoices'] as Record<string, unknown>[]).find((i) => Number(i['amountCents']) > Number(i['paidCents']));
    const res = await app.request('/api/subscriber/pay', { method: 'POST', headers: { 'Content-Type': 'application/json', cookie }, body: JSON.stringify({ invoiceId: invoice?.['id'], amountCents: 1000, installments: 3, method: 'cartao' }) });
    expect(res.status).toBe(503);
  });
  it('valida valor parcial e parcelas 1-12', async () => {
    const cookie = await login('carlos@exemplo.com', 'bremilo-assinante-2026');
    const overview = await json(await app.request('/api/subscriber/overview', { headers: { cookie } }));
    const invoice = (overview['invoices'] as Record<string, unknown>[])[0];
    const tooMuch = await app.request('/api/subscriber/pay', { method: 'POST', headers: { 'Content-Type': 'application/json', cookie }, body: JSON.stringify({ invoiceId: invoice['id'], amountCents: 99999999, installments: 1, method: 'pix' }) });
    expect(tooMuch.status).toBe(400);
    const badInstallments = await app.request('/api/subscriber/pay', { method: 'POST', headers: { 'Content-Type': 'application/json', cookie }, body: JSON.stringify({ invoiceId: invoice['id'], amountCents: 1000, installments: 13, method: 'pix' }) });
    expect(badInstallments.status).toBe(400);
  });
  it('webhook Pix assinado confirma e baixa parcial da fatura', async () => {
    process.env.PIX_WEBHOOK_SECRET = 'segredo-teste';
    const invoice = db.prepare('SELECT * FROM invoices WHERE paid_cents<amount_cents LIMIT 1').get() as Record<string, unknown>;
    db.prepare('INSERT INTO payments(invoice_id,amount_cents,installments,method,provider,status,external_id) VALUES(?,?,?,?,?,?,?)')
      .run(Number(invoice['id']), 5000, 2, 'pix', 'pix', 'pendente', 'pix-123');
    const raw = JSON.stringify({ id: 'pix-123', status: 'paid', reference: invoice['code'] });
    const signature = createHmac('sha256', 'segredo-teste').update(raw).digest('hex');
    expect(verifyWebhook('pix', raw, { 'x-webhook-signature': signature })).toBe(true);
    expect(verifyWebhook('pix', raw, { 'x-webhook-signature': 'errada' })).toBe(false);
    const res = await app.request('/api/webhooks/pix', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-webhook-signature': signature }, body: raw });
    expect(res.status).toBe(200);
    const after = db.prepare('SELECT paid_cents,status FROM invoices WHERE id=?').get(Number(invoice['id'])) as { paid_cents: number; status: string };
    expect(after.paid_cents).toBe(Number(invoice['paid_cents']) + 5000);
    delete process.env.PIX_WEBHOOK_SECRET;
  });
});

describe('assinante: chamado, visita, velocidade e troca de plano', () => {
  it('fluxos completos gravam no banco', async () => {
    const cookie = await login('carlos@exemplo.com', 'bremilo-assinante-2026');
    const ticket = await app.request('/api/subscriber/tickets', { method: 'POST', headers: { 'Content-Type': 'application/json', cookie }, body: JSON.stringify({ subject: 'Sem sinal', category: 'sinal', description: 'A luz do roteador ficou vermelha.' }) });
    expect(ticket.status).toBe(201);
    const visit = await app.request('/api/subscriber/visits', { method: 'POST', headers: { 'Content-Type': 'application/json', cookie }, body: JSON.stringify({ date: future(4), window: 'tarde' }) });
    expect(visit.status).toBe(201);
    const speed = await app.request('/api/subscriber/speedtests', { method: 'POST', headers: { 'Content-Type': 'application/json', cookie }, body: JSON.stringify({ downMbps: 601.2, upMbps: 299.8, pingMs: 8 }) });
    expect(speed.status).toBe(201);
    const plans = db.prepare('SELECT id FROM plans ORDER BY down_mbps DESC LIMIT 1').get() as { id: number };
    const change = await app.request('/api/subscriber/plan-change', { method: 'POST', headers: { 'Content-Type': 'application/json', cookie }, body: JSON.stringify({ planId: plans.id }) });
    expect(change.status).toBe(200);
  });
  it('endpoints de medição respondem bytes reais', async () => {
    const down = await app.request('/api/speedtest/download?bytes=100000');
    expect((await down.arrayBuffer()).byteLength).toBe(100000);
    const up = await json(await app.request('/api/speedtest/upload', { method: 'POST', body: new Uint8Array(50000) }));
    expect(up['bytes']).toBe(50000);
  });
});
