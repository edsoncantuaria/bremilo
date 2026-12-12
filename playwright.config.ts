import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'e2e', timeout: 60_000, workers: 1,
  use: { baseURL: 'http://127.0.0.1:8791' },
  webServer: {
    command: 'rm -f /tmp/zelink-e2e.db* && npm run build && PORT=8791 DATABASE_PATH=/tmp/zelink-e2e.db SEED_DEMO=1 PAYMENT_PROVIDER=pix PIX_PROVIDER_URL=http://127.0.0.1:8791/api/test-double/pix PIX_PROVIDER_KEY=test-double npx tsx server/index.ts',
    url: 'http://127.0.0.1:8791/health', reuseExistingServer: false, timeout: 180_000,
  },
});
