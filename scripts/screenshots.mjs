import { spawn } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { chromium } from '@playwright/test';

const port = Number(process.env.SHOT_PORT) || 8792;
const dbPath = '/tmp/bremilo-shots.db';
for (const suffix of ['', '-wal', '-shm']) rmSync(`${dbPath}${suffix}`, { force: true });
const server = spawn('npx', ['tsx', 'server/index.ts'], {
  env: { ...process.env, PORT: String(port), DATABASE_PATH: dbPath, SEED_DEMO: '1' },
  stdio: 'ignore', detached: true,
});
const wait = async () => {
  for (let i = 0; i < 60; i++) {
    try { const res = await fetch(`http://127.0.0.1:${port}/health`); if (res.ok) return; } catch { /* sobe ainda */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('servidor não subiu para as capturas');
};
await wait();
mkdirSync('capturas-depois', { recursive: true });
mkdirSync('docs/assets', { recursive: true });
const browser = await chromium.launch();
async function shot(name, width, setup, full = false) {
  const page = await browser.newPage({ viewport: { width, height: width > 800 ? 900 : 844 } });
  await setup(page);
  await page.waitForTimeout(1100);
  await page.screenshot({ path: `capturas-depois/${name}.png`, fullPage: full });
  if (name === 'landing-inicial-1440' || name === 'sistema-1440') await page.screenshot({ path: `docs/assets/${name}.png` });
  await page.close();
}
async function login(page, email, password) {
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.getByRole('button', { name: /Área do assinante|Entrar/ }).first().click();
  await page.getByRole('heading', { name: 'Entrar' }).waitFor();
  await page.getByLabel('E-mail', { exact: true }).fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.waitForTimeout(900);
}
const admin = (page) => login(page, 'admin@bremilo.example', 'bremilo-admin-2026');
const sub = (page) => login(page, 'carlos@exemplo.com', 'bremilo-assinante-2026');

await shot('landing-inicial-1440', 1440, async (page) => { await page.goto(`http://127.0.0.1:${port}/`); await page.waitForTimeout(600); });
await shot('landing-390', 390, async (page) => { await page.goto(`http://127.0.0.1:${port}/`); await page.waitForTimeout(600); });
await shot('sistema-1440', 1440, admin);
await shot('sistema-390', 390, admin);
await shot('rede-1440', 1440, async (page) => { await admin(page); await page.getByRole('button', { name: 'Rede', exact: true }).click(); });
await shot('planos-1440', 1440, async (page) => { await admin(page); await page.getByRole('button', { name: 'Planos', exact: true }).click(); });
await shot('assinante-1440', 1440, async (page) => { await admin(page); await page.getByRole('button', { name: 'Assinantes', exact: true }).click(); });
await shot('fatura-1440', 1440, async (page) => { await admin(page); await page.getByRole('button', { name: 'Cobrança', exact: true }).click(); });
await shot('suporte-1440', 1440, async (page) => { await admin(page); await page.getByRole('button', { name: 'Suporte', exact: true }).click(); });
await shot('relatorio-1440', 1440, async (page) => { await admin(page); await page.getByRole('button', { name: 'Relatórios', exact: true }).click(); });
await shot('login-1440', 1440, async (page) => { await page.goto(`http://127.0.0.1:${port}/`); await page.getByRole('button', { name: /Área do assinante|Entrar/ }).first().click(); await page.getByRole('heading', { name: 'Entrar' }).waitFor(); });
await shot('area-assinante-390', 390, async (page) => { await sub(page); await page.getByRole('button', { name: 'Faturas', exact: true }).click(); });
await shot('mobile-390', 390, async (page) => { await page.goto(`http://127.0.0.1:${port}/`); await page.waitForTimeout(600); });

await browser.close();
try { process.kill(-server.pid, 'SIGTERM'); } catch { server.kill('SIGTERM'); }
process.stdout.write('capturas gravadas em capturas-depois/ e docs/assets/\n');
