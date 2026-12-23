import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';

// Браузерні тести самі піднімають усе потрібне:
//  - тестовий бекенд на порту 5055 з окремою базою «<DB_NAME>_test» (scripts/test-server.js у репозиторії бекенду);
//  - зібраний фронтенд на порту 4174.
// Звичайні npm run dev (5000 і 5173) можуть працювати паралельно.
const root = dirname(fileURLToPath(import.meta.url));

// Папка бекенду: E2E_BACKEND_DIR або сусідня папка з однією з цих назв
const candidates = [process.env.E2E_BACKEND_DIR, '../Promo_BackEnd', '../deals_BackEnd'].filter(Boolean);
const backendDir = candidates.map((dir) => resolve(root, dir)).find((dir) => existsSync(resolve(dir, 'scripts/test-server.js')));
if (!backendDir) {
  throw new Error(
    `Не знайдено бекенд із scripts/test-server.js. Шукав тут: ${candidates.join(', ')}.\n` +
      'Вкажіть шлях до папки бекенду у змінній E2E_BACKEND_DIR.'
  );
}

export default defineConfig({
  testDir: './e2e',
  // Тести користуються однією базою, тому йдуть по черзі
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  timeout: 45_000,
  expect: { timeout: 8_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:4174',
    // Встановлений у системі Chrome; для Edge: E2E_BROWSER=msedge
    channel: process.env.E2E_BROWSER || 'chrome',
    locale: 'uk-UA',
    timezoneId: 'Europe/Kyiv',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },
  webServer: [
    {
      command: 'node scripts/test-server.js',
      cwd: backendDir,
      url: 'http://127.0.0.1:5056/mail',
      reuseExistingServer: false,
      timeout: 60_000
    },
    {
      command: 'npx vite build --outDir dist-e2e --emptyOutDir && npx vite preview --outDir dist-e2e --port 4174 --strictPort',
      url: 'http://localhost:4174',
      env: { VITE_API_URL: 'http://localhost:5055' },
      reuseExistingServer: false,
      timeout: 120_000
    }
  ]
});
