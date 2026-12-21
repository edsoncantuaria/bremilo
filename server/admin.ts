import type { Context, Hono } from 'hono';
import type { Db } from './db.js';
import { audit } from './db.js';
import { hashPassword, sessionUser, validImage } from './auth.js';
import { body, cepDigits, num, str } from './http.js';
import {
  mapContract, mapCoverage, mapInvoice, mapLead, mapPayment, mapPlan, mapPlanChange,
  mapProvider, mapSpeed, mapSubscriber, mapTicket, mapVisit, type Row,
} from './mappers.js';
import type { User } from '../shared/types.js';

function admin(c: Context, db: Db): User | null {
  const user = sessionUser(db, c.req.header('cookie'));
  return user && user.role === 'admin' && user.providerId ? user : null;
}
const csvCell = (v: unknown): string => `"${String(v ?? '').replace(/"/g, '""')}"`;

export function registerAdmin(app: Hono, db: Db): void {
  app.get('/api/admin/overview', (c) => {
    const user = admin(c, db); if (!user) return c.json({ error: 'Acesso restrito ao provedor.' }, 403);
    const pid = user.providerId as number;
    const one = (sql: string) => Number((db.prepare(sql).get(pid) as { c: number }).c);
    const overdue = db.prepare("SELECT COUNT(*) c, COALESCE(SUM(amount_cents-paid_cents),0) total FROM invoices WHERE provider_id=? AND status IN ('vencida','aberta','parcial') AND due_date<date('now') AND amount_cents>paid_cents").get(pid) as { c: number; total: number };
    const openInv = db.prepare("SELECT COALESCE(SUM(amount_cents-paid_cents),0) total FROM invoices WHERE provider_id=? AND status IN ('aberta','parcial','vencida') AND amount_cents>paid_cents").get(pid) as { total: number };
    const received = db.prepare("SELECT COALESCE(SUM(p.amount_cents),0) total FROM payments p JOIN invoices i ON i.id=p.invoice_id WHERE i.provider_id=? AND p.status='confirmado'").get(pid) as { total: number };
    return c.json({
      provider: mapProvider(db.prepare('SELECT * FROM providers WHERE id=?').get(pid) as Row),
      coverage: (db.prepare('SELECT * FROM coverage_areas WHERE provider_id=? ORDER BY city,district').all(pid) as Row[]).map(mapCoverage),
      plans: (db.prepare('SELECT * FROM plans WHERE provider_id=? ORDER BY down_mbps').all(pid) as Row[]).map(mapPlan),
      leads: (db.prepare('SELECT l.*, p.name plan_name FROM leads l LEFT JOIN plans p ON p.id=l.plan_id WHERE l.provider_id=? ORDER BY l.id DESC').all(pid) as Row[]).map(mapLead),
      subscribers: (db.prepare('SELECT * FROM subscribers WHERE provider_id=? ORDER BY name').all(pid) as Row[]).map(mapSubscriber),
      contracts: (db.prepare('SELECT ct.*, p.name plan_name FROM contracts ct JOIN plans p ON p.id=ct.plan_id WHERE ct.provider_id=? ORDER BY ct.id DESC').all(pid) as Row[]).map(mapContract),
      invoices: (db.prepare('SELECT * FROM invoices WHERE provider_id=? ORDER BY due_date DESC, id DESC').all(pid) as Row[]).map(mapInvoice),
      payments: (db.prepare('SELECT p.*, i.code invoice_code, s.name subscriber_name FROM payments p JOIN invoices i ON i.id=p.invoice_id JOIN subscribers s ON s.id=i.subscriber_id WHERE i.provider_id=? ORDER BY p.id DESC LIMIT 100').all(pid) as Row[]).map(mapPayment),
      tickets: (db.prepare('SELECT * FROM tickets WHERE provider_id=? ORDER BY id DESC').all(pid) as Row[]).map(mapTicket),
      visits: (db.prepare('SELECT * FROM visits WHERE provider_id=? ORDER BY date, id').all(pid) as Row[]).map(mapVisit),
      speedtests: (db.prepare('SELECT st.*, s.name subscriber_name FROM speedtests st JOIN subscribers s ON s.id=st.subscriber_id WHERE s.provider_id=? ORDER BY st.id DESC LIMIT 50').all(pid) as Row[]).map(mapSpeed),
      planChanges: (db.prepare('SELECT pc.*, s.name subscriber_name, ct.code contract_code, p.name plan_name FROM plan_changes pc JOIN subscribers s ON s.id=pc.subscriber_id JOIN contracts ct ON ct.id=pc.contract_id JOIN plans p ON p.id=pc.plan_id WHERE s.provider_id=? ORDER BY pc.id DESC').all(pid) as Row[]).map(mapPlanChange),
      metrics: {
        subscribers: one('SELECT COUNT(*) c FROM subscribers WHERE provider_id=?'),
        activeContracts: one("SELECT COUNT(*) c FROM contracts WHERE provider_id=? AND status='ativo'"),
        openLeads: one("SELECT COUNT(*) c FROM leads WHERE provider_id=? AND status NOT IN ('instalado','perdido','sem cobertura')"),
        uncoveredLeads: one("SELECT COUNT(*) c FROM leads WHERE provider_id=? AND status='sem cobertura'"),
        overdueInvoices: overdue.c,
        overdueCents: overdue.total,
        openInvoicesCents: openInv.total,
        openTickets: one("SELECT COUNT(*) c FROM tickets WHERE provider_id=? AND status!='resolvido'"),
        installsToday: one("SELECT COUNT(*) c FROM visits WHERE provider_id=? AND date=date('now') AND status NOT IN ('cancelada','concluída')"),
        receivedCents: received.total,
      },
    });
  });

  app.put('/api/admin/provider', async (c) => {
    const user = admin(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const b = await body(c);
    const logo = str(b.logo);
    if (logo && !validImage(logo)) return c.json({ error: 'A logo precisa ser PNG, JPG ou WebP válido.' }, 400);
    if (str(b.name).length < 2) return c.json({ error: 'Informe o nome comercial do provedor.' }, 400);
    db.prepare("UPDATE providers SET name=?, legal_name=?, cnpj=?, email=?, phone=?, whatsapp=?, address=?, logo=COALESCE(NULLIF(?, ''), logo), campaign_title=?, campaign_text=? WHERE id=?")
      .run(str(b.name), str(b.legalName), str(b.cnpj), str(b.email), str(b.phone), str(b.whatsapp).replace(/\D/g, ''), str(b.address), logo, str(b.campaignTitle), str(b.campaignText), user.providerId);
    audit(db, user.id, 'provedor.atualizado');
    return c.json({ ok: true });
  });

  app.post('/api/admin/coverage', async (c) => {
    const user = admin(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const b = await body(c);
    const rawStart = str(b.cepStart).replace(/\D/g, '');
    const rawEnd = str(b.cepEnd).replace(/\D/g, '');
    if (!str(b.city) || !str(b.district) || rawStart.length !== 8 || rawEnd.length !== 8 || rawStart > rawEnd) {
      return c.json({ error: 'Informe cidade, bairro e faixa de CEP válida (8 dígitos, inicial ≤ final).' }, 400);
    }
    const id = num(b.id);
    const active = b.active === false ? 0 : 1;
    if (active) {
      const overlap = db.prepare('SELECT district, city FROM coverage_areas WHERE provider_id=? AND active=1 AND id!=? AND cep_start<=? AND cep_end>=? LIMIT 1')
        .get(user.providerId, id || 0, rawEnd, rawStart) as { district: string; city: string } | undefined;
      if (overlap) {
        return c.json({ error: `Faixa de CEP sobreposta com ${overlap.district} (${overlap.city}).` }, 400);
      }
    }
    const polygon = Array.isArray(b.polygon) ? JSON.stringify(b.polygon) : '[]';
    if (id) {
      const r = db.prepare('UPDATE coverage_areas SET city=?,district=?,cep_start=?,cep_end=?,polygon=?,active=? WHERE id=? AND provider_id=?')
        .run(str(b.city), str(b.district), rawStart, rawEnd, polygon, active, id, user.providerId);
      if (!r.changes) return c.json({ error: 'Bairro não encontrado.' }, 404);
    } else {
      db.prepare('INSERT INTO coverage_areas(provider_id,city,district,cep_start,cep_end,polygon,active) VALUES(?,?,?,?,?,?,?)')
        .run(user.providerId, str(b.city), str(b.district), rawStart, rawEnd, polygon, active);
    }
    return c.json({ ok: true });
  });

  app.delete('/api/admin/coverage/:id', (c) => {
    const user = admin(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const r = db.prepare('DELETE FROM coverage_areas WHERE id=? AND provider_id=?').run(Number(c.req.param('id')), user.providerId);
    if (!r.changes) return c.json({ error: 'Bairro não encontrado.' }, 404);
    return c.json({ ok: true });
  });

  app.post('/api/admin/plans', async (c) => {
    const user = admin(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const b = await body(c);
    const photo = str(b.photo);
    if (photo && !validImage(photo)) return c.json({ error: 'A foto do equipamento precisa ser PNG, JPG ou WebP válido.' }, 400);
    if (!str(b.name) || num(b.downMbps) <= 0 || num(b.priceCents) <= 0 || num(b.upMbps) < 0 || num(b.installCents) < 0 || num(b.loyaltyMonths) < 0) {
      return c.json({ error: 'Informe nome, velocidade positiva e preço válido do plano.' }, 400);
    }
    const values = [str(b.name), num(b.downMbps), num(b.upMbps), num(b.priceCents), num(b.installCents), num(b.loyaltyMonths), str(b.benefits), str(b.equipment), b.featured ? 1 : 0, b.active === false ? 0 : 1];
    if (num(b.id)) {
      const r = db.prepare("UPDATE plans SET name=?,down_mbps=?,up_mbps=?,price_cents=?,install_cents=?,loyalty_months=?,benefits=?,equipment=?,featured=?,active=?,photo=COALESCE(NULLIF(?,''),photo) WHERE id=? AND provider_id=?")
        .run(...values, photo, num(b.id), user.providerId);
      if (!r.changes) return c.json({ error: 'Plano não encontrado.' }, 404);
    } else {
      db.prepare('INSERT INTO plans(provider_id,name,down_mbps,up_mbps,price_cents,install_cents,loyalty_months,benefits,equipment,featured,active,photo) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)')
        .run(user.providerId, ...values, photo || null);
    }
    audit(db, user.id, 'plano.salvo', str(b.name));
    return c.json({ ok: true });
  });

  app.delete('/api/admin/plans/:id', (c) => {
    const user = admin(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const r = db.prepare('UPDATE plans SET active=0 WHERE id=? AND provider_id=?').run(Number(c.req.param('id')), user.providerId);
    if (!r.changes) return c.json({ error: 'Plano não encontrado.' }, 404);
    return c.json({ ok: true });
  });

  app.patch('/api/admin/leads/:id', async (c) => {
    const user = admin(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const b = await body(c);
    const status = str(b.status);
    if (!['novo', 'contatado', 'instalação agendada', 'instalado', 'perdido', 'sem cobertura'].includes(status)) return c.json({ error: 'Status inválido.' }, 400);
    const r = db.prepare('UPDATE leads SET status=? WHERE id=? AND provider_id=?').run(status, Number(c.req.param('id')), user.providerId);
    if (!r.changes) return c.json({ error: 'Pedido não encontrado.' }, 404);
    return c.json({ ok: true });
  });

  app.post('/api/admin/leads/:id/convert', async (c) => {
    const user = admin(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const leadId = Number(c.req.param('id'));
    const lead = db.prepare('SELECT * FROM leads WHERE id=? AND provider_id=?').get(leadId, user.providerId) as Row | undefined;
    if (!lead) return c.json({ error: 'Pedido não encontrado.' }, 404);
    const b = await body(c);
    const password = str(b.password);
    if (password.length < 10) return c.json({ error: 'Defina a senha inicial do assinante com 10+ caracteres.' }, 400);
    const email = String(lead.email).toLowerCase();
    if (db.prepare('SELECT id FROM users WHERE email=?').get(email)) return c.json({ error: 'Este e-mail já possui conta cadastrada.' }, 409);
    const planId = num(b.planId) || Number(lead.plan_id || 0);
    const plan = planId ? db.prepare('SELECT * FROM plans WHERE id=? AND provider_id=?').get(planId, user.providerId) as Row | undefined : undefined;
    if (!plan) return c.json({ error: 'Selecione um plano ativo para converter o pedido.' }, 400);
    const subRes = db.prepare('INSERT INTO subscribers(provider_id,name,email,document,phone,address,cep,city,district,status) VALUES(?,?,?,?,?,?,?,?,?,?)')
      .run(user.providerId, String(lead.name), email, str(b.document), String(lead.phone), String(lead.address), String(lead.cep), String(lead.city), String(lead.district), 'ativo');
    const subscriberId = Number(subRes.lastInsertRowid);
    db.prepare('INSERT INTO users(name,email,pass_hash,role,provider_id,subscriber_id) VALUES(?,?,?,?,?,?)')
      .run(String(lead.name), email, hashPassword(password), 'subscriber', user.providerId, subscriberId);
    const dueDay = Math.min(28, Math.max(1, num(b.dueDay) || 10));
    const code = `BR-${new Date().getFullYear()}-${subscriberId}${Date.now().toString().slice(-4)}`;
    const contract = db.prepare('INSERT INTO contracts(provider_id,subscriber_id,plan_id,code,started_at,due_day,price_cents) VALUES(?,?,?,?,?,?,?)')
      .run(user.providerId, subscriberId, planId, code, new Date().toISOString().slice(0, 10), dueDay, Number(plan.price_cents));
    const contractId = Number(contract.lastInsertRowid);
    const due = new Date(); due.setMonth(due.getMonth() + 1); due.setDate(dueDay);
    const inv = db.prepare('INSERT INTO invoices(provider_id,subscriber_id,contract_id,code,reference,amount_cents,due_date,status,barcode) VALUES(?,?,?,?,?,?,?,?,?)')
      .run(user.providerId, subscriberId, contractId, `FAT-${contractId}-1`, due.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }), Number(plan.price_cents), due.toISOString().slice(0, 10), 'aberta', `23793.38128 60007.827136 95000.063305 9 ${Date.now()}`);
    const existingVisit = db.prepare('SELECT id FROM visits WHERE lead_id=? AND provider_id=?').get(leadId, user.providerId) as { id: number } | undefined;
    const installDate = str(b.installDate) || String(lead.install_date || '');
    if (existingVisit) {
      db.prepare('UPDATE visits SET subscriber_id=? WHERE id=?').run(subscriberId, existingVisit.id);
    } else if (installDate) {
      db.prepare('INSERT INTO visits(provider_id,subscriber_id,lead_id,kind,date,window,status) VALUES(?,?,?,?,?,?,?)')
        .run(user.providerId, subscriberId, leadId, 'instalação', installDate, str(b.window) || 'manhã', 'agendada');
    }
    db.prepare('UPDATE leads SET status=? WHERE id=?').run('instalação agendada', leadId);
    audit(db, user.id, 'lead.convertido', `${leadId}->${subscriberId}`);
    return c.json({ ok: true, subscriberId, contractId, invoiceId: Number(inv.lastInsertRowid) }, 201);
  });

  app.post('/api/admin/subscribers', async (c) => {
    const user = admin(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const b = await body(c);
    const name = str(b.name); const email = str(b.email).toLowerCase(); const photo = str(b.photo);
    if (name.length < 2 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return c.json({ error: 'Informe nome e e-mail do assinante.' }, 400);
    if (photo && !validImage(photo)) return c.json({ error: 'A foto precisa ser PNG, JPG ou WebP válido.' }, 400);
    let subscriberId = num(b.id);
    if (subscriberId) {
      const r = db.prepare("UPDATE subscribers SET name=?,email=?,document=?,phone=?,address=?,cep=?,city=?,district=?,status=?,photo=COALESCE(NULLIF(?,''),photo) WHERE id=? AND provider_id=?")
        .run(name, email, str(b.document), str(b.phone), str(b.address), cepDigits(str(b.cep)), str(b.city), str(b.district), str(b.status) || 'ativo', photo, subscriberId, user.providerId);
      if (!r.changes) return c.json({ error: 'Assinante não encontrado.' }, 404);
    } else {
      if (str(b.password).length < 10) return c.json({ error: 'Defina a senha inicial do assinante com 10+ caracteres.' }, 400);
      if (db.prepare('SELECT id FROM users WHERE email=?').get(email)) return c.json({ error: 'Este e-mail já tem conta.' }, 409);
      const r = db.prepare('INSERT INTO subscribers(provider_id,name,email,document,phone,address,cep,city,district,photo) VALUES(?,?,?,?,?,?,?,?,?,?)')
        .run(user.providerId, name, email, str(b.document), str(b.phone), str(b.address), cepDigits(str(b.cep)), str(b.city), str(b.district), photo || null);
      subscriberId = Number(r.lastInsertRowid);
      db.prepare('INSERT INTO users(name,email,pass_hash,role,provider_id,subscriber_id) VALUES(?,?,?,?,?,?)').run(name, email, hashPassword(str(b.password)), 'subscriber', user.providerId, subscriberId);
    }
    const planId = num(b.planId);
    if (planId && !num(b.id)) {
      const plan = db.prepare('SELECT * FROM plans WHERE id=? AND provider_id=?').get(planId, user.providerId) as Row | undefined;
      if (plan) {
        const code = `BR-${new Date().getFullYear()}-${subscriberId}${Date.now().toString().slice(-4)}`;
        const dueDay = Math.min(28, Math.max(1, num(b.dueDay) || 10));
        const contract = db.prepare('INSERT INTO contracts(provider_id,subscriber_id,plan_id,code,started_at,due_day,price_cents) VALUES(?,?,?,?,?,?,?)')
          .run(user.providerId, subscriberId, planId, code, new Date().toISOString().slice(0, 10), dueDay, Number(plan.price_cents));
        const due = new Date(); due.setMonth(due.getMonth() + 1); due.setDate(dueDay);
        db.prepare('INSERT INTO invoices(provider_id,subscriber_id,contract_id,code,reference,amount_cents,due_date,status,barcode) VALUES(?,?,?,?,?,?,?,?,?)')
          .run(user.providerId, subscriberId, Number(contract.lastInsertRowid), `FAT-${contract.lastInsertRowid}-1`, due.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }), Number(plan.price_cents), due.toISOString().slice(0, 10), 'aberta', `23793.38128 60007.827136 95000.063305 9 ${Date.now()}`);
      }
    }
    const installDate = str(b.installDate);
    if (installDate && !num(b.id) && /^\d{4}-\d{2}-\d{2}$/.test(installDate)) {
      db.prepare('INSERT INTO visits(provider_id,subscriber_id,kind,date,window,status) VALUES(?,?,?,?,?,?)')
        .run(user.providerId, subscriberId, 'instalação', installDate, str(b.window) || 'manhã', 'agendada');
    }
    audit(db, user.id, 'assinante.salvo', String(subscriberId));
    return c.json({ ok: true, id: subscriberId });
  });

  app.patch('/api/admin/contracts/:id', async (c) => {
    const user = admin(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const b = await body(c);
    const status = str(b.status);
    if (!['ativo', 'suspenso', 'cancelado'].includes(status)) return c.json({ error: 'Status de contrato inválido.' }, 400);
    const r = db.prepare('UPDATE contracts SET status=? WHERE id=? AND provider_id=?').run(status, Number(c.req.param('id')), user.providerId);
    if (!r.changes) return c.json({ error: 'Contrato não encontrado.' }, 404);
    audit(db, user.id, 'contrato.status', `${c.req.param('id')}:${status}`);
    return c.json({ ok: true });
  });

  app.post('/api/admin/invoices/:id/payments', async (c) => {
    const user = admin(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const invoiceId = Number(c.req.param('id'));
    const invoice = db.prepare('SELECT * FROM invoices WHERE id=? AND provider_id=?').get(invoiceId, user.providerId) as Row | undefined;
    if (!invoice) return c.json({ error: 'Fatura não encontrada.' }, 404);
    if (invoice.status === 'cancelada') return c.json({ error: 'Fatura cancelada não aceita novos recebimentos.' }, 400);
    const b = await body(c);
    const remaining = Number(invoice.amount_cents) - Number(invoice.paid_cents);
    const amount = Math.round(num(b.amountCents));
    const installments = Math.round(num(b.installments) || 1);
    const method = ['pix', 'cartao', 'boleto', 'dinheiro'].includes(str(b.method)) ? str(b.method) : 'pix';
    if (amount <= 0 || amount > remaining) return c.json({ error: 'O valor precisa ser maior que zero e no máximo o saldo da fatura.' }, 400);
    if (installments < 1 || installments > 12) return c.json({ error: 'Parcelamento de 1 a 12 vezes.' }, 400);
    const r = db.prepare('INSERT INTO payments(invoice_id,amount_cents,installments,method,provider,status,external_id) VALUES(?,?,?,?,?,?,?)')
      .run(invoiceId, amount, installments, method, 'manual', 'confirmado', `manual-${Date.now()}`);
    const paidCents = Number(invoice.paid_cents) + amount;
    const status = paidCents >= Number(invoice.amount_cents) ? 'paga' : 'parcial';
    db.prepare('UPDATE invoices SET paid_cents=?, status=? WHERE id=?').run(paidCents, status, invoiceId);
    audit(db, user.id, 'pagamento.manual', `${invoiceId}:${amount}`);
    return c.json({ ok: true, paymentId: Number(r.lastInsertRowid), paidCents, status }, 201);
  });

  app.patch('/api/admin/invoices/:id/cancel', (c) => {
    const user = admin(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const invoiceId = Number(c.req.param('id'));
    const invoice = db.prepare('SELECT * FROM invoices WHERE id=? AND provider_id=?').get(invoiceId, user.providerId) as Row | undefined;
    if (!invoice) return c.json({ error: 'Fatura não encontrada.' }, 404);
    // Preserva paid_cents e recibos já confirmados ao cancelar a fatura.
    db.prepare("UPDATE invoices SET status='cancelada' WHERE id=? AND provider_id=?").run(invoiceId, user.providerId);
    audit(db, user.id, 'fatura.cancelada', `${invoiceId}:pago=${String(invoice.paid_cents)}`);
    return c.json({ ok: true, preservedPaidCents: Number(invoice.paid_cents) });
  });

  app.patch('/api/admin/plan-changes/:id', async (c) => {
    const user = admin(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const b = await body(c);
    const status = str(b.status);
    if (!['aplicada', 'recusada'].includes(status)) return c.json({ error: 'Status inválido.' }, 400);
    const id = Number(c.req.param('id'));
    const change = db.prepare('SELECT pc.* FROM plan_changes pc JOIN subscribers s ON s.id=pc.subscriber_id WHERE pc.id=? AND s.provider_id=?').get(id, user.providerId) as Row | undefined;
    if (!change) return c.json({ error: 'Pedido de troca não encontrado.' }, 404);
    if (change.status !== 'solicitada') return c.json({ error: 'Este pedido de troca já foi respondido.' }, 409);
    if (status === 'aplicada') {
      const plan = db.prepare('SELECT * FROM plans WHERE id=? AND provider_id=? AND active=1').get(Number(change.plan_id), user.providerId) as Row | undefined;
      if (!plan) return c.json({ error: 'O plano pedido não está mais ativo.' }, 400);
      db.prepare('UPDATE contracts SET plan_id=?, price_cents=? WHERE id=? AND provider_id=?').run(Number(plan.id), Number(plan.price_cents), Number(change.contract_id), user.providerId);
    }
    db.prepare('UPDATE plan_changes SET status=? WHERE id=?').run(status, id);
    audit(db, user.id, 'troca.plano', `${id}:${status}`);
    return c.json({ ok: true });
  });

  app.patch('/api/admin/tickets/:id', async (c) => {
    const user = admin(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const b = await body(c);
    const status = str(b.status);
    const hasReply = typeof b.reply === 'string';
    if (status && !['aberto', 'em atendimento', 'visita agendada', 'resolvido'].includes(status)) return c.json({ error: 'Status inválido.' }, 400);
    const id = Number(c.req.param('id'));
    const current = db.prepare('SELECT * FROM tickets WHERE id=? AND provider_id=?').get(id, user.providerId) as Row | undefined;
    if (!current) return c.json({ error: 'Chamado não encontrado.' }, 404);
    db.prepare('UPDATE tickets SET status=?, reply=? WHERE id=? AND provider_id=?')
      .run(status || String(current.status), hasReply ? str(b.reply) : String(current.reply || ''), id, user.providerId);
    audit(db, user.id, 'chamado.atualizado', `${id}:${status || String(current.status)}`);
    return c.json({ ok: true });
  });

  app.post('/api/admin/visits', async (c) => {
    const user = admin(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const b = await body(c);
    const date = str(b.date);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return c.json({ error: 'Informe uma data válida (AAAA-MM-DD).' }, 400);
    const subscriberId = num(b.subscriberId) || null;
    if (subscriberId) {
      const sub = db.prepare('SELECT id FROM subscribers WHERE id=? AND provider_id=?').get(subscriberId, user.providerId);
      if (!sub) return c.json({ error: 'Assinante não encontrado.' }, 404);
    }
    const kind = str(b.kind) || 'visita técnica';
    const r = db.prepare('INSERT INTO visits(provider_id,subscriber_id,kind,date,window,status,notes) VALUES(?,?,?,?,?,?,?)')
      .run(user.providerId, subscriberId, kind, date, str(b.window) || 'manhã', 'agendada', str(b.notes));
    return c.json({ ok: true, id: Number(r.lastInsertRowid) }, 201);
  });

  app.patch('/api/admin/visits/:id', async (c) => {
    const user = admin(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const id = Number(c.req.param('id'));
    const current = db.prepare('SELECT * FROM visits WHERE id=? AND provider_id=?').get(id, user.providerId) as Row | undefined;
    if (!current) return c.json({ error: 'Visita não encontrada.' }, 404);
    const b = await body(c);
    const status = str(b.status) || String(current.status);
    if (!['agendada', 'a caminho', 'pendência', 'concluída', 'cancelada'].includes(status)) return c.json({ error: 'Status inválido.' }, 400);
    const date = str(b.date) || String(current.date);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return c.json({ error: 'Data inválida.' }, 400);
    const windowVal = str(b.window) || String(current.window);
    const notes = typeof b.notes === 'string' ? str(b.notes) : String(current.notes || '');
    db.prepare('UPDATE visits SET status=?, date=?, window=?, notes=? WHERE id=? AND provider_id=?')
      .run(status, date, windowVal, notes, id, user.providerId);
    if (status === 'concluída' && current.kind === 'instalação') {
      if (current.lead_id) db.prepare("UPDATE leads SET status='instalado' WHERE id=? AND provider_id=?").run(Number(current.lead_id), user.providerId);
      if (current.subscriber_id) db.prepare("UPDATE subscribers SET status='ativo' WHERE id=? AND provider_id=?").run(Number(current.subscriber_id), user.providerId);
    }
    audit(db, user.id, 'visita.atualizada', `${id}:${status}`);
    return c.json({ ok: true });
  });

  app.post('/api/admin/invoices/generate', async (c) => {
    const user = admin(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const b = await body(c);
    const referenceDate = str(b.reference) ? new Date(`${str(b.reference)}-01T12:00:00`) : new Date();
    const contracts = db.prepare("SELECT * FROM contracts WHERE provider_id=? AND status='ativo'").all(user.providerId) as Row[];
    let created = 0;
    for (const contract of contracts) {
      const due = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), Number(contract.due_day));
      const code = `FAT-${contract.id}-${due.getFullYear()}${String(due.getMonth() + 1).padStart(2, '0')}`;
      if (db.prepare('SELECT id FROM invoices WHERE code=?').get(code)) continue;
      db.prepare('INSERT INTO invoices(provider_id,subscriber_id,contract_id,code,reference,amount_cents,due_date,status,barcode) VALUES(?,?,?,?,?,?,?,?,?)')
        .run(user.providerId, Number(contract.subscriber_id), Number(contract.id), code, due.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }), Number(contract.price_cents), due.toISOString().slice(0, 10), due < new Date() ? 'vencida' : 'aberta', `23793.38128 60007.827136 95000.063305 9 ${Date.now()}${contract.id}`);
      created += 1;
    }
    return c.json({ ok: true, created });
  });

  app.get('/api/admin/export.csv', (c) => {
    const user = admin(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const kind = c.req.query('kind') || 'assinantes';
    let rows: Row[] = []; let header: string[] = [];
    if (kind === 'faturas') {
      rows = db.prepare('SELECT i.code,i.reference,i.amount_cents,i.paid_cents,i.due_date,i.status,s.name subscriber FROM invoices i JOIN subscribers s ON s.id=i.subscriber_id WHERE i.provider_id=? ORDER BY i.due_date').all(user.providerId) as Row[];
      header = ['code', 'reference', 'amount_cents', 'paid_cents', 'due_date', 'status', 'subscriber'];
    } else if (kind === 'leads') {
      rows = db.prepare('SELECT name,email,phone,cep,address,city,district,status,covered,install_date FROM leads WHERE provider_id=? ORDER BY id').all(user.providerId) as Row[];
      header = ['name', 'email', 'phone', 'cep', 'address', 'city', 'district', 'status', 'covered', 'install_date'];
    } else if (kind === 'chamados') {
      rows = db.prepare('SELECT t.id,s.name subscriber,t.subject,t.category,t.status,t.reply,t.created_at FROM tickets t JOIN subscribers s ON s.id=t.subscriber_id WHERE t.provider_id=? ORDER BY t.id DESC').all(user.providerId) as Row[];
      header = ['id', 'subscriber', 'subject', 'category', 'status', 'reply', 'created_at'];
    } else {
      rows = db.prepare('SELECT name,email,document,phone,address,cep,city,district,status FROM subscribers WHERE provider_id=? ORDER BY name').all(user.providerId) as Row[];
      header = ['name', 'email', 'document', 'phone', 'address', 'cep', 'city', 'district', 'status'];
    }
    const csv = [header.join(';'), ...rows.map((r) => header.map((h) => csvCell(r[h])).join(';'))].join('\n');
    return new Response(`\ufeff${csv}`, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="bremilo-${kind}.csv"` } });
  });

  app.get('/api/admin/backup.json', (c) => {
    const user = admin(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const pid = user.providerId as number;
    const payload = {
      exportedAt: new Date().toISOString(),
      service: 'bremilo',
      provider: mapProvider(db.prepare('SELECT * FROM providers WHERE id=?').get(pid) as Row),
      coverage: (db.prepare('SELECT * FROM coverage_areas WHERE provider_id=?').all(pid) as Row[]).map(mapCoverage),
      plans: (db.prepare('SELECT * FROM plans WHERE provider_id=?').all(pid) as Row[]).map(mapPlan),
      leads: (db.prepare('SELECT l.*, p.name plan_name FROM leads l LEFT JOIN plans p ON p.id=l.plan_id WHERE l.provider_id=?').all(pid) as Row[]).map(mapLead),
      subscribers: (db.prepare('SELECT * FROM subscribers WHERE provider_id=?').all(pid) as Row[]).map(mapSubscriber),
      contracts: (db.prepare('SELECT ct.*, p.name plan_name FROM contracts ct JOIN plans p ON p.id=ct.plan_id WHERE ct.provider_id=?').all(pid) as Row[]).map(mapContract),
      invoices: (db.prepare('SELECT * FROM invoices WHERE provider_id=?').all(pid) as Row[]).map(mapInvoice),
      payments: (db.prepare('SELECT p.*, i.code invoice_code FROM payments p JOIN invoices i ON i.id=p.invoice_id WHERE i.provider_id=?').all(pid) as Row[]).map(mapPayment),
      tickets: (db.prepare('SELECT * FROM tickets WHERE provider_id=?').all(pid) as Row[]).map(mapTicket),
      visits: (db.prepare('SELECT * FROM visits WHERE provider_id=?').all(pid) as Row[]).map(mapVisit),
    };
    return new Response(JSON.stringify(payload, null, 2), {
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': 'attachment; filename="bremilo-backup.json"' },
    });
  });
}
