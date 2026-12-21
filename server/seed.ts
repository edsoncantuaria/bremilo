import type { Db } from './db.js';
import { hashPassword } from './auth.js';

/** Dados fictícios rotulados, apenas quando SEED_DEMO=1 (testes e capturas). Nunca padrão em produção. */
export function seedDemo(db: Db): void {
  if ((db.prepare('SELECT COUNT(*) c FROM providers').get() as { c: number }).c > 0) return;
  const p = db.prepare('INSERT INTO providers(name,slug,legal_name,cnpj,email,phone,whatsapp,address,campaign_title,campaign_text) VALUES(?,?,?,?,?,?,?,?,?,?)')
    .run('Bremilo Fibra', 'bremilo-fibra', 'Bremilo Fibra Telecom Ltda (fictício)', '00.000.000/0001-00', 'contato@bremilo.example', '(21) 4000-0000', '5521999990000', 'Av. das Palmeiras, 1200 — Centro (fictício)', 'Instalação sem taxa neste mês', 'Contratação com agendamento no calendário e instalação técnica inclusa.');
  const pid = Number(p.lastInsertRowid);
  db.prepare('INSERT INTO users(name,email,pass_hash,role,provider_id) VALUES(?,?,?,?,?)').run('Marina Costa', 'admin@bremilo.example', hashPassword('bremilo-admin-2026'), 'admin', pid);
  const areas: [string, string, string, string][] = [
    ['Niterói', 'Centro', '24010000', '24020999'], ['Niterói', 'Icaraí', '24230000', '24240999'],
    ['Niterói', 'Fonseca', '24120000', '24130999'], ['São Gonçalo', 'Alcântara', '24710000', '24720999'],
    ['São Gonçalo', 'Centro', '24440000', '24450999'], ['Maricá', 'Centro', '24900000', '24910999'],
  ];
  for (const [city, district, a, b] of areas) {
    db.prepare('INSERT INTO coverage_areas(provider_id,city,district,cep_start,cep_end,polygon) VALUES(?,?,?,?,?,?)').run(pid, city, district, a, b, '[]');
  }
  const plans: [string, number, number, number, number, number, string, string, number][] = [
    ['Essencial 300', 300, 150, 7990, 0, 12, 'Wi-Fi 5 dual band, suporte no WhatsApp, sem franquia', 'Roteador Wi-Fi 5', 0],
    ['Família 600', 600, 300, 10990, 0, 12, 'Wi-Fi 6, dois pontos mesh, suporte prioritário, sem franquia', 'Roteador Wi-Fi 6 + mesh', 1],
    ['Turbo 1000', 1000, 500, 14990, 9900, 12, 'Wi-Fi 6E, três pontos mesh, IP fixo opcional, suporte 24h', 'Roteador Wi-Fi 6E + 2 mesh', 0],
  ];
  const planIds: number[] = [];
  for (const [name, down, up, price, install, loyalty, benefits, equipment, featured] of plans) {
    const r = db.prepare('INSERT INTO plans(provider_id,name,down_mbps,up_mbps,price_cents,install_cents,loyalty_months,benefits,equipment,featured) VALUES(?,?,?,?,?,?,?,?,?,?)')
      .run(pid, name, down, up, price, install, loyalty, benefits, equipment, featured);
    planIds.push(Number(r.lastInsertRowid));
  }
  const subs: [string, string, string, string, string][] = [
    ['Carlos Mendes', 'carlos@exemplo.com', 'Rua das Flores, 45 — Icaraí', '24230010', 'Icaraí'],
    ['Ana Paula Ribeiro', 'ana@exemplo.com', 'Av. Central, 900 — Centro', '24010050', 'Centro'],
    ['João Ferreira', 'joao@exemplo.com', 'Rua do Porto, 12 — Fonseca', '24120020', 'Fonseca'],
  ];
  const today = new Date(); const iso = (d: Date) => d.toISOString().slice(0, 10);
  subs.forEach(([name, email, address, cep, district], i) => {
    const s = db.prepare('INSERT INTO subscribers(provider_id,name,email,document,phone,address,cep,city,district) VALUES(?,?,?,?,?,?,?,?,?)')
      .run(pid, name, email, '000.000.000-00', '(21) 98888-0000', address, cep, 'Niterói', district);
    const sid = Number(s.lastInsertRowid);
    db.prepare('INSERT INTO users(name,email,pass_hash,role,provider_id,subscriber_id) VALUES(?,?,?,?,?,?)')
      .run(name, email, hashPassword('bremilo-assinante-2026'), 'subscriber', pid, sid);
    const price = [10990, 7990, 14990][i];
    const c = db.prepare('INSERT INTO contracts(provider_id,subscriber_id,plan_id,code,started_at,due_day,price_cents) VALUES(?,?,?,?,?,?,?)')
      .run(pid, sid, planIds[[1, 0, 2][i]], `BR-2026-${1000 + i}`, iso(new Date(today.getFullYear(), today.getMonth() - 4, 5)), 10, price);
    const cid = Number(c.lastInsertRowid);
    for (let m = 2; m >= 0; m--) {
      const due = new Date(today.getFullYear(), today.getMonth() - m, 10);
      const paid = m > 0 ? price : (i === 0 ? 0 : price);
      const status = m === 0 && i === 0 ? (due < today ? 'vencida' : 'aberta') : 'paga';
      const invRes = db.prepare('INSERT INTO invoices(provider_id,subscriber_id,contract_id,code,reference,amount_cents,paid_cents,due_date,status,barcode) VALUES(?,?,?,?,?,?,?,?,?,?)')
        .run(pid, sid, cid, `FAT-${cid}-${m}`, due.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }), price, status === 'paga' ? price : paid, iso(due), status, `23793.38128 60007.827136 95000.063305 9 ${10000000000000 + cid * 10 + m}`);
      if (status === 'paga') {
        db.prepare('INSERT INTO payments(invoice_id,amount_cents,installments,method,provider,status,external_id) VALUES(?,?,?,?,?,?,?)')
          .run(Number(invRes.lastInsertRowid), price, 1, 'pix', 'pix', 'confirmado', `demo-pay-${cid}-${m}`);
      }
    }
    if (i === 0) {
      db.prepare('INSERT INTO tickets(provider_id,subscriber_id,subject,category,description,reply,status) VALUES(?,?,?,?,?,?,?)')
        .run(pid, sid, 'Wi-Fi cai no quarto dos fundos', 'sinal', 'À noite o sinal some no quarto dos fundos, mesmo com o mesh no corredor.', 'Visita técnica agendada para reposicionar o nó mesh.', 'em atendimento');
      db.prepare('INSERT INTO visits(provider_id,subscriber_id,kind,date,window,status,notes) VALUES(?,?,?,?,?,?,?)')
        .run(pid, sid, 'visita técnica', iso(today), 'manhã', 'agendada', 'Revisar ponto mesh');
      db.prepare('INSERT INTO speedtests(subscriber_id,down_mbps,up_mbps,ping_ms) VALUES(?,?,?,?)')
        .run(sid, 512.4, 288.1, 9);
    }
  });
  const leads: [string, string, string, number, string][] = [
    ['Fernanda Lima', '24230100', 'Icaraí', 1, 'novo'],
    ['Roberto Alves', '20040020', 'Centro', 0, 'sem cobertura'],
    ['Juliana Prado', '24710100', 'Alcântara', 1, 'instalação agendada'],
  ];
  leads.forEach(([name, cep, district, covered, status], i) => {
    const r = db.prepare('INSERT INTO leads(provider_id,name,email,phone,cep,address,district,city,plan_id,install_date,status,covered) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(pid, name, `lead${i}@exemplo.com`, '(21) 97777-0000', cep, `Rua Exemplo, ${100 + i}`, district, district === 'Alcântara' ? 'São Gonçalo' : 'Niterói', planIds[1], iso(new Date(today.getTime() + i * 86400000)), status, covered);
    if (covered) {
      db.prepare('INSERT INTO visits(provider_id,lead_id,kind,date,window,status) VALUES(?,?,?,?,?,?)')
        .run(pid, Number(r.lastInsertRowid), 'instalação', iso(new Date(today.getTime() + i * 86400000)), 'tarde', 'agendada');
    }
  });
}
