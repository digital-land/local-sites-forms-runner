import fetchMock from 'jest-fetch-mock'

// Keep the test environment deterministic regardless of the ambient shell /
// .env (e.g. direnv) — the dev-environment password gate must be off so
// integration tests can reach the app routes.
process.env.DEV_AUTH_ENABLED = 'false'

global.fetch = fetchMock
