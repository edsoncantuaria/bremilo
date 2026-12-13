import { defineConfig } from '@playwright/test';
const port = process.env['E2E_PORT'] || '8791';
export default defineConfig({
  testDir: 'e2e', timeout: 60_000, workers: 1,
  use: { baseURL: `http://127.0.0.1:${port}` },
  webServer: {
    command: `rm -f /tmp/zelink-e2e.db* && NG_CLI_ANALYTICS=false npm run build && PORT=${port} DATABASE_PATH=/tmp/zelink-e2e.db SEED_DEMO=1 PAYMENT_PROVIDER=pix PIX_PROVIDER_URL=http://127.0.0.1:${port}/api/test-double/pix PIX_PROVIDER_KEY=test-double npx tsx server/index.ts`,
    url: `http://127.0.0.1:${port}/health`, reuseExistingServer: false, timeout: 180_000,
  },
});
