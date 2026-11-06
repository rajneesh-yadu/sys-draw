import { defineConfig, devices } from '@playwright/test';

const PORT = 4174;

/** Smoke tests through the host (same origin for every app). SysDraw's own e2e suite runs standalone. */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: `http://localhost:${PORT}`, trace: 'on-first-retry' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `pnpm build && pnpm preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/sysdraw`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
