import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export type Db = DatabaseSync;
export function openDb(path = process.env.DATABASE_PATH || 'data/bremilo.db'): Db {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
  CREATE TABLE IF NOT EXISTS providers(id INTEGER PRIMARY KEY, name TEXT NOT NULL, slug TEXT UNIQUE NOT NULL, legal_name TEXT DEFAULT '', cnpj TEXT DEFAULT '', email TEXT DEFAULT '', phone TEXT DEFAULT '', whatsapp TEXT DEFAULT '', address TEXT DEFAULT '', logo TEXT, campaign_title TEXT DEFAULT 'Instalação sem taxa neste mês', campaign_text TEXT DEFAULT 'Contratação com agendamento no calendário e instalação técnica inclusa.');
  CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, pass_hash TEXT NOT NULL, role TEXT NOT NULL, provider_id INTEGER, subscriber_id INTEGER, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires_at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS reset_tokens(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires_at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS coverage_areas(id INTEGER PRIMARY KEY, provider_id INTEGER NOT NULL, city TEXT NOT NULL, district TEXT NOT NULL, cep_start TEXT NOT NULL, cep_end TEXT NOT NULL, polygon TEXT DEFAULT '[]', active INTEGER DEFAULT 1);
  CREATE TABLE IF NOT EXISTS plans(id INTEGER PRIMARY KEY, provider_id INTEGER NOT NULL, name TEXT NOT NULL, down_mbps INTEGER NOT NULL, up_mbps INTEGER NOT NULL, price_cents INTEGER NOT NULL, install_cents INTEGER DEFAULT 0, loyalty_months INTEGER DEFAULT 0, benefits TEXT DEFAULT '', equipment TEXT DEFAULT '', photo TEXT, featured INTEGER DEFAULT 0, active INTEGER DEFAULT 1);
  CREATE TABLE IF NOT EXISTS leads(id INTEGER PRIMARY KEY, provider_id INTEGER NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL, cep TEXT NOT NULL, address TEXT NOT NULL, district TEXT DEFAULT '', city TEXT DEFAULT '', plan_id INTEGER, install_date TEXT DEFAULT '', status TEXT DEFAULT 'novo', covered INTEGER DEFAULT 0, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE IF NOT EXISTS subscribers(id INTEGER PRIMARY KEY, provider_id INTEGER NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL, document TEXT DEFAULT '', phone TEXT DEFAULT '', address TEXT DEFAULT '', cep TEXT DEFAULT '', city TEXT DEFAULT '', district TEXT DEFAULT '', photo TEXT, status TEXT DEFAULT 'ativo', UNIQUE(provider_id,email));
  CREATE TABLE IF NOT EXISTS contracts(id INTEGER PRIMARY KEY, provider_id INTEGER NOT NULL, subscriber_id INTEGER NOT NULL, plan_id INTEGER NOT NULL, code TEXT UNIQUE NOT NULL, status TEXT DEFAULT 'ativo', started_at TEXT NOT NULL, due_day INTEGER DEFAULT 10, price_cents INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS invoices(id INTEGER PRIMARY KEY, provider_id INTEGER NOT NULL, subscriber_id INTEGER NOT NULL, contract_id INTEGER NOT NULL, code TEXT UNIQUE NOT NULL, reference TEXT NOT NULL, amount_cents INTEGER NOT NULL, paid_cents INTEGER DEFAULT 0, due_date TEXT NOT NULL, status TEXT DEFAULT 'aberta', barcode TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS payments(id INTEGER PRIMARY KEY, invoice_id INTEGER NOT NULL, amount_cents INTEGER NOT NULL, installments INTEGER DEFAULT 1, method TEXT NOT NULL, provider TEXT NOT NULL, status TEXT DEFAULT 'pendente', external_id TEXT, checkout_url TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE IF NOT EXISTS tickets(id INTEGER PRIMARY KEY, provider_id INTEGER NOT NULL, subscriber_id INTEGER NOT NULL, subject TEXT NOT NULL, category TEXT DEFAULT 'suporte', description TEXT NOT NULL, reply TEXT DEFAULT '', photo TEXT, status TEXT DEFAULT 'aberto', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE IF NOT EXISTS visits(id INTEGER PRIMARY KEY, provider_id INTEGER NOT NULL, subscriber_id INTEGER, lead_id INTEGER, kind TEXT NOT NULL, date TEXT NOT NULL, window TEXT DEFAULT 'manhã', status TEXT DEFAULT 'agendada', notes TEXT DEFAULT '');
  CREATE TABLE IF NOT EXISTS speedtests(id INTEGER PRIMARY KEY, subscriber_id INTEGER NOT NULL, down_mbps REAL NOT NULL, up_mbps REAL NOT NULL, ping_ms REAL NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE IF NOT EXISTS plan_changes(id INTEGER PRIMARY KEY, subscriber_id INTEGER NOT NULL, contract_id INTEGER NOT NULL, plan_id INTEGER NOT NULL, status TEXT DEFAULT 'solicitada', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE IF NOT EXISTS conversions(id INTEGER PRIMARY KEY, provider_id INTEGER, kind TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, user_id INTEGER, action TEXT NOT NULL, detail TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP);`);
  // Migração segura para bancos existentes sem coluna reply em tickets
  const cols = db.prepare('PRAGMA table_info(tickets)').all() as { name: string }[];
  if (!cols.some((c) => c.name === 'reply')) {
    db.exec("ALTER TABLE tickets ADD COLUMN reply TEXT DEFAULT ''");
  }
  return db;
}
export function audit(db: Db, userId: number | null, action: string, detail = ''): void {
  db.prepare('INSERT INTO audit(user_id,action,detail) VALUES(?,?,?)').run(userId, action, detail);
}
