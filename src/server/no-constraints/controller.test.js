import Wreck from '@hapi/wreck'

import { createServer } from '~/src/server/index.js'
import {
  makeAgent,
  crumbOf,
  walkToConstraints,
  backLinkOf
} from '~/src/server/common/test-helpers/cfs-journey.js'

jest.mock('~/src/server/common/helpers/mongo-client.js', () => ({
  saveUserAnswers: jest.fn()
}))
jest.mock('~/src/server/common/helpers/notify-client.js', () => ({
  sendNotifyEmail: jest.fn()
}))
// Stub only Wreck.get; keep the rest real (Hapi uses Wreck.read for payloads).
jest.mock('@hapi/wreck', () => {
  const actual = jest.requireActual('@hapi/wreck')
  const wreck = Object.create(actual)
  wreck.get = jest.fn()
  return wreck
})

const NO_CONSTRAINTS = '/call-for-sites/no-constraints'

async function post(agent, path, fields) {
  const page = await agent.get(path)
  return agent.post(path, { crumb: crumbOf(page.payload), ...fields })
}

/** Draw a site with no intersecting constraints, landing on /no-constraints. */
async function toNoConstraints(agent) {
  Wreck.get.mockResolvedValue({
    payload: { type: 'FeatureCollection', features: [] }
  })
  await walkToConstraints(agent)
  await agent.get('/call-for-sites/which-constraints-apply')
  return agent.get(NO_CONSTRAINTS)
}

describe('#NoConstraintsController', () => {
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  test('Back returns to the site-location page', async () => {
    const agent = makeAgent(server)
    const page = await toNoConstraints(agent)

    expect(page.statusCode).toBe(200)
    expect(backLinkOf(page.payload)).toBe('/call-for-sites/find-the-new-site')
  })

  test('answering Yes routes to the explain-constraints page', async () => {
    const agent = makeAgent(server)
    await toNoConstraints(agent)

    const res = await post(agent, NO_CONSTRAINTS, { noConstraints: 'true' })
    expect(res.statusCode).toBe(303)
    expect(res.headers.location).toBe('/call-for-sites/explain-constraints')
  })

  test('answering No routes to the site-usage page', async () => {
    const agent = makeAgent(server)
    await toNoConstraints(agent)

    const res = await post(agent, NO_CONSTRAINTS, { noConstraints: 'false' })
    expect(res.statusCode).toBe(303)
    expect(res.headers.location).toBe(
      '/call-for-sites/what-is-site-currently-used-for'
    )
  })
})
