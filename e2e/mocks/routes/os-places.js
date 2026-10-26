import { loadFixture } from '../fixtures.js'

// Postcodes used to trigger special test responses.
// They do not include spaces because the app removes them before sending.
const NO_ADDRESSES_POSTCODE = 'ZZ11ZZ'
const ERROR_POSTCODE = 'ZZ99ZZ'

/**
 * Mock OS Places API used to look up addresses by postcode or UPRN.
 * Live API: https://api.os.uk/search/places/v1
 * @satisfies {ServerRegisterPluginObject<void>}
 */
export const osPlaces = {
  plugin: {
    name: 'mock-os-places',
    register(server) {
      server.route([
        {
          method: 'GET',
          path: '/postcode',
          handler: (request, h) => {
            const postcode = String(request.query.postcode).toUpperCase()

            if (postcode === NO_ADDRESSES_POSTCODE) {
              return loadFixture('os-places', 'no-results')
            }

            if (postcode === ERROR_POSTCODE) {
              return h.response({ error: 'Mock OS Places error' }).code(500)
            }

            return loadFixture('os-places', 'postcode')
          }
        },
        {
          method: 'GET',
          path: '/uprn',
          handler: () => loadFixture('os-places', 'uprn')
        }
      ])
    }
  }
}

/**
 * @import { ServerRegisterPluginObject } from '@hapi/hapi'
 */
