import { loadFixture } from '../fixtures.js'

/**
 * Mock Planning Data API, used to find the constraints that apply to a site.
 * Live API: https://www.planning.data.gov.uk/entity.geojson
 * @satisfies {ServerRegisterPluginObject<void>}
 */
export const planningData = {
  plugin: {
    name: 'mock-planning-data',
    register(server) {
      server.route({
        method: 'GET',
        path: '/entity.geojson',
        handler: () => loadFixture('planning-data', 'entity')
      })
    }
  }
}

/**
 * @import { ServerRegisterPluginObject } from '@hapi/hapi'
 */
