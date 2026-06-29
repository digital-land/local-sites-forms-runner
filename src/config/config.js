import convict from 'convict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadSecretsFromManager } from '../config/secrets-manager.js'
const dirname = path.dirname(fileURLToPath(import.meta.url))

const fourHoursMs = 14400000
const oneWeekMs = 604800000

const isProduction = process.env.NODE_ENV === 'production'
const isTest = process.env.NODE_ENV === 'test'
const isDevelopment = process.env.NODE_ENV === 'development'

// Load secrets from AWS
if (process.env.NODE_ENV === 'production' && process.env.AWS_SECRETS_NAME) {
  await loadSecretsFromManager('/local-sites-app/dev/')
}

// Allow an array config value to be supplied via env var as a comma-separated string.
convict.addFormat({
  name: 'comma-separated-array',
  validate(val) {
    if (!Array.isArray(val)) {
      throw new Error('must be an array')
    }
  },
  coerce(val) {
    return typeof val === 'string'
      ? val
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
      : val
  }
})

// Planning constraint datasets queried from planning.data.gov.uk for a site.
// Maintained by the team; override per environment via PLANNING_DATA_DATASETS.
const planningDataDatasets = [
  'special-area-of-conservation',
  'special-protection-area',
  'site-of-special-scientific-interest',
  'national-nature-reserve',
  'scheduled-monument',
  'ancient-woodland',
  'public-safety-zone-around-airport',
  'flood-risk-zone',
  'ramsar',
  'world-heritage-site',
  'coastal-change-management-area',
  'park-and-garden',
  'battlefield'
]

export const config = convict({
  serviceVersion: {
    doc: 'The service version, this variable is injected into your docker container in CDP environments',
    format: String,
    nullable: true,
    default: null,
    env: 'SERVICE_VERSION'
  },
  env: {
    doc: 'The application environment.',
    format: ['production', 'development', 'test'],
    default: 'development',
    env: 'NODE_ENV'
  },
  port: {
    doc: 'The port to bind.',
    format: 'port',
    default: 3000,
    env: 'PORT'
  },
  staticCacheTimeout: {
    doc: 'Static cache timeout in milliseconds',
    format: Number,
    default: oneWeekMs,
    env: 'STATIC_CACHE_TIMEOUT'
  },
  serviceName: {
    doc: 'Applications Service Name',
    format: String,
    default: 'Local Sites'
  },
  root: {
    doc: 'Project root',
    format: String,
    default: path.resolve(dirname, '../..')
  },
  assetPath: {
    doc: 'Asset path',
    format: String,
    default: '/public',
    env: 'ASSET_PATH'
  },
  isProduction: {
    doc: 'If this application running in the production environment',
    format: Boolean,
    default: isProduction
  },
  isDevelopment: {
    doc: 'If this application running in the development environment',
    format: Boolean,
    default: isDevelopment
  },
  isTest: {
    doc: 'If this application running in the test environment',
    format: Boolean,
    default: isTest
  },
  log: {
    enabled: {
      doc: 'Is logging enabled',
      format: Boolean,
      default: process.env.NODE_ENV !== 'test',
      env: 'LOG_ENABLED'
    },
    level: {
      doc: 'Logging level',
      format: ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'],
      default: 'info',
      env: 'LOG_LEVEL'
    },
    format: {
      doc: 'Format to output logs in.',
      format: ['ecs', 'pino-pretty'],
      default: isProduction ? 'ecs' : 'pino-pretty',
      env: 'LOG_FORMAT'
    },
    redact: {
      doc: 'Log paths to redact',
      format: Array,
      default: isProduction
        ? ['req.headers.authorization', 'req.headers.cookie', 'res.headers']
        : []
    }
  },
  httpProxy: /** @type {SchemaObj<string | null>} */ ({
    doc: 'HTTP Proxy',
    format: String,
    nullable: true,
    default: null,
    env: 'HTTP_PROXY'
  }),
  isSecureContextEnabled: {
    doc: 'Enable Secure Context',
    format: Boolean,
    default: isProduction,
    env: 'ENABLE_SECURE_CONTEXT'
  },
  isMetricsEnabled: {
    doc: 'Enable metrics reporting',
    format: Boolean,
    default: isProduction,
    env: 'ENABLE_METRICS'
  },
  ordnanceSurveyApiUrl: {
    doc: 'Ordnance Survey Places API base URL',
    format: String,
    default: 'https://api.os.uk/search/places/v1',
    env: 'ORDNANCE_SURVEY_API_URL'
  },
  ordnanceSurveyApiKey: {
    doc: 'ordnanceSurveyApiKey',
    format: String,
    default: 'ORDNANCE_SURVEY_API_KEY',
    env: 'ORDNANCE_SURVEY_API_KEY'
  },
  ordnanceSurveyApiSecret: {
    doc: 'ordnanceSurveyApiSecret',
    format: String,
    default: 'ORDNANCE_SURVEY_API_SECRET',
    env: 'ORDNANCE_SURVEY_API_SECRET'
  },
  lpa: {
    name: {
      doc: 'Local Planning Authority name',
      format: String,
      default: '',
      env: 'NOTIFY_SITE_SUBMISSION_LPA_NAME'
    },
    phone: {
      doc: 'Local Planning Authority contact number',
      format: String,
      default: '',
      env: 'NOTIFY_SITE_SUBMISSION_LPA_PHONE_NUMBER'
    },
    openingHours: {
      doc: 'Local Planning Authority opening hours',
      format: String,
      default: '',
      env: 'NOTIFY_SITE_SUBMISSION_LPA_OPENING_HOURS'
    },
    callCharges: {
      doc: 'Local Planning Authority calling charges',
      format: String,
      default: '',
      env: 'NOTIFY_SITE_SUBMISSION_LPA_CALL_CHARGES'
    }
  },
  session: {
    cache: {
      engine: {
        doc: 'backend cache is written to',
        format: ['redis', 'memory'],
        default: isProduction ? 'redis' : 'memory',
        env: 'SESSION_CACHE_ENGINE'
      },
      name: {
        doc: 'server side session cache name',
        format: String,
        default: 'session',
        env: 'SESSION_CACHE_NAME'
      },
      ttl: {
        doc: 'server side session cache ttl',
        format: Number,
        default: fourHoursMs,
        env: 'SESSION_CACHE_TTL'
      }
    },
    cookie: {
      ttl: {
        doc: 'Session cookie ttl',
        format: Number,
        default: fourHoursMs,
        env: 'SESSION_COOKIE_TTL'
      },
      password: {
        doc: 'session cookie password',
        format: String,
        default: 'the-password-must-be-at-least-32-characters-long',
        env: 'SESSION_COOKIE_PASSWORD',
        sensitive: true
      },
      secure: {
        doc: 'set secure flag on cookie',
        format: Boolean,
        default: isProduction,
        env: 'SESSION_COOKIE_SECURE'
      }
    }
  },
  redis: /** @type {Schema<RedisConfig>} */ ({
    host: {
      doc: 'Redis cache host',
      format: String,
      default: '127.0.0.1',
      env: 'REDIS_HOST'
    },
    username: {
      doc: 'Redis cache username',
      format: String,
      default: '',
      env: 'REDIS_USERNAME'
    },
    password: {
      doc: 'Redis cache password',
      format: '*',
      default: '',
      sensitive: true,
      env: 'REDIS_PASSWORD'
    },
    keyPrefix: {
      doc: 'Redis cache key prefix name used to isolate the cached results across multiple clients',
      format: String,
      default: 'Local Sites:',
      env: 'REDIS_KEY_PREFIX'
    },
    useSingleInstanceCache: {
      doc: 'Connect to a single instance of redis instead of a cluster.',
      format: Boolean,
      default: !isProduction,
      env: 'USE_SINGLE_INSTANCE_CACHE'
    },
    useTLS: {
      doc: 'Connect to redis using TLS',
      format: Boolean,
      default: isProduction,
      env: 'REDIS_TLS'
    }
  }),
  nunjucks: {
    watch: {
      doc: 'Reload templates when they are changed.',
      format: Boolean,
      default: isDevelopment
    },
    noCache: {
      doc: 'Use a cache and recompile templates each time',
      format: Boolean,
      default: isDevelopment
    }
  },
  tracing: {
    header: {
      doc: 'Which header to track',
      format: String,
      default: 'x-cdp-request-id',
      env: 'TRACING_HEADER'
    }
  },
  phase: {
    doc: 'The current phase of the application.',
    format: String,
    default: 'alpha',
    env: 'PHASE'
  },
  feedbackEmail: {
    doc: 'Email address used for the phase banner feedback link.',
    format: String,
    default: 'feedback@example.gov.uk',
    env: 'FEEDBACK_EMAIL'
  },
  saveAndExit: {
    expiryDays: {
      doc: 'Number of days a save-and-exit link remains valid',
      format: Number,
      default: 28,
      env: 'SAVE_AND_EXIT_EXPIRY_DAYS'
    },
    maxInvalidAttempts: {
      doc: 'Max failed security answer attempts before lockout',
      format: Number,
      default: 5,
      env: 'SAVE_AND_EXIT_MAX_INVALID_ATTEMPTS'
    }
  },
  notify: {
    localSites: {
      apiKey: {
        doc: 'API key for sending emails to site submitters',
        format: String,
        default: '',
        env: 'NOTIFY_API_KEY'
      },
      applicationReceivedTemplateId: {
        doc: 'Notify template id for sending emails to site submitters',
        format: String,
        default: '',
        env: 'NOTIFY_SITE_SUBMISSION_TEMPLATE_ID'
      },
      applicationReceivedLpaTemplateId: {
        doc: 'Notify template id for sending emails to LPA',
        format: String,
        default: '',
        env: 'NOTIFY_SITE_SUBMISSION_LPA_TEMPLATE_ID'
      },
      saveAndExitTemplateId: {
        doc: 'GOV.UK Notify template ID for save-and-exit magic link email',
        format: String,
        default: '',
        env: 'NOTIFY_SAVE_AND_EXIT_TEMPLATE_ID'
      }
    }
  },
  mongo: {
    uri: {
      doc: 'MongoDB connection URI',
      format: String,
      nullable: true,
      default:
        'mongodb+srv://<username>:<password>@hostname/?appName=local-sites',
      env: 'MONGO_URI'
    },
    db: {
      doc: 'MongoDB database name',
      format: String,
      default: 'local-sites',
      env: 'MONGO_DB'
    },
    collection: {
      doc: 'MongoDB collection used for final submissions',
      format: String,
      default: 'sites',
      env: 'MONGO_COLLECTION'
    },
    saveAndExitCollection: {
      doc: 'MongoDB collection used for save-and-exit drafts',
      format: String,
      default: 'save_and_exit',
      env: 'MONGO_SAVE_AND_EXIT_COLLECTION'
    }
  },
  devAuth: {
    enabled: {
      doc: 'Enable password protection for the dev environment',
      format: Boolean,
      default: false,
      env: 'DEV_AUTH_ENABLED'
    },
    password: {
      doc: 'Password to access the dev environment',
      format: String,
      default: '',
      env: 'DEV_AUTH_PASSWORD',
      sensitive: true
    }
  },
  planningData: {
    entityUrl: {
      doc: 'planning.data.gov.uk entity endpoint (GeoJSON) used to look up site constraints',
      format: String,
      default: 'https://www.planning.data.gov.uk/entity.geojson',
      env: 'PLANNING_DATA_ENTITY_URL'
    },
    datasets: {
      doc: 'Constraint datasets queried for a site, as a comma-separated list',
      format: 'comma-separated-array',
      default: planningDataDatasets,
      env: 'PLANNING_DATA_DATASETS'
    }
  }
})

config.validate({ allowed: 'strict' })

/**
 * @import { Schema, SchemaObj } from 'convict'
 * @import { RedisConfig } from '~/src/server/common/helpers/redis-client.js'
 */
