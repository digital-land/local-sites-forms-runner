import Wreck from '@hapi/wreck'

import { createServer } from '~/src/server/index.js'
import {
  makeAgent,
  crumbOf,
  walkToConstraints,
  SITE_BOUNDARY
} from '~/src/server/common/test-helpers/cfs-journey.js'

jest.mock('~/src/server/common/helpers/mongo-client.js', () => ({
  saveUserAnswers: jest.fn()
}))
jest.mock('~/src/server/common/helpers/notify-client.js', () => ({
  sendNotifyEmail: jest.fn()
}))
jest.mock('@hapi/wreck', () => {
  const actual = jest.requireActual('@hapi/wreck')
  const wreck = Object.create(actual)
  wreck.get = jest.fn()
  return wreck
})

const LIST = '/call-for-sites/which-constraints-apply'
const NO_CONSTRAINTS = '/call-for-sites/no-constraints'
const AWARE = '/call-for-sites/aware-of-any-other-constraints'
const EXPLAIN = '/call-for-sites/explain-constraints'
const SITE_USAGE = '/call-for-sites/what-is-site-currently-used-for'

function collection(...features) {
  return { type: 'FeatureCollection', features }
}

function feature(props) {
  return {
    type: 'Feature',
    properties: props,
    geometry: { type: 'Polygon', coordinates: [] }
  }
}

const GREEN_BELT = collection(
  feature({ dataset: 'green-belt', reference: 'GB-1', entity: 1001 })
)

async function post(agent, path, fields) {
  const page = await agent.get(path)
  return agent.post(path, { crumb: crumbOf(page.payload), ...fields })
}

describe('post-constraints navigation', () => {
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  // Reach /no-constraints via a boundary that intersects nothing.
  async function toNoConstraints(agent) {
    Wreck.get.mockResolvedValue({ payload: collection() })
    await walkToConstraints(agent)
    await agent.get(LIST)
    return agent.get(NO_CONSTRAINTS)
  }

  // Answer the single found constraint, then Continue on the list.
  async function toAware(agent) {
    Wreck.get.mockResolvedValue({ payload: GREEN_BELT })
    await walkToConstraints(agent, SITE_BOUNDARY)
    await agent.get(LIST)
    await post(agent, `/call-for-sites/constraint-question?entity=1001`, {
      mitigate: 'no'
    })
    const cont = await post(agent, LIST, {})
    expect(cont.headers.location).toBe(AWARE)
    return agent.get(AWARE)
  }

  test('FLOW A — No goes straight to site usage', async () => {
    const agent = makeAgent(server)
    await toNoConstraints(agent)

    const res = await post(agent, NO_CONSTRAINTS, { noConstraints: 'false' })
    expect(res.headers.location).toBe(SITE_USAGE)
    const dest = await agent.get(SITE_USAGE)
    expect(dest.statusCode).toBe(200)
  })

  test('FLOW A — Yes goes through explain then site usage', async () => {
    const agent = makeAgent(server)
    await toNoConstraints(agent)

    const yes = await post(agent, NO_CONSTRAINTS, { noConstraints: 'true' })
    expect(yes.headers.location).toBe(EXPLAIN)
    const explain = await agent.get(EXPLAIN)
    expect(explain.statusCode).toBe(200)

    const done = await post(agent, EXPLAIN, {
      explainConstraints: 'We will keep the hedgerow.'
    })
    expect(done.headers.location).toBe(SITE_USAGE)
    const dest = await agent.get(SITE_USAGE)
    expect(dest.statusCode).toBe(200)
  })

  test('FLOW B — list Continue reaches the aware page', async () => {
    const agent = makeAgent(server)
    const aware = await toAware(agent)
    expect(aware.statusCode).toBe(200)
    expect(aware.payload).toContain('Are you aware of any other constraints?')
  })

  test('FLOW B — No goes straight to site usage', async () => {
    const agent = makeAgent(server)
    await toAware(agent)

    const res = await post(agent, AWARE, { anyOtherConstraints: 'false' })
    expect(res.headers.location).toBe(SITE_USAGE)
    const dest = await agent.get(SITE_USAGE)
    expect(dest.statusCode).toBe(200)
  })

  test('FLOW B — Yes goes through explain then site usage', async () => {
    const agent = makeAgent(server)
    await toAware(agent)

    const yes = await post(agent, AWARE, { anyOtherConstraints: 'true' })
    expect(yes.headers.location).toBe(EXPLAIN)
    const explain = await agent.get(EXPLAIN)
    expect(explain.statusCode).toBe(200)

    const done = await post(agent, EXPLAIN, {
      explainConstraints: 'We will provide a survey.'
    })
    expect(done.headers.location).toBe(SITE_USAGE)
    const dest = await agent.get(SITE_USAGE)
    expect(dest.statusCode).toBe(200)
  })
})
