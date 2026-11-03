import { readFileSync } from 'node:fs'
import pg from 'pg'

import { config } from '~/src/config/config.js'
import { createLogger } from '~/src/server/common/helpers/logging/logger.js'

let pool

/**
 * Connection options for the admin screens' PostgreSQL database.
 * @returns {import('pg').PoolConfig}
 */
export function getPostgresOptions() {
  const { host, port, database, user, password, tlsCaFile } =
    config.get('postgres')

  // tlsCaFile is only set on AWS, local
  // compose database doesn't use TLS.
  const ssl = tlsCaFile
    ? { ca: readFileSync(tlsCaFile, 'utf8'), rejectUnauthorized: true }
    : undefined

  return { host, port, database, user, password: password ?? undefined, ssl }
}

/**
 * Shared connection pool, created on first use so nothing connects until the
 * admin server needs the database.
 * @returns {import('pg').Pool}
 */
export function getPostgresPool() {
  if (pool) {
    return pool
  }

  pool = new pg.Pool(getPostgresOptions())
  pool.on('error', (error) => {
    createLogger().error(error, 'Idle PostgreSQL client error')
  })

  return pool
}

export async function closePostgresPool() {
  if (pool) {
    const closing = pool
    pool = undefined
    await closing.end()
  }
}
