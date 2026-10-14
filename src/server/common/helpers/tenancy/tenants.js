import { config } from '~/src/config/config.js'
import { createLogger } from '~/src/server/common/helpers/logging/logger.js'

const logger = createLogger()

/**
 * Used when no `TENANTS` are configured at all, and as the base every
 * configured tenant's overrides are merged onto.
 * @type {TenantConfig}
 */
const DEFAULT_TENANT = {
  serviceName: 'Submit a site for the local plan',
  phase: 'beta',
  feedbackEmail: 'feedback@example.gov.uk',
  logoFilename: '',
  logoAltText: 'Planhamshire District Council',
  brandColourPrimary: '#0c0c0c',
  brandColourSecondary: '',
  brandColourBackground: '',
  lpa: {
    name: 'Planhamshire District Council',
    email: 'planning@planhamshire.gov.uk',
    phone: '',
    openingHours: '',
    callCharges: '',
    // Set per tenant in TENANTS (lpa.boundaryCurie); empty leaves the maps
    // unbounded.
    boundaryCurie: ''
  },
  notify: {
    apiKey: '',
    applicationReceivedTemplateId: '',
    applicationReceivedLpaTemplateId: '',
    saveAndExitTemplateId: ''
  }
}

/**
 * @param {string} json
 * @returns {Record<string, Partial<TenantConfig>>}
 */
function parseTenantsJson(json) {
  if (!json || json === '{}') {
    return {}
  }

  try {
    const parsed = JSON.parse(json)
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      throw new Error('TENANTS must be a JSON object keyed by hostname')
    }
    return parsed
  } catch (error) {
    logger.error(
      error,
      'Failed to parse TENANTS config as JSON — falling back to the default tenant for every request'
    )
    return {}
  }
}

/**
 * @param {Partial<TenantConfig>} overrides
 * @returns {TenantConfig}
 */
function mergeTenant(overrides = {}) {
  return {
    ...DEFAULT_TENANT,
    ...overrides,
    lpa: { ...DEFAULT_TENANT.lpa, ...overrides.lpa },
    notify: { ...DEFAULT_TENANT.notify, ...overrides.notify }
  }
}

/**
 * @param {Record<string, Partial<TenantConfig>>} tenantsByHost
 * @returns {Map<string, TenantConfig>}
 */
function buildTenantsMap(tenantsByHost) {
  return new Map(
    Object.entries(tenantsByHost).map(([host, overrides]) => [
      host.toLowerCase(),
      mergeTenant(overrides)
    ])
  )
}

const tenantsByHost = buildTenantsMap(parseTenantsJson(config.get('tenants')))
const defaultTenantHost = config.get('defaultTenantHost')
const fallbackTenant = defaultTenantHost
  ? (tenantsByHost.get(defaultTenantHost.toLowerCase()) ?? mergeTenant())
  : mergeTenant()

/**
 * Resolve the tenant config for a request's Host header.
 *
 * When no `TENANTS` are configured at all (e.g. local dev without a
 * `tenants` env var, or the test suite, which doesn't load `.env`), the app
 * hasn't opted into multi-tenancy — every request gets the default tenant,
 * same as before this feature existed.
 *
 * Once at least one tenant IS configured, matching becomes strict: a missing
 * Host header (e.g. a malformed HTTP/1.0 request) still falls back to
 * `defaultTenantHost` (or built-in defaults), but a Host header that IS
 * present and doesn't match any configured tenant returns `null` — the
 * caller is expected to 404 rather than silently serve default branding to
 * an unrecognised subdomain.
 * @param {string | undefined} hostHeader - e.g. `request.headers.host`
 * @returns {TenantConfig | null}
 */
export function resolveTenant(hostHeader) {
  if (tenantsByHost.size === 0) {
    return fallbackTenant
  }

  const host = hostHeader?.split(':')[0]?.toLowerCase()
  if (!host) {
    return fallbackTenant
  }
  return tenantsByHost.get(host) ?? null
}

/**
 * @typedef {object} TenantConfig
 * @property {string} serviceName
 * @property {string} phase
 * @property {string} feedbackEmail
 * @property {string} logoFilename
 * @property {string} logoAltText
 * @property {string} brandColourPrimary
 * @property {string} brandColourSecondary
 * @property {string} brandColourBackground
 * @property {object} lpa
 * @property {string} lpa.name
 * @property {string} lpa.email
 * @property {string} lpa.phone
 * @property {string} lpa.openingHours
 * @property {string} lpa.callCharges
 * @property {string} lpa.boundaryCurie - planning.data.gov.uk CURIE of the
 * LPA's boundary, e.g. 'statistical-geography:E60000043'. The maps open on,
 * and can't be panned beyond, this area. Leave empty to not bound the maps.
 * @property {object} notify
 * @property {string} notify.apiKey
 * @property {string} notify.applicationReceivedTemplateId
 * @property {string} notify.applicationReceivedLpaTemplateId
 * @property {string} notify.saveAndExitTemplateId
 */
