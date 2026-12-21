import { Hono } from 'hono';
import { randomBytes } from 'node:crypto';
import type { Db } from './db.js';
import { audit } from './db.js';
import {
  clearSessionCookie, createSession, destroySession, hashPassword, hashToken,
  rateLimited, SESSION_COOKIE_NAME, sessionCookie, sessionUser, slugify, userByEmail,
  validImage, verifyPassword,
} from './auth.js';
import { mapCoverage, mapPlan, mapProvider, type Row } from './mappers.js';
import { sendResetEmail } from './mail.js';
import { registerAdmin } from './admin.js';
import { registerSubscriber } from './subscriber.js';
import { safeJson, verifyWebhook } from './payments.js';
import { body, cepDigits, num, str } from './http.js';

export type App = Hono;
export function currentProvider(db: Db, slug?: string): Row | undefined {
  return (slug
    ? db.prepare('SELECT * FROM providers WHERE slug=?').get(slug)
    : db.prepare('SELECT * FROM providers ORDER BY id LIMIT 1').get()) as Row | undefined;
}
export function coverageFor(db: Db, providerId: number, cep: string): Row | undefined {
  const digits = cepDigits(cep);
  return db.prepare('SELECT * FROM coverage_areas WHERE provider_id=? AND active=1 AND cep_start<=? AND cep_end>=? ORDER BY id LIMIT 1').get(providerId, digits, digits) as Row | undefined;
}
const todayIso = (): string => new Date().toISOString().slice(0, 10);

export function createApp(db: Db): Hono {
  const app = new Hono();
  app.get('/health', (c) => c.json({ ok: true, service: 'bremilo' }));
  app.get('/api/public', (c) => {
    const provider = currentProvider(db, c.req.query('p') || undefined);
    if (!provider) return c.json({ provider: null, plans: [], coverage: [] });
    const pid = Number(provider.id);
    const plans = (db.prepare('SELECT * FROM plans WHERE provider_id=? AND active=1 ORDER BY down_mbps').all(pid) as Row[]).map(mapPlan);
    const coverage = (db.prepare('SELECT * FROM coverage_areas WHERE provider_id=? AND active=1 ORDER BY city,district').all(pid) as Row[]).map(mapCoverage);
    return c.json({ provider: mapProvider(provider), plans, coverage });
  });
  app.post('/api/coverage/check', async (c) => {
    const b = await body(c);
    const provider = currentProvider(db, str(b.slug) || undefined);
    if (!provider) return c.json({ error: 'Nenhum provedor cadastrado ainda.' }, 404);
    const rawDigits = str(b.cep).replace(/\D/g, '');
    if (rawDigits.length !== 8 || rawDigits === '00000000') return c.json({ error: 'Informe um CEP válido com 8 dígitos.' }, 400);
    const area = coverageFor(db, Number(provider.id), rawDigits);
    return c.json({ covered: !!area, cep: rawDigits, area: area ? mapCoverage(area) : null });
  });
  app.post('/api/leads', async (c) => {
    if (rateLimited(`lead:${c.req.header('x-forwarded-for') || 'local'}`, 20)) return c.json({ error: 'Muitas tentativas. Aguarde um minuto.' }, 429);
    const b = await body(c);
    const provider = currentProvider(db, str(b.slug) || undefined);
    if (!provider) return c.json({ error: 'Nenhum provedor cadastrado ainda.' }, 404);
    const name = str(b.name); const email = str(b.email).toLowerCase(); const phone = str(b.phone);
    const rawCep = str(b.cep).replace(/\D/g, '');
    const address = str(b.address);
    const installDate = str(b.installDate);
    if (name.length < 2 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || phone.length < 8 || address.length < 5) {
      return c.json({ error: 'Confira nome, e-mail, telefone e endereço.' }, 400);
    }
    if (rawCep.length !== 8 || rawCep === '00000000') {
      return c.json({ error: 'Informe um CEP válido com 8 dígitos.' }, 400);
    }
    if (installDate && (!/^\d{4}-\d{2}-\d{2}$/.test(installDate) || installDate < todayIso())) {
      return c.json({ error: 'A data de instalação precisa ser hoje ou futura.' }, 400);
    }
    const area = coverageFor(db, Number(provider.id), rawCep);
    const planId = num(b.planId) || null;
    const plan = planId ? db.prepare('SELECT id FROM plans WHERE id=? AND provider_id=? AND active=1').get(planId, Number(provider.id)) : undefined;
    const result = db.prepare('INSERT INTO leads(provider_id,name,email,phone,cep,address,district,city,plan_id,install_date,status,covered) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(Number(provider.id), name, email, phone, rawCep, address, str(b.district) || (area ? String(area.district) : ''), str(b.city) || (area ? String(area.city) : ''), plan ? planId : null, installDate, area ? 'novo' : 'sem cobertura', area ? 1 : 0);
    const leadId = Number(result.lastInsertRowid);
    if (area && installDate) {
      db.prepare('INSERT INTO visits(provider_id,lead_id,kind,date,window,status) VALUES(?,?,?,?,?,?)').run(Number(provider.id), leadId, 'instalação', installDate, str(b.window) || 'manhã', 'agendada');
    }
    audit(db, null, 'lead.criado', String(leadId));
    return c.json({ id: leadId, covered: !!area, message: area ? 'Pedido registrado e data de instalação reservada.' : 'Interesse registrado. Este CEP ainda não tem cobertura; aviso enviado quando a fibra chegar.' }, 201);
  });
  app.post('/api/conversions', async (c) => {
    const b = await body(c);
    const provider = currentProvider(db, str(b.slug) || undefined);
    db.prepare('INSERT INTO conversions(provider_id,kind) VALUES(?,?)').run(provider ? Number(provider.id) : null, str(b.kind) || 'cta');
    return c.json({ ok: true });
  });
  app.get('/api/me', (c) => c.json({ user: sessionUser(db, c.req.header('cookie')) }));
  app.post('/api/auth/register', async (c) => {
    if (rateLimited(`register:${c.req.header('x-forwarded-for') || 'local'}`, 8)) return c.json({ error: 'Muitas tentativas. Aguarde um minuto.' }, 429);
    const b = await body(c);
    const name = str(b.name); const email = str(b.email).toLowerCase(); const password = str(b.password); const providerName = str(b.providerName);
    if (name.length < 2 || providerName.length < 2 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || password.length < 10) {
      return c.json({ error: 'Informe o nome, o nome do provedor, um e-mail válido e senha com 10+ caracteres.' }, 400);
    }
    if (userByEmail(db, email)) return c.json({ error: 'Este e-mail já tem conta. Entrar com ele.' }, 409);
    let slug = slugify(providerName); let suffix = 2;
    while (db.prepare('SELECT id FROM providers WHERE slug=?').get(slug)) slug = `${slugify(providerName)}-${suffix++}`;
    const p = db.prepare('INSERT INTO providers(name,slug,email,whatsapp) VALUES(?,?,?,?)').run(providerName, slug, email, str(b.whatsapp).replace(/\D/g, ''));
    const u = db.prepare('INSERT INTO users(name,email,pass_hash,role,provider_id) VALUES(?,?,?,?,?)').run(name, email, hashPassword(password), 'admin', Number(p.lastInsertRowid));
    const token = createSession(db, Number(u.lastInsertRowid));
    c.header('Set-Cookie', sessionCookie(token));
    audit(db, Number(u.lastInsertRowid), 'admin.registrado', slug);
    return c.json({ user: sessionUser(db, `${SESSION_COOKIE_NAME}=${token}`) }, 201);
  });
  app.post('/api/auth/login', async (c) => {
    const b = await body(c);
    const email = str(b.email).toLowerCase();
    if (rateLimited(`login:${email}`, 10)) return c.json({ error: 'Muitas tentativas. Aguarde um minuto e tente novamente.' }, 429);
    const user = userByEmail(db, email);
    if (!user || !verifyPassword(str(b.password), user.pass_hash)) return c.json({ error: 'E-mail ou senha não conferem.' }, 401);
    const token = createSession(db, user.id);
    c.header('Set-Cookie', sessionCookie(token));
    return c.json({ user: sessionUser(db, `${SESSION_COOKIE_NAME}=${token}`) });
  });
  app.post('/api/auth/logout', (c) => {
    destroySession(db, c.req.header('cookie'));
    c.header('Set-Cookie', clearSessionCookie());
    return c.json({ ok: true });
  });
  app.post('/api/auth/forgot', async (c) => {
    const b = await body(c); const email = str(b.email).toLowerCase();
    if (rateLimited(`forgot:${email}`, 5)) return c.json({ error: 'Muitas tentativas. Aguarde um minuto.' }, 429);
    const user = userByEmail(db, email);
    if (!user) return c.json({ ok: true, message: 'Se este e-mail tiver conta, o link de recuperação será enviado.' });
    const token = randomBytes(32).toString('hex');
    db.prepare('INSERT INTO reset_tokens(token_hash,user_id,expires_at) VALUES(?,?,?)').run(hashToken(token), user.id, Date.now() + 3600_000);
    try { await sendResetEmail(email, token); } catch (error) {
      db.prepare('DELETE FROM reset_tokens WHERE token_hash=?').run(hashToken(token));
      return c.json({ error: error instanceof Error ? error.message : 'Falha ao enviar e-mail.' }, 503);
    }
    return c.json({ ok: true, message: 'Link de recuperação enviado para o e-mail informado.' });
  });
  app.post('/api/auth/reset', async (c) => {
    const b = await body(c); const password = str(b.password);
    if (password.length < 10) return c.json({ error: 'A nova senha precisa de 10+ caracteres.' }, 400);
    const row = db.prepare('SELECT user_id FROM reset_tokens WHERE token_hash=? AND expires_at>?').get(hashToken(str(b.token)), Date.now()) as { user_id: number } | undefined;
    if (!row) return c.json({ error: 'Link inválido ou vencido. Solicitar um novo.' }, 400);
    db.prepare('UPDATE users SET pass_hash=? WHERE id=?').run(hashPassword(password), row.user_id);
    db.prepare('DELETE FROM reset_tokens WHERE user_id=?').run(row.user_id);
    db.prepare('DELETE FROM sessions WHERE user_id=?').run(row.user_id);
    return c.json({ ok: true });
  });
  app.post('/api/webhooks/:provider', async (c) => {
    const provider = c.req.param('provider');
    const raw = await c.req.text();
    const headers: Record<string, string | undefined> = {
      'stripe-signature': c.req.header('stripe-signature'), 'x-signature': c.req.header('x-signature'),
      'x-request-id': c.req.header('x-request-id'), 'x-webhook-signature': c.req.header('x-webhook-signature'),
    };
    if (!verifyWebhook(provider, raw, headers)) return c.json({ error: 'Assinatura inválida.' }, 401);
    const data = safeJson(raw) as Record<string, unknown>;
    const nested = (typeof data.data === 'object' && data.data !== null ? data.data : {}) as Record<string, unknown>;
    const object = (typeof nested.object === 'object' && nested.object !== null ? nested.object : {}) as Record<string, unknown>;
    const externalId = String(object.id ?? nested.id ?? data.id ?? '');
    const reference = String(object.client_reference_id ?? data.external_reference ?? data.reference ?? '');
    const paid = ['checkout.session.completed', 'payment_intent.succeeded', 'payment.updated', 'payment'].includes(String(data.type ?? data.action ?? '')) || data.status === 'approved' || data.status === 'paid';
    const payment = (externalId ? db.prepare('SELECT p.*, i.id invoice_id FROM payments p JOIN invoices i ON i.id=p.invoice_id WHERE p.external_id=?').get(externalId) : undefined)
      || (reference ? db.prepare('SELECT p.*, i.id invoice_id FROM payments p JOIN invoices i ON i.id=p.invoice_id WHERE i.code=? AND p.status=? ORDER BY p.id DESC').get(reference, 'pendente') : undefined) as Row | undefined;
    if (payment && paid) {
      if (payment.status === 'confirmado') return c.json({ ok: true, idempotent: true });
      db.prepare('UPDATE payments SET status=? WHERE id=?').run('confirmado', Number(payment.id));
      const invoice = db.prepare('SELECT * FROM invoices WHERE id=?').get(Number(payment.invoice_id)) as Row;
      const paidCents = Math.min(Number(invoice.amount_cents), Number(invoice.paid_cents) + Number(payment.amount_cents));
      const nextStatus = invoice.status === 'cancelada' ? 'cancelada' : (paidCents >= Number(invoice.amount_cents) ? 'paga' : 'parcial');
      db.prepare('UPDATE invoices SET paid_cents=?, status=? WHERE id=?').run(paidCents, nextStatus, Number(invoice.id));
      audit(db, null, 'pagamento.confirmado', String(payment.id));
    }
    return c.json({ ok: true });
  });
  app.get('/api/speedtest/ping', (c) => c.json({ ok: true, at: Date.now() }));
  app.get('/api/speedtest/download', (c) => {
    const bytes = Math.min(8_000_000, Math.max(100_000, Number(c.req.query('bytes') || 2_000_000)));
    return new Response(new Uint8Array(bytes), { headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store' } });
  });
  app.post('/api/speedtest/upload', async (c) => {
    const buffer = await c.req.arrayBuffer();
    return c.json({ bytes: buffer.byteLength });
  });
  if (process.env.SEED_DEMO === '1') {
    // Dublê de provedor Pix, apenas em testes/capturas opt-in com SEED_DEMO=1.
    app.post('/api/test-double/pix', async (c) => c.json({ id: `pix-double-${Date.now()}`, checkoutUrl: null }));
  }
  registerAdmin(app, db);
  registerSubscriber(app, db);
  app.notFound((c) => c.json({ error: 'Rota não encontrada.' }, 404));
  return app;
}
export { validImage };
