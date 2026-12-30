import { defineConfig, devices } from '@playwright/test'

const baseURL = process.env.E2E_URL ?? 'http://localhost:3100'
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 3,
  timeout: 45_000,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL, locale: 'id-ID', timezoneId: 'Asia/Jakarta', trace: 'retain-on-failure',
    // Lokal memakai Chrome yang sudah terpasang, CI memakai Chromium dari Playwright.
    channel: process.env.CI ? undefined : 'chrome',
  },
  projects: [
    { name: 'hp', use: { ...devices['Pixel 7'], channel: process.env.CI ? undefined : 'chrome' } },
  ],
  webServer: process.env.E2E_URL ? undefined : {
    command: 'npm run build && npx next start -p 3100', url: `${baseURL}/api/health`, timeout: 180_000, reuseExistingServer: !process.env.CI,
    env: { APP_ORIGIN: baseURL },
  },
})
