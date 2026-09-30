import { createServer } from '~/src/server/index.js'
import {
  drawBoundary,
  makeAgent,
  SITE_BOUNDARY,
  walkToChoice,
  walkToFindAnAddress,
  submit,
  backLinkOf
} from '~/src/server/common/test-helpers/cfs-journey.js'

jest.mock('~/src/server/common/helpers/mongo-client.js', () => ({
  saveUserAnswers: jest.fn()
}))
// The manual address step best-effort geocodes the typed postcode. Mock the
// Ordnance Survey service so no real HTTP fires (it hangs to a timeout in CI
// where there is no network egress).
jest.mock('~/src/server/common/services/ordnance-survey-service.js', () => ({
  search: jest.fn().mockResolvedValue([]),
  searchByUPRN: jest.fn().mockResolvedValue([]),
  searchByPostcode: jest.fn().mockResolvedValue([])
}))

describe('#FindTheNewSiteController', () => {
  /** @type {import('@hapi/hapi').Server} */
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  test('Back from the map returns to the sub-step the user came through, with data preserved', async () => {
    const agent = makeAgent(server)
    await walkToFindAnAddress(agent)

    await submit(agent, '/find-an-address?step=manual', {
      step: 'manual',
      addressLine1: '10 Downing Street',
      town: 'London',
      postcode: 'SW1A 2AA'
    })

    const map = await agent.get('/call-for-sites/find-the-new-site')
    expect(map.statusCode).toBe(200)
    expect(backLinkOf(map.payload)).toBe(
      '/call-for-sites/find-an-address?step=manual'
    )

    const back = await agent.get('/call-for-sites/find-an-address?step=manual')
    expect(back.payload).toContain('value="10 Downing Street"')
    expect(back.payload).toContain('value="London"')
  })

  describe('layout', () => {
    async function toMap() {
      const agent = makeAgent(server)
      await walkToChoice(agent)
      await submit(agent, '/how-do-you-want-to-select-your-site-boundary', {
        boundarySelect: 'Find on a map'
      })
      return agent
    }

    // The two-thirds column that directly contains `html`, or undefined
    const columnOf = (payload, html) => {
      const before = payload.slice(0, payload.indexOf(html))
      return [...before.matchAll(/govuk-grid-column-([a-z-]+)/g)].at(-1)?.[1]
    }

    test('keeps the text in two-thirds columns and reserves a full-width slot for the map', async () => {
      const agent = await toMap()
      const res = await agent.get('/call-for-sites/find-the-new-site')
      const payload = String(res.payload)

      expect(res.statusCode).toBe(200)
      expect(columnOf(payload, 'id="geoSpatialCoordinates"')).toBe('two-thirds')
      expect(
        columnOf(
          payload,
          '<div id="site-boundary-map-slot" class="map-container">'
        )
      ).toBe('full')
      expect(columnOf(payload, 'id="site-boundary-list-slot"')).toBe(
        'two-thirds'
      )
      expect(columnOf(payload, 'Continue')).toBe('two-thirds')
      expect(payload).toContain('value="save-and-exit"')
    })

    test('keeps the error summary in a two-thirds column', async () => {
      const agent = await toMap()
      const res = await submit(agent, '/find-the-new-site', {})
      const payload = String(res.payload)

      expect(payload).toContain('There is a problem')
      expect(columnOf(payload, 'There is a problem')).toBe('two-thirds')
    })

    test('submits the drawn boundary from the new layout', async () => {
      const agent = await toMap()
      const res = await drawBoundary(agent, SITE_BOUNDARY)

      expect(res.statusCode).toBe(303)
      expect(res.headers.location).toBe(
        '/call-for-sites/which-constraints-apply'
      )
    })
  })
})
