import { defineConfig, devices } from '@playwright/test'
const port = Number(process.env.PW_PORT ?? 4632)
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 4,
  use: { baseURL: `http://127.0.0.1:${port}` },
  webServer: { command: `npx vite preview --host 127.0.0.1 --port ${port} --strictPort --bypass-lock`, port, reuseExistingServer: false },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'iphone', use: { ...devices['iPhone 14'] } },
  ],
})
