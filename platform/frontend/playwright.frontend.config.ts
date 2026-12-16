import { defineConfig, devices } from '@playwright/test'
import { testBackend } from './e2e/testBackend'
const port = Number(process.env.GEOVR_DEMO_TEST_PORT || 5176)
const apiPort = Number(process.env.GEOVR_DEMO_API_PORT || 8092)
export default defineConfig({
  testDir: './e2e', testMatch: ['**/demo.spec.ts', '**/methods.spec.ts', '**/geography.spec.ts', '**/onboarding.spec.ts', '**/learning.spec.ts', '**/story.spec.ts', '**/inline.spec.ts', '**/companion.spec.ts', '**/ai-settings.spec.ts', '**/guide-history.spec.ts'], outputDir: 'test-results/frontend', workers: 1, timeout: 90000,
  expect: { timeout: 10000 }, reporter: [['list'], ['html', { outputFolder: 'playwright-report/frontend', open: 'never' }]],
  use: { baseURL: `http://127.0.0.1:${port}`, channel: process.env.PLAYWRIGHT_CHANNEL, screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop-demo', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 } } },
    { name: 'mobile-demo', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
  ],
  webServer: [testBackend(apiPort, port), {
    command: `node node_modules/vite/bin/vite.js --host 127.0.0.1 --port ${port} --strictPort`,
    env: { GEOVR_API_URL: `http://127.0.0.1:${apiPort}` },
    url: `http://127.0.0.1:${port}/login`, reuseExistingServer: false,
  }],
})
