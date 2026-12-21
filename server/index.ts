import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { readFileSync, existsSync } from 'node:fs';
import { openDb } from './db.js';
import { createApp } from './app.js';
import { seedDemo } from './seed.js';

const db = openDb();
if (process.env.SEED_DEMO === '1') seedDemo(db);
const app = createApp(db);
app.use('/*', serveStatic({ root: './dist/bremilo/browser' }));
app.get('*', (c) => {
  const index = 'dist/bremilo/browser/index.html';
  if (existsSync(index)) return c.html(readFileSync(index, 'utf8'));
  return c.text('Bremilo: rode npm run build antes de npm start.', 503);
});
const port = Number(process.env.PORT || 8787);
serve({ fetch: app.fetch, port }, () => {
  process.stdout.write(`Bremilo em http://localhost:${port}\n`);
});
