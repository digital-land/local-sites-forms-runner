import { createServer } from '~/src/server/index.js'
import {
  makeAgent,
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
})
