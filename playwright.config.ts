import { defineConfig } from '@playwright/test'
const published = process.env.PAGES_URL
const baseURL = published ?? 'http://127.0.0.1:4173' + (process.env.SITE_BASE ?? '/network-ai/')
export default defineConfig({
  testDir: 'tests/e2e',
  use: { baseURL, trace: 'retain-on-failure' },
  webServer: published
    ? undefined
    : {
        command: 'npm run preview -- --host 127.0.0.1 --strictPort',
        url: baseURL,
        reuseExistingServer: false,
      },
  projects: [
    { name: 'escritorio', use: { viewport: { width: 1440, height: 960 } } },
    {
      name: 'móvil',
      use: {
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        reducedMotion: 'reduce',
      },
    },
  ],
})
