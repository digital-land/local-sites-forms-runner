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
  await loadSecretsFromManager(process.env.AWS_SECRETS_NAME)
}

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
  host: {
    doc: 'Host to bind to',
    format: String,
    default: '0.0.0.0',
    env: 'HOST'
  },
  staticCacheTimeout: {
    doc: 'Static cache timeout in milliseconds',
    format: Number,
    // `no-cache`: the browser revalidates with the ETag and gets a 304.
    default: isProduction ? oneWeekMs : 0,
    env: 'STATIC_CACHE_TIMEOUT'
  },
  exportLinkLifetimeMs: {
    doc: 'CSV export link lifetime in milliseconds',
    format: Number,
    default: 24 * 60 * 60 * 1000,
    env: 'EXPORT_LINK_LIFETIME_MS'
  },
  serviceName: {
    doc: 'Applications Service Name',
    format: String,
    default: 'Submit a site for the local plan'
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
    requestMode: {
      doc: 'Request logging detail level',
      format: ['full', 'compact'],
      default: 'full',
      env: 'LOG_REQUEST_MODE'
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
  notifyApiUrl: /** @type {SchemaObj<string | null>} */ ({
    doc: 'GOV.UK Notify API address. Leave empty to use the real Notify. The e2e tests set it to the mock server.',
    format: String,
    nullable: true,
    default: null,
    env: 'NOTIFY_API_URL'
  }),
  tenants: {
    doc: 'JSON object mapping request Host header values to tenant-specific styling, service identity, and email configuration (see src/server/common/helpers/tenancy/tenants.js). Loaded from AWS Secrets Manager in production.',
    format: String,
    default: '{}',
    env: 'TENANTS',
    sensitive: true
  },
  defaultTenantHost: /** @type {SchemaObj<string | null>} */ ({
    doc: 'Host key in `tenants` used when the request Host header does not match any configured tenant.',
    format: String,
    nullable: true,
    default: null,
    env: 'DEFAULT_TENANT_HOST'
  }),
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
    },
    tlsCaFile: {
      doc: 'Path to a CA bundle file for validating the MongoDB server TLS certificate. Required for AWS DocumentDB (which uses AWS-issued certs, not a public CA); leave unset for MongoDB Atlas or a local/unencrypted MongoDB.',
      format: String,
      nullable: true,
      default: null,
      env: 'MONGO_TLS_CA_FILE'
    }
  },
  postgres: {
    host: {
      doc: 'PostgreSQL host for the admin screens',
      format: String,
      default: 'localhost',
      env: 'POSTGRES_HOST'
    },
    port: {
      doc: 'PostgreSQL port',
      format: 'port',
      default: 5432,
      env: 'POSTGRES_PORT'
    },
    database: {
      doc: 'PostgreSQL database name',
      format: String,
      default: 'admin',
      env: 'POSTGRES_DATABASE'
    },
    user: {
      doc: 'PostgreSQL user',
      format: String,
      default: 'admin',
      env: 'POSTGRES_USER'
    },
    password: {
      doc: 'PostgreSQL password. Leave unset for the local compose database',
      format: String,
      nullable: true,
      default: null,
      sensitive: true,
      env: 'POSTGRES_PASSWORD'
    },
    tlsCaFile: {
      doc: 'Path to a CA bundle file required for AWS RDS',
      format: String,
      nullable: true,
      default: null,
      env: 'POSTGRES_TLS_CA_FILE'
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
  admin: {
    enabled: {
      doc: 'Start the internal admin server alongside the public forms runner',
      format: Boolean,
      default: false,
      env: 'ADMIN_ENABLED'
    },
    port: {
      doc: 'The port the admin server binds to.',
      format: 'port',
      default: 3001,
      env: 'ADMIN_PORT'
    },
    email: {
      doc: 'Temporary shared email for the admin screens.',
      format: String,
      default: '',
      env: 'ADMIN_EMAIL',
      sensitive: true
    },
    url: {
      doc: 'Public address of the admin screens, linked from the site footer.',
      format: String,
      default: '',
      env: 'ADMIN_URL'
    }
  },
  planningData: {
    enabled: {
      doc: 'Look up site constraints from planning.data.gov.uk.',
      format: Boolean,
      default: true,
      env: 'ENABLE_PLANNING_API'
    },
    entityUrl: {
      doc: 'planning.data.gov.uk entity endpoint (GeoJSON) used to look up site constraints',
      format: String,
      default: 'https://www.planning.data.gov.uk/entity.geojson',
      env: 'PLANNING_DATA_ENTITY_URL'
    }
  }
})

config.validate({ allowed: 'strict' })

/**
 * @import { Schema, SchemaObj } from 'convict'
 * @import { RedisConfig } from '~/src/server/common/helpers/redis-client.js'
 */
