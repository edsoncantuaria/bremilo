import type { Context, Hono } from 'hono';
import type { Db } from './db.js';
import { audit } from './db.js';
import { hashPassword, sessionUser, validImage } from './auth.js';
import { body, cepDigits, num, str } from './http.js';
import { mapContract, mapCoverage, mapInvoice, mapLead, mapPlan, mapProvider, mapSubscriber, mapTicket, mapVisit, type Row } from './mappers.js';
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
    const overdue = db.prepare("SELECT COUNT(*) c, COALESCE(SUM(amount_cents-paid_cents),0) total FROM invoices WHERE provider_id=? AND status IN ('vencida','aberta','parcial') AND due_date<date('now')").get(pid) as { c: number; total: number };
    const received = db.prepare("SELECT COALESCE(SUM(p.amount_cents),0) total FROM payments p JOIN invoices i ON i.id=p.invoice_id WHERE i.provider_id=? AND p.status='confirmado'").get(pid) as { total: number };
    return c.json({
      provider: mapProvider(db.prepare('SELECT * FROM providers WHERE id=?').get(pid) as Row),
      coverage: (db.prepare('SELECT * FROM coverage_areas WHERE provider_id=? ORDER BY city,district').all(pid) as Row[]).map(mapCoverage),
      plans: (db.prepare('SELECT * FROM plans WHERE provider_id=? ORDER BY down_mbps').all(pid) as Row[]).map(mapPlan),
      leads: (db.prepare('SELECT l.*, p.name plan_name FROM leads l LEFT JOIN plans p ON p.id=l.plan_id WHERE l.provider_id=? ORDER BY l.id DESC').all(pid) as Row[]).map(mapLead),
      subscribers: (db.prepare('SELECT * FROM subscribers WHERE provider_id=? ORDER BY name').all(pid) as Row[]).map(mapSubscriber),
      contracts: (db.prepare('SELECT ct.*, p.name plan_name FROM contracts ct JOIN plans p ON p.id=ct.plan_id WHERE ct.provider_id=? ORDER BY ct.id DESC').all(pid) as Row[]).map(mapContract),
      invoices: (db.prepare('SELECT * FROM invoices WHERE provider_id=? ORDER BY due_date DESC').all(pid) as Row[]).map(mapInvoice),
      tickets: (db.prepare('SELECT * FROM tickets WHERE provider_id=? ORDER BY id DESC').all(pid) as Row[]).map(mapTicket),
      visits: (db.prepare('SELECT * FROM visits WHERE provider_id=? ORDER BY date').all(pid) as Row[]).map(mapVisit),
      metrics: {
        subscribers: one('SELECT COUNT(*) c FROM subscribers WHERE provider_id=?'),
        activeContracts: one("SELECT COUNT(*) c FROM contracts WHERE provider_id=? AND status='ativo'"),
        openLeads: one("SELECT COUNT(*) c FROM leads WHERE provider_id=? AND status NOT IN ('instalado','perdido','sem cobertura')"),
        overdueInvoices: overdue.c, overdueCents: overdue.total,
        openTickets: one("SELECT COUNT(*) c FROM tickets WHERE provider_id=? AND status!='resolvido'"),
        installsToday: one("SELECT COUNT(*) c FROM visits WHERE provider_id=? AND kind='instalação' AND date=date('now')"),
        receivedCents: received.total,
      },
    });
  });
  app.put('/api/admin/provider', async (c) => {
    const user = admin(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const b = await body(c);
    const logo = str(b.logo);
    if (logo && !validImage(logo)) return c.json({ error: 'A logo precisa ser PNG, JPG ou WebP válido.' }, 400);
    db.prepare('UPDATE providers SET name=?, legal_name=?, cnpj=?, email=?, phone=?, whatsapp=?, address=?, logo=COALESCE(NULLIF(?, \'\'), logo), campaign_title=?, campaign_text=? WHERE id=?')
      .run(str(b.name), str(b.legalName), str(b.cnpj), str(b.email), str(b.phone), str(b.whatsapp).replace(/\D/g, ''), str(b.address), logo, str(b.campaignTitle), str(b.campaignText), user.providerId);
    audit(db, user.id, 'provedor.atualizado');
    return c.json({ ok: true });
  });
  app.post('/api/admin/coverage', async (c) => {
    const user = admin(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const b = await body(c);
    if (!str(b.city) || !str(b.district) || cepDigits(str(b.cepStart)) > cepDigits(str(b.cepEnd))) return c.json({ error: 'Informe cidade, bairro e faixa de CEP válida.' }, 400);
    const polygon = Array.isArray(b.polygon) ? JSON.stringify(b.polygon) : '[]';
    if (num(b.id)) db.prepare('UPDATE coverage_areas SET city=?,district=?,cep_start=?,cep_end=?,polygon=?,active=? WHERE id=? AND provider_id=?')
      .run(str(b.city), str(b.district), cepDigits(str(b.cepStart)), cepDigits(str(b.cepEnd)), polygon, b.active === false ? 0 : 1, num(b.id), user.providerId);
    else db.prepare('INSERT INTO coverage_areas(provider_id,city,district,cep_start,cep_end,polygon) VALUES(?,?,?,?,?,?)')
      .run(user.providerId, str(b.city), str(b.district), cepDigits(str(b.cepStart)), cepDigits(str(b.cepEnd)), polygon);
    return c.json({ ok: true });
  });
  app.delete('/api/admin/coverage/:id', (c) => {
    const user = admin(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    db.prepare('DELETE FROM coverage_areas WHERE id=? AND provider_id=?').run(Number(c.req.param('id')), user.providerId);
    return c.json({ ok: true });
  });
  app.post('/api/admin/plans', async (c) => {
    const user = admin(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const b = await body(c);
    const photo = str(b.photo);
    if (photo && !validImage(photo)) return c.json({ error: 'A foto do equipamento precisa ser PNG, JPG ou WebP válido.' }, 400);
    if (!str(b.name) || num(b.downMbps) <= 0 || num(b.priceCents) <= 0) return c.json({ error: 'Informe nome, velocidade e preço do plano.' }, 400);
    const values = [str(b.name), num(b.downMbps), num(b.upMbps), num(b.priceCents), num(b.installCents), num(b.loyaltyMonths), str(b.benefits), str(b.equipment), b.featured ? 1 : 0, b.active === false ? 0 : 1];
    if (num(b.id)) db.prepare(`UPDATE plans SET name=?,down_mbps=?,up_mbps=?,price_cents=?,install_cents=?,loyalty_months=?,benefits=?,equipment=?,featured=?,active=?,photo=COALESCE(NULLIF(?,''),photo) WHERE id=? AND provider_id=?`)
      .run(...values, photo, num(b.id), user.providerId);
    else db.prepare('INSERT INTO plans(provider_id,name,down_mbps,up_mbps,price_cents,install_cents,loyalty_months,benefits,equipment,featured,active,photo) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(user.providerId, ...values, photo || null);
    audit(db, user.id, 'plano.salvo', str(b.name));
    return c.json({ ok: true });
  });
  app.delete('/api/admin/plans/:id', (c) => {
    const user = admin(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    db.prepare('UPDATE plans SET active=0 WHERE id=? AND provider_id=?').run(Number(c.req.param('id')), user.providerId);
    return c.json({ ok: true });
  });
  app.patch('/api/admin/leads/:id', async (c) => {
    const user = admin(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const b = await body(c);
    const status = str(b.status);
    if (!['novo', 'contatado', 'instalação agendada', 'instalado', 'perdido', 'sem cobertura'].includes(status)) return c.json({ error: 'Status inválido.' }, 400);
    db.prepare('UPDATE leads SET status=? WHERE id=? AND provider_id=?').run(status, Number(c.req.param('id')), user.providerId);
    return c.json({ ok: true });
  });
  app.post('/api/admin/subscribers', async (c) => {
    const user = admin(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const b = await body(c);
    const name = str(b.name); const email = str(b.email).toLowerCase(); const photo = str(b.photo);
    if (name.length < 2 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return c.json({ error: 'Informe nome e e-mail do assinante.' }, 400);
    if (photo && !validImage(photo)) return c.json({ error: 'A foto precisa ser PNG, JPG ou WebP válido.' }, 400);
    let subscriberId = num(b.id);
    if (subscriberId) {
      db.prepare(`UPDATE subscribers SET name=?,email=?,document=?,phone=?,address=?,cep=?,city=?,district=?,status=?,photo=COALESCE(NULLIF(?,''),photo) WHERE id=? AND provider_id=?`)
        .run(name, email, str(b.document), str(b.phone), str(b.address), cepDigits(str(b.cep)), str(b.city), str(b.district), str(b.status) || 'ativo', photo, subscriberId, user.providerId);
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
        const code = `ZL-${new Date().getFullYear()}-${subscriberId}${Date.now().toString().slice(-4)}`;
        const dueDay = Math.min(28, Math.max(1, num(b.dueDay) || 10));
        const contract = db.prepare('INSERT INTO contracts(provider_id,subscriber_id,plan_id,code,started_at,due_day,price_cents) VALUES(?,?,?,?,?,?,?)')
          .run(user.providerId, subscriberId, planId, code, new Date().toISOString().slice(0, 10), dueDay, Number(plan.price_cents));
        const due = new Date(); due.setMonth(due.getMonth() + 1); due.setDate(dueDay);
        db.prepare('INSERT INTO invoices(provider_id,subscriber_id,contract_id,code,reference,amount_cents,due_date,status,barcode) VALUES(?,?,?,?,?,?,?,?,?)')
          .run(user.providerId, subscriberId, Number(contract.lastInsertRowid), `FAT-${contract.lastInsertRowid}-1`, due.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }), Number(plan.price_cents), due.toISOString().slice(0, 10), 'aberta', `23793.38128 60007.827136 95000.063305 9 ${Date.now()}`);
      }
    }
    audit(db, user.id, 'assinante.salvo', String(subscriberId));
    return c.json({ ok: true, id: subscriberId });
  });
  app.patch('/api/admin/tickets/:id', async (c) => {
    const user = admin(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const b = await body(c); const status = str(b.status);
    if (!['aberto', 'em atendimento', 'visita agendada', 'resolvido'].includes(status)) return c.json({ error: 'Status inválido.' }, 400);
    db.prepare('UPDATE tickets SET status=? WHERE id=? AND provider_id=?').run(status, Number(c.req.param('id')), user.providerId);
    return c.json({ ok: true });
  });
  app.patch('/api/admin/visits/:id', async (c) => {
    const user = admin(c, db); if (!user) return c.json({ error: 'Acesso restrito.' }, 403);
    const b = await body(c); const status = str(b.status);
    if (!['agendada', 'a caminho', 'concluída', 'cancelada'].includes(status)) return c.json({ error: 'Status inválido.' }, 400);
    db.prepare('UPDATE visits SET status=? WHERE id=? AND provider_id=?').run(status, Number(c.req.param('id')), user.providerId);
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
    } else {
      rows = db.prepare('SELECT name,email,document,phone,address,cep,city,district,status FROM subscribers WHERE provider_id=? ORDER BY name').all(user.providerId) as Row[];
      header = ['name', 'email', 'document', 'phone', 'address', 'cep', 'city', 'district', 'status'];
    }
    const csv = [header.join(';'), ...rows.map((r) => header.map((h) => csvCell(r[h])).join(';'))].join('\n');
    return new Response(`\ufeff${csv}`, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="zelink-${kind}.csv"` } });
  });
}
