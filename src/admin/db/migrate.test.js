import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { runMigrations } from '~/src/admin/db/migrate.js'

/**
 * A stand-in pg pool that records every query and fails any SQL containing
 * `failOn`.
 * @param {{ applied?: string[], failOn?: string }} [options]
 */
function fakePool({ applied = [], failOn } = {}) {
  const queries = []
  const client = {
    query: jest.fn((sql) => {
      queries.push(sql.trim())
      if (failOn && sql.includes(failOn)) {
        return Promise.reject(new Error('syntax error'))
      }
      if (sql.startsWith('SELECT name FROM schema_migrations')) {
        return Promise.resolve({ rows: applied.map((name) => ({ name })) })
      }
      return Promise.resolve({ rows: [] })
    }),
    release: jest.fn()
  }
  return { pool: { connect: () => Promise.resolve(client) }, client, queries }
}

describe('runMigrations', () => {
  let dir

  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'migrations-'))
    await writeFile(path.join(dir, '0002-second.sql'), 'SELECT 2')
    await writeFile(path.join(dir, '0001-first.sql'), 'SELECT 1')
    await writeFile(path.join(dir, 'README.md'), 'not a migration')
  })

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true })
  })

  test('applies pending migrations in filename order', async () => {
    const { pool, queries, client } = fakePool()

    await expect(runMigrations(pool, dir)).resolves.toEqual([
      '0001-first.sql',
      '0002-second.sql'
    ])
    expect(queries.filter((sql) => /^SELECT \d$/.test(sql))).toEqual([
      'SELECT 1',
      'SELECT 2'
    ])
    expect(queries.at(-1)).toContain('pg_advisory_unlock')
    expect(client.release).toHaveBeenCalled()
  })

  test('skips migrations already recorded', async () => {
    const { pool } = fakePool({ applied: ['0001-first.sql'] })

    await expect(runMigrations(pool, dir)).resolves.toEqual(['0002-second.sql'])
  })

  test('rolls back a failing migration and stops', async () => {
    const { pool, queries, client } = fakePool({ failOn: 'SELECT 2' })

    await expect(runMigrations(pool, dir)).rejects.toThrow(
      'Migration 0002-second.sql failed: syntax error'
    )
    expect(queries).toContain('ROLLBACK')
    expect(client.release).toHaveBeenCalled()
  })

  test('does nothing when there is no migrations folder', async () => {
    const { pool } = fakePool()

    await expect(
      runMigrations(pool, path.join(dir, 'missing'))
    ).resolves.toEqual([])
  })
})
