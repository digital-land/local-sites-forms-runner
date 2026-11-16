// Where the e2e tests run.
// Set E2E_BASE_URL to run against a deployed environment (Dev/Staging).
// Leave it empty to start the app and the mock server locally.

export const LOCAL_APP_PORT = 3100
export const LOCAL_APP_URL = `http://localhost:${LOCAL_APP_PORT}`

export const REMOTE_BASE_URL = process.env.E2E_BASE_URL ?? ''
export const isRemote = REMOTE_BASE_URL !== ''

export const BASE_URL = isRemote ? REMOTE_BASE_URL : LOCAL_APP_URL
// Saved login session for the Dev password page (see e2e/dev-auth.setup.js)
export const DEV_AUTH_STATE = 'playwright/.auth/dev.json'
export const LOCAL_ONLY =
  'Needs the local mock server or test database, so it only runs locally'
