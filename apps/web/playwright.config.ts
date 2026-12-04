import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  timeout: 180_000,
  use: { baseURL: 'http://localhost:3100', ...devices['Pixel 7'] },
  webServer: [
    { command: 'pnpm start', url: 'http://localhost:3100', reuseExistingServer: true },
    {
      // 테스트에서는 시간 초과·끊김 판정을 짧게 둔다
      command: 'pnpm exec wrangler dev --port 8787 --var TURN_MS:6000 --var AWAY_MS:3000',
      cwd: '../room',
      url: 'http://localhost:8787/wallet?pid=00000000-0000-4000-8000-000000000000',
      reuseExistingServer: true,
      timeout: 120_000,
    },
  ],
})
