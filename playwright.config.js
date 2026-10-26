import { defineConfig, devices } from '@playwright/test'

import {
  MOCK_SERVER_URL,
  NOTIFY_API_KEY,
  NOTIFY_TEMPLATES
} from './e2e/mocks/settings.js'

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
// import dotenv from 'dotenv';
// import path from 'path';
// dotenv.config({ path: path.resolve(__dirname, '.env') });

// Use a different port from the app's dev server (3000) so the e2e tests and the
// server can run at the same time.
const APP_PORT = 3100
const APP_URL = `http://localhost:${APP_PORT}`

// Council settings for the e2e tests. Only the email settings are configured all
// other values (name, logo, colours) fall back to the default settings.
const E2E_TENANTS = {
  localhost: {
    notify: {
      apiKey: NOTIFY_API_KEY,
      applicationReceivedTemplateId: NOTIFY_TEMPLATES.applicationReceived,
      applicationReceivedLpaTemplateId: NOTIFY_TEMPLATES.applicationReceivedLpa,
      saveAndExitTemplateId: NOTIFY_TEMPLATES.saveAndExit
    }
  }
}

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: './e2e',
  /* Run tests in files in parallel */
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,
  /* Opt out of parallel tests on CI. */
  workers: process.env.CI ? 2 : undefined,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'html',
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Base URL to use in actions like `await page.goto('')`. */
    baseURL: APP_URL,

    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: 'on-first-retry'
  },

  /* Configure projects for major browsers */
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] }
    }

    /* Test against mobile viewports. */
    // {
    //   name: 'Mobile Chrome',
    //   use: { ...devices['Pixel 5'] },
    // },
    // {
    //   name: 'Mobile Safari',
    //   use: { ...devices['iPhone 12'] },
    // },

    /* Test against branded browsers. */
    // {
    //   name: 'Microsoft Edge',
    //   use: { ...devices['Desktop Edge'], channel: 'msedge' },
    // },
    // {
    //   name: 'Google Chrome',
    //   use: { ...devices['Desktop Chrome'], channel: 'chrome' },
    // },
  ],

  /* Start the mock server and the app before running the tests */
  webServer: [
    {
      // Fake external services (see e2e/mocks/README.md)
      command: 'node e2e/mocks/server.js',
      url: `${MOCK_SERVER_URL}/health`,
      reuseExistingServer: !process.env.CI
    },
    {
      command: 'npm run build:server && node .',
      url: `${APP_URL}/health`,
      reuseExistingServer: !process.env.CI,
      env: {
        PORT: String(APP_PORT),
        DEV_AUTH_ENABLED: 'false',
        TENANTS: JSON.stringify(E2E_TENANTS),
        DEFAULT_TENANT_HOST: '',
        // Use a local test MongoDB/database so e2e submissions never touch shared data.
        // Start it locally with: `docker compose up -d mongodb` (CI starts it automatically).
        MONGO_URI: 'mongodb://127.0.0.1:27017',
        MONGO_DB: 'local-sites-e2e',
        // Use the mock server instead of the real services
        ORDNANCE_SURVEY_API_URL: `${MOCK_SERVER_URL}/os-places`,
        PLANNING_DATA_ENTITY_URL: `${MOCK_SERVER_URL}/planning-data/entity.geojson`,
        NOTIFY_API_URL: `${MOCK_SERVER_URL}/notify`,
        // Fake OS API keys, so nothing can use a real OS account by mistake
        ORDNANCE_SURVEY_API_KEY: 'e2e-fake-os-key',
        ORDNANCE_SURVEY_API_SECRET: 'e2e-fake-os-secret'
      }
    }
  ]
})
