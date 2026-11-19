import { defineConfig, devices } from '@playwright/test'

import {
  MOCK_SERVER_URL,
  NOTIFY_API_KEY,
  NOTIFY_TEMPLATES
} from './e2e/mocks/settings.js'
import {
  MONGO_COLLECTION,
  MONGO_DB,
  MONGO_URI
} from './e2e/test-support/database.js'
import {
  BASE_URL,
  DEV_AUTH_STATE,
  LOCAL_APP_PORT,
  LOCAL_APP_URL,
  isRemote
} from './e2e/test-support/target.js'

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
// import dotenv from 'dotenv';
// import path from 'path';
// dotenv.config({ path: path.resolve(__dirname, '.env') });

// Locally the app uses port 3100 instead of 3000, so the e2e tests and the
// dev server can run at the same time (see e2e/test-support/target.js).
// Set E2E_BASE_URL to run against a deployed environment instead.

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
    baseURL: BASE_URL,

    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: 'on-first-retry',

    /* Save a screenshot when a test fails, so CI failures are easier to understand */
    screenshot: 'only-on-failure'
  },

  /* Configure projects for major browsers */
  projects: [
    // On each environment we must login first
    ...(isRemote
      ? [{ name: 'dev-auth', testMatch: /dev-auth\.setup\.js/ }]
      : []),
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(isRemote ? { storageState: DEV_AUTH_STATE } : {})
      },
      dependencies: isRemote ? ['dev-auth'] : []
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

  /* Start the mock server and the app before running the tests (local only) */
  webServer: isRemote
    ? undefined
    : [
        {
          // Fake external services (see e2e/mocks/README.md)
          command: 'node e2e/mocks/server.js',
          url: `${MOCK_SERVER_URL}/health`,
          reuseExistingServer: !process.env.CI
        },
        {
          command: 'npm run build:server && node .',
          url: `${LOCAL_APP_URL}/health`,
          reuseExistingServer: !process.env.CI,
          env: {
            PORT: String(LOCAL_APP_PORT),
            DEV_AUTH_ENABLED: 'false',
            TENANTS: JSON.stringify(E2E_TENANTS),
            DEFAULT_TENANT_HOST: '',
            // Use the local test database (see e2e/test-support/database.js)
            MONGO_URI,
            MONGO_DB,
            MONGO_COLLECTION,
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
