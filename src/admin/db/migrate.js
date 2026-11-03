import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const MIGRATIONS_DIR = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'migrations'
)

// Fixed keyID of a lock that Postgres holds while migrations run
const MIGRATION_LOCK_KEY = 7301154

/**
 * Apply each `migrations/*.sql`,
 * in filename order (name them `0001-create-forms.sql`, `0002-…`).
 * Never edit a file once it has
 * been applied — add a new one.
 * @param {import('pg').Pool} pool
 * @param {string} [migrationsDir]
 * @returns {Promise<string[]>} the migrations applied by this call
 */
export async function runMigrations(pool, migrationsDir = MIGRATIONS_DIR) {
  const client = await pool.connect()

  try {
    await client.query('SELECT pg_advisory_lock($1)', [MIGRATION_LOCK_KEY])
    await client.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
        name text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )`
    )

    const { rows } = await client.query('SELECT name FROM schema_migrations')
    const applied = new Set(rows.map((row) => row.name))
    const pending = (await listMigrations(migrationsDir)).filter(
      (name) => !applied.has(name)
    )

    for (const name of pending) {
      const sql = await readFile(path.join(migrationsDir, name), 'utf8')
      await client.query('BEGIN')
      try {
        await client.query(sql)
        await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [
          name
        ])
        await client.query('COMMIT')
      } catch (error) {
        await client.query('ROLLBACK')
        throw new Error(`Migration ${name} failed: ${error.message}`, {
          cause: error
        })
      }
    }

    return pending
  } finally {
    await client
      .query('SELECT pg_advisory_unlock($1)', [MIGRATION_LOCK_KEY])
      .catch(() => undefined)
    client.release()
  }
}

/**
 * @param {string} migrationsDir
 */
async function listMigrations(migrationsDir) {
  try {
    const files = await readdir(migrationsDir)
    return files.filter((file) => file.endsWith('.sql')).sort()
  } catch (error) {
    // No migrations written yet
    if (error.code === 'ENOENT') {
      return []
    }
    throw error
  }
}
