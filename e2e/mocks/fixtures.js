import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const fixturesDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  'fixtures'
)

/**
 * Read a mock JSON file from `fixtures/<service>/<name>.json`.
 *
 * This loads the file fresh every time you call it, so if you change the mock
 * file while the test is running, the new version is used right away.
 * @param {string} service - the folder name, for example 'os-places'
 * @param {string} name - the file name without `.json`, for example 'postcode'
 */
export function loadFixture(service, name) {
  return JSON.parse(
    fs.readFileSync(path.join(fixturesDir, service, `${name}.json`), 'utf8')
  )
}
