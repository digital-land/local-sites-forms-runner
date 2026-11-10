import fetchMock from 'jest-fetch-mock'

// Keep the test environment deterministic regardless of the ambient shell /
// .env (e.g. direnv, or @defra/forms-engine-plugin's own `import
// 'dotenv/config'`, which loads the project's real .env into every test
// process) — the dev-environment password gate must be off so integration
// tests can reach the app routes.
process.env.DEV_AUTH_ENABLED = 'false'

// Likewise, tests should exercise the single-default-tenant fallback, not
// whatever tenants happen to be configured in the developer's local .env —
// server.inject() requests don't send a Host header matching a real tenant,
// so a populated TENANTS would 404 every route (see
// src/server/common/helpers/tenancy/tenants.js). Assigning (not deleting)
// matters: dotenv only fills in vars that are unset, so a deleted var would
// just get refilled from .env on the next import.
process.env.TENANTS = '{}'
process.env.DEFAULT_TENANT_HOST = ''

process.env.ENABLE_PLANNING_API = 'true'

global.fetch = fetchMock
