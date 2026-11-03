import { config } from '~/src/config/config.js'

import { createAdminServer } from '~/src/admin/index.js'
import { runMigrations } from '~/src/admin/db/migrate.js'
import { getPostgresPool } from '~/src/admin/db/postgres-client.js'
import { createLogger } from '~/src/server/common/helpers/logging/logger.js'

/**
 * Start the admin server when ADMIN_ENABLED is set. A failure here is logged
 * but never stops the public forms runner.
 */
async function startAdminServer() {
  if (!config.get('admin.enabled')) {
    return undefined
  }

  let server

  try {
    server = await createAdminServer()

    const applied = await runMigrations(getPostgresPool())
    if (applied.length) {
      server.logger.info(`Applied database migrations: ${applied.join(', ')}`)
    }

    await server.start()

    server.logger.info('Admin server started successfully')
    server.logger.info(
      `Access the admin screens on http://localhost:${config.get('admin.port')}`
    )
  } catch (error) {
    const logger = createLogger()
    logger.info('Admin server failed to start :(')
    logger.error(error)
  }

  return server
}

export { startAdminServer }
