import { defineConfig, devices } from '@playwright/test'

const PORT = 3210

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
    trace: 'retain-on-failure',
    // Set CHROME_PATH to use a browser that is already installed.
    launchOptions: { executablePath: process.env.CHROME_PATH || undefined },
  },
  projects: [{ name: 'phone', use: { ...devices['Pixel 7'] } }],
  webServer: {
    command: `npx next build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    timeout: 120_000,
    env: { DATABASE_PATH: `test-results/e2e-${process.pid}.db`, NEXT_DIST_DIR: '.next/e2e' },
  },
})
