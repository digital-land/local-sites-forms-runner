import Hapi from '@hapi/hapi'
import { pathToFileURL } from 'node:url'

import { notify } from './routes/notify.js'
import { osPlaces } from './routes/os-places.js'
import { planningData } from './routes/planning-data.js'
import { MOCK_SERVER_PORT } from './settings.js'

/**
 * Fake versions of the external services the app uses, for e2e tests.
 *
 * Each service has its own path. For example, the fake OS Places API is at
 * http://localhost:4010/os-places.
 *
 * To add a service, see README.md.
 * @param {number} port
 */
export async function createMockServer(port) {
  const server = Hapi.server({ port, host: 'localhost' })

  await server.register([
    { plugin: osPlaces.plugin, routes: { prefix: '/os-places' } },
    { plugin: planningData.plugin, routes: { prefix: '/planning-data' } },
    { plugin: notify.plugin, routes: { prefix: '/notify' } }
  ])

  server.route([
    {
      method: 'GET',
      path: '/health',
      handler: () => ({ message: 'success' })
    },
    {
      // Any request we haven't mocked gets an error, so it's easy to spot
      method: '*',
      path: '/{any*}',
      handler: (request, h) => {
        const message = `No mock for ${request.method.toUpperCase()} ${request.path}`
        console.warn(`[mock-server] ${message}`)
        return h.response({ error: message }).code(501)
      }
    }
  ])

  return server
}

// Start the server when this file is run with `node e2e/mocks/server.js`
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = await createMockServer(MOCK_SERVER_PORT)
  await server.start()
  console.log(`[mock-server] listening on ${server.info.uri}`)
}
