import { defineConfig, devices } from '@playwright/test';

const port = 3300;
const url = `http://localhost:${port}`;
export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  timeout: 90000,
  expect: { timeout: 15000 },
  use: { baseURL: url, trace: 'retain-on-failure', launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } },
  projects: [
    { name: 'Mobile Chrome', use: { ...devices['Pixel 7'] } },
    { name: 'Desktop Chrome', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: { command: `npm run dev -- --port ${port}`, url, env: { APP_ORIGIN: url, NEXT_DIST_DIR: '.next-e2e' }, reuseExistingServer: false, timeout: 120000 },
});
