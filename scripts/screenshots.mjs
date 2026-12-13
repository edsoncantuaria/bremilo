import { spawn } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { chromium } from '@playwright/test';

const port = Number(process.env.SHOT_PORT) || 8792;
const dbPath = '/tmp/zelink-shots.db';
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
mkdirSync('capturas', { recursive: true });
mkdirSync('docs/assets', { recursive: true });
const browser = await chromium.launch();
async function shot(name, width, setup) {
  const page = await browser.newPage({ viewport: { width, height: width > 800 ? 900 : 844 } });
  await setup(page);
  await page.waitForTimeout(1100);
  await page.screenshot({ path: `capturas/${name}-${width}.png` });
  if (width === 1440 || name === 'landing') await page.screenshot({ path: `docs/assets/${name}-${width}.png` });
  await page.close();
}
const site = async (page) => { await page.goto(`http://127.0.0.1:${port}/`); await page.getByPlaceholder(/CEP, ex/).fill('24230-010'); };
const plans = async (page) => { await page.goto(`http://127.0.0.1:${port}/#planos`); await page.waitForTimeout(800); await page.evaluate(() => document.getElementById('planos')?.scrollIntoView()); };
async function login(page, email, password) {
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.getByRole('button', { name: 'Área do assinante' }).first().click();
  await page.getByRole('heading', { name: 'Entrar' }).waitFor();
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.waitForTimeout(800);
}
for (const width of [1440, 390]) {
  await shot('landing', width, site);
  await shot('planos', width, plans);
  await shot('admin-mapa', width, (page) => login(page, 'admin@zelink.example', 'zelink-admin-2026'));
  await shot('assinante', width, async (page) => {
    await login(page, 'carlos@exemplo.com', 'zelink-assinante-2026');
    await page.getByRole('button', { name: 'Faturas', exact: true }).click();
  });
}
await browser.close();
try { process.kill(-server.pid, 'SIGTERM'); } catch { server.kill(); }
process.stdout.write('capturas gravadas em capturas/ e docs/assets/\n');
