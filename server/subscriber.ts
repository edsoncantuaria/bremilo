import type { Context, Hono } from 'hono';
import type { Db } from './db.js';
import { audit } from './db.js';
import { rateLimited, sessionUser, validImage } from './auth.js';
import { body, num, str } from './http.js';
import { mapContract, mapInvoice, mapPayment, mapPlan, mapPlanChange, mapProvider, mapSpeed, mapSubscriber, mapTicket, mapVisit, type Row } from './mappers.js';
import { createCheckout } from './payments.js';
import type { User } from '../shared/types.js';

function subscriber(c: Context, db: Db): User | null {
  const user = sessionUser(db, c.req.header('cookie'));
  return user && user.role === 'subscriber' && user.subscriberId ? user : null;
}
const todayIso = (): string => new Date().toISOString().slice(0, 10);

export function registerSubscriber(app: Hono, db: Db): void {
  app.get('/api/subscriber/overview', (c) => {
    const user = subscriber(c, db); if (!user) return c.json({ error: 'Acesso restrito ao assinante.' }, 403);
    const sid = user.subscriberId as number;
    return c.json({
      provider: mapProvider(db.prepare('SELECT * FROM providers WHERE id=?').get(user.providerId) as Row),
      subscriber: mapSubscriber(db.prepare('SELECT * FROM subscribers WHERE id=?').get(sid) as Row),
      contracts: (db.prepare('SELECT ct.*, p.name plan_name FROM contracts ct JOIN plans p ON p.id=ct.plan_id WHERE ct.subscriber_id=? ORDER BY ct.id DESC').all(sid) as Row[]).map(mapContract),
      invoices: (db.prepare('SELECT * FROM invoices WHERE subscriber_id=? ORDER BY due_date DESC, id DESC').all(sid) as Row[]).map(mapInvoice),
      payments: (db.prepare('SELECT p.*, i.code invoice_code FROM payments p JOIN invoices i ON i.id=p.invoice_id WHERE i.subscriber_id=? ORDER BY p.id DESC').all(sid) as Row[]).map(mapPayment),
      tickets: (db.prepare('SELECT * FROM tickets WHERE subscriber_id=? ORDER BY id DESC').all(sid) as Row[]).map(mapTicket),
      visits: (db.prepare('SELECT * FROM visits WHERE subscriber_id=? ORDER BY date').all(sid) as Row[]).map(mapVisit),
      speedtests: (db.prepare('SELECT * FROM speedtests WHERE subscriber_id=? ORDER BY id DESC LIMIT 12').all(sid) as Row[]).map(mapSpeed),
      planChanges: (db.prepare('SELECT pc.*, s.name subscriber_name, ct.code contract_code, p.name plan_name FROM plan_changes pc JOIN subscribers s ON s.id=pc.subscriber_id JOIN contracts ct ON ct.id=pc.contract_id JOIN plans p ON p.id=pc.plan_id WHERE pc.subscriber_id=? ORDER BY pc.id DESC').all(sid) as Row[]).map(mapPlanChange),
      plans: (db.prepare('SELECT * FROM plans WHERE provider_id=? AND active=1 ORDER BY down_mbps').all(user.providerId) as Row[]).map(mapPlan),
    });
  });

  app.post('/api/subscriber/pay', async (c) => {
    const user = subscriber(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    if (rateLimited(`pay:${user.id}`, 20)) return c.json({ error: 'Muitas tentativas. Aguarde um minuto.' }, 429);
    const b = await body(c);
    const invoice = db.prepare('SELECT * FROM invoices WHERE id=? AND subscriber_id=?').get(num(b.invoiceId), user.subscriberId) as Row | undefined;
    if (!invoice) return c.json({ error: 'Fatura não encontrada.' }, 404);
    if (invoice.status === 'cancelada') return c.json({ error: 'Fatura cancelada não pode ser paga.' }, 400);
    const remaining = Number(invoice.amount_cents) - Number(invoice.paid_cents);
    const amount = Math.round(num(b.amountCents));
    const installments = Math.round(num(b.installments) || 1);
    if (amount <= 0 || amount > remaining) return c.json({ error: 'O valor precisa ser maior que zero e no máximo o saldo da fatura. É possível pagar uma parte agora e o resto depois.' }, 400);
    if (installments < 1 || installments > 12) return c.json({ error: 'Parcelamento de 1 a 12 vezes.' }, 400);
    const method = ['pix', 'cartao', 'boleto'].includes(str(b.method)) ? str(b.method) : 'pix';
    try {
      const checkout = await createCheckout({ invoiceCode: String(invoice.code), amountCents: amount, installments, method, email: user.email });
      const r = db.prepare('INSERT INTO payments(invoice_id,amount_cents,installments,method,provider,status,external_id,checkout_url) VALUES(?,?,?,?,?,?,?,?)')
        .run(Number(invoice.id), amount, installments, method, checkout.provider, checkout.status, checkout.externalId, checkout.checkoutUrl);
      audit(db, user.id, 'pagamento.criado', String(r.lastInsertRowid));
      return c.json({ ok: true, paymentId: Number(r.lastInsertRowid), checkoutUrl: checkout.checkoutUrl, provider: checkout.provider });
    } catch (error) {
      return c.json({ error: error instanceof Error ? error.message : 'Falha no pagamento.' }, 503);
    }
  });

  app.post('/api/subscriber/tickets', async (c) => {
    const user = subscriber(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const b = await body(c); const photo = str(b.photo);
    if (str(b.subject).length < 3 || str(b.description).length < 5) return c.json({ error: 'Descreva o problema para abrir o chamado.' }, 400);
    if (photo && !validImage(photo)) return c.json({ error: 'A foto precisa ser PNG, JPG ou WebP válido.' }, 400);
    const r = db.prepare('INSERT INTO tickets(provider_id,subscriber_id,subject,category,description,photo) VALUES(?,?,?,?,?,?)')
      .run(user.providerId, user.subscriberId, str(b.subject), str(b.category) || 'suporte', str(b.description), photo || null);
    return c.json({ ok: true, id: Number(r.lastInsertRowid) }, 201);
  });

  app.post('/api/subscriber/visits', async (c) => {
    const user = subscriber(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const b = await body(c);
    const date = str(b.date);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < todayIso()) return c.json({ error: 'Escolha uma data de hoje em diante no calendário.' }, 400);
    const r = db.prepare('INSERT INTO visits(provider_id,subscriber_id,kind,date,window,status,notes) VALUES(?,?,?,?,?,?,?)')
      .run(user.providerId, user.subscriberId, 'visita técnica', date, str(b.window) || 'manhã', 'agendada', str(b.notes));
    return c.json({ ok: true, id: Number(r.lastInsertRowid) }, 201);
  });

  app.patch('/api/subscriber/visits/:id', async (c) => {
    const user = subscriber(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const id = Number(c.req.param('id'));
    const visit = db.prepare('SELECT * FROM visits WHERE id=? AND subscriber_id=?').get(id, user.subscriberId) as Row | undefined;
    if (!visit) return c.json({ error: 'Visita não encontrada.' }, 404);
    const b = await body(c);
    const status = str(b.status) === 'cancelada' ? 'cancelada' : String(visit.status);
    const date = str(b.date) || String(visit.date);
    if (status !== 'cancelada' && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < todayIso())) {
      return c.json({ error: 'Escolha uma data válida para remarcar.' }, 400);
    }
    db.prepare('UPDATE visits SET date=?, window=?, status=? WHERE id=? AND subscriber_id=?')
      .run(date, str(b.window) || String(visit.window), status, id, user.subscriberId);
    return c.json({ ok: true });
  });

  app.post('/api/subscriber/speedtests', async (c) => {
    const user = subscriber(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const b = await body(c);
    const down = num(b.downMbps); const up = num(b.upMbps); const ping = num(b.pingMs);
    if (down < 0 || up < 0 || ping < 0 || down > 100000) return c.json({ error: 'Medição inválida.' }, 400);
    const r = db.prepare('INSERT INTO speedtests(subscriber_id,down_mbps,up_mbps,ping_ms) VALUES(?,?,?,?)').run(user.subscriberId, down, up, ping);
    return c.json({ ok: true, id: Number(r.lastInsertRowid) }, 201);
  });

  app.post('/api/subscriber/plan-change', async (c) => {
    const user = subscriber(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const b = await body(c);
    const contract = db.prepare("SELECT * FROM contracts WHERE subscriber_id=? AND status='ativo' ORDER BY id DESC").get(user.subscriberId) as Row | undefined;
    const plan = db.prepare('SELECT * FROM plans WHERE id=? AND provider_id=? AND active=1').get(num(b.planId), user.providerId) as Row | undefined;
    if (!contract || !plan) return c.json({ error: 'Contrato ou plano não encontrado.' }, 404);
    db.prepare('INSERT INTO plan_changes(subscriber_id,contract_id,plan_id) VALUES(?,?,?)').run(user.subscriberId, Number(contract.id), Number(plan.id));
    db.prepare('INSERT INTO tickets(provider_id,subscriber_id,subject,category,description) VALUES(?,?,?,?,?)')
      .run(user.providerId, user.subscriberId, `Troca para o plano ${String(plan.name)}`, 'troca de plano', 'Troca solicitada pela área do assinante, aguardando confirmação com a nova mensalidade.');
    return c.json({ ok: true, message: 'Pedido de troca registrado. O provedor confirma antes de mudar a mensalidade.' });
  });
}
