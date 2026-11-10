import Wreck from '@hapi/wreck'

import { config } from '~/src/config/config.js'
import { createServer } from '~/src/server/index.js'
import {
  makeAgent,
  crumbOf,
  drawBoundary,
  boundaryAt,
  walkToConstraints,
  SITE_BOUNDARY
} from '~/src/server/common/test-helpers/cfs-journey.js'

jest.mock('~/src/server/common/helpers/mongo-client.js', () => ({
  saveUserAnswers: jest.fn()
}))
jest.mock('~/src/server/common/helpers/notify-client.js', () => ({
  sendNotifyEmail: jest.fn()
}))
// Stub only Wreck.get (the planning-data fetch); keep the rest real because Hapi
// uses Wreck.read to parse POST payloads.
jest.mock('@hapi/wreck', () => {
  const actual = jest.requireActual('@hapi/wreck')
  const wreck = Object.create(actual)
  wreck.get = jest.fn()
  return wreck
})

const LIST = '/call-for-sites/which-constraints-apply'
const QUESTION = '/call-for-sites/constraint-question'
const MITIGATION = '/call-for-sites/constraint-mitigation'

/** GET an absolute path for its crumb, then POST it with crumb + fields. */
async function post(agent, path, fields) {
  const page = await agent.get(path)
  return agent.post(path, { crumb: crumbOf(page.payload), ...fields })
}

function feature(props) {
  return {
    type: 'Feature',
    properties: props,
    geometry: { type: 'Polygon', coordinates: [] }
  }
}

function collection(...features) {
  return { type: 'FeatureCollection', features }
}

const GREEN_BELT = collection(
  feature({ dataset: 'green-belt', entity: 1001, reference: 'GB-1' })
)
const MULTI = collection(
  feature({ dataset: 'green-belt', entity: 1001, reference: 'GB-1' }),
  feature({
    dataset: 'conservation-area',
    entity: 2001,
    reference: 'CA-1',
    name: 'Old Town'
  })
)
const TWO_ARTICLE_4 = collection(
  feature({
    dataset: 'article-4-direction-area',
    entity: 4001,
    reference: 'A4D001',
    name: 'Holcombe village'
  }),
  feature({
    dataset: 'article-4-direction-area',
    entity: 4004,
    reference: 'A4D004',
    name: 'Bury borough HMO'
  })
)
const FLOOD = collection(
  feature({
    dataset: 'flood-risk-zone',
    entity: 3001,
    reference: 'FRZ-1',
    'flood-risk-level': '1'
  }),
  feature({
    dataset: 'flood-risk-zone',
    entity: 3002,
    reference: 'FRZ-2',
    'flood-risk-level': '3b'
  })
)

// Question and mitigation page URLs for the green belt entity above.
const GB_QUESTION = `${QUESTION}?entity=1001`
const GB_MITIGATION = `${MITIGATION}?entity=1001`

function mockConstraints(payload) {
  Wreck.get.mockResolvedValue({ payload })
}

/** Walk to the constraints list with a boundary + mocked planning-data response. */
async function toList(agent, payload, features = SITE_BOUNDARY) {
  mockConstraints(payload)
  await walkToConstraints(agent, features)
  return agent.get(LIST)
}

describe('#ConstraintsPageController', () => {
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  test('lists each entity under a heading for its constraint type, all Incomplete', async () => {
    const agent = makeAgent(server)
    const res = await toList(agent, MULTI)

    expect(res.statusCode).toBe(200)
    expect(res.payload).toContain('Green belt')
    expect(res.payload).toContain('Conservation area')
    expect(res.payload).toContain('GB-1')
    expect(res.payload).toContain('CA-1:')
    expect(res.payload).toContain('Old Town')
    expect(res.payload).toContain(`href="${QUESTION}?entity=1001"`)
    expect(res.payload).toContain(`href="${QUESTION}?entity=2001"`)
    expect(res.payload).toContain('Incomplete')
    expect(res.payload).not.toContain('Completed')
  })

  test('shows the map in a full-width column', async () => {
    const agent = makeAgent(server)
    const res = await toList(agent, MULTI)

    expect(res.payload).toMatch(
      /<div class="govuk-grid-column-full">\s*<div id="constraints-map"/
    )
  })

  test('diverts to /no-constraints when nothing intersects', async () => {
    const agent = makeAgent(server)
    const res = await toList(agent, collection())

    expect(res.statusCode).toBe(302)
    expect(res.headers.location).toBe('/call-for-sites/no-constraints')
  })

  test('stays on the page and shows an error when the planning API fails', async () => {
    const agent = makeAgent(server)
    Wreck.get.mockRejectedValue(new Error('boom'))
    await walkToConstraints(agent)
    const res = await agent.get(LIST)

    expect(res.statusCode).toBe(200)
    expect(res.payload).toContain('could not retrieve constraints')
  })

  test('splits flood-risk-zone into one item per level with level titles', async () => {
    const agent = makeAgent(server)
    const list = await toList(agent, FLOOD)
    expect(list.payload).toContain('FRZ-1')
    expect(list.payload).toContain('FRZ-2')

    const q = await agent.get(`${QUESTION}?entity=3002`)

    expect(q.statusCode).toBe(200)
    expect(q.payload).toContain(
      'A Flood Zone 3b constraint may apply to your site'
    )
  })

  test('entities of the same type are answered separately', async () => {
    const agent = makeAgent(server)
    await toList(agent, TWO_ARTICLE_4)

    await post(agent, `${QUESTION}?entity=4001`, { mitigate: 'no' })

    const list = await agent.get(LIST)
    expect(list.payload).toContain('Completed')
    expect(list.payload).toContain('Incomplete')

    // Continue is blocked until the second entity is answered too.
    const blocked = await post(agent, LIST, {})
    expect(blocked.statusCode).toBe(200)
    expect(blocked.payload).toContain('Check all potential site constraints')

    await post(agent, `${QUESTION}?entity=4004`, { mitigate: 'no' })
    const done = await post(agent, LIST, {})
    expect(done.statusCode).toBe(302)
    expect(done.headers.location).toBe(
      '/call-for-sites/aware-of-any-other-constraints'
    )
  })

  describe('question flow', () => {
    test("shows the entity's reference and name", async () => {
      const agent = makeAgent(server)
      await toList(agent, MULTI)

      const res = await agent.get(`${QUESTION}?entity=2001`)
      expect(res.statusCode).toBe(200)
      expect(res.payload).toContain('CA-1')
      expect(res.payload).toContain('Old Town')
    })

    test('redirects to the list for an unknown entity', async () => {
      const agent = makeAgent(server)
      await toList(agent, GREEN_BELT)

      const res = await agent.get(`${QUESTION}?entity=9999`)
      expect(res.statusCode).toBe(302)
      expect(res.headers.location).toBe(LIST)
    })

    test('No completes the item and returns to the list', async () => {
      const agent = makeAgent(server)
      await toList(agent, GREEN_BELT)

      const res = await post(agent, GB_QUESTION, {
        mitigate: 'no'
      })
      expect(res.statusCode).toBe(302)
      expect(res.headers.location).toBe(LIST)

      const list = await agent.get(LIST)
      expect(list.payload).toContain('Completed')
      expect(list.payload).not.toContain('Incomplete')
    })

    test('Yes routes to the mitigation page', async () => {
      const agent = makeAgent(server)
      await toList(agent, GREEN_BELT)

      const res = await post(agent, GB_QUESTION, {
        mitigate: 'yes'
      })
      expect(res.statusCode).toBe(302)
      expect(res.headers.location).toBe(GB_MITIGATION)
    })

    test('shows a validation error when nothing is selected', async () => {
      const agent = makeAgent(server)
      await toList(agent, GREEN_BELT)

      const res = await post(agent, GB_QUESTION, {})
      expect(res.statusCode).toBe(200)
      expect(res.payload).toContain(
        'Select yes if you will mitigate this constraint'
      )
    })
  })

  describe('mitigation flow', () => {
    test("shows the entity's reference", async () => {
      const agent = makeAgent(server)
      await answerYes(agent)

      const res = await agent.get(GB_MITIGATION)
      expect(res.statusCode).toBe(200)
      expect(res.payload).toContain('GB-1')
    })

    test('redirects to the list for an unknown entity', async () => {
      const agent = makeAgent(server)
      await answerYes(agent)

      const res = await agent.get(`${MITIGATION}?entity=9999`)
      expect(res.statusCode).toBe(302)
      expect(res.headers.location).toBe(LIST)
    })

    async function answerYes(agent) {
      await toList(agent, GREEN_BELT)
      await post(agent, GB_QUESTION, { mitigate: 'yes' })
    }

    test('requires a supporting statement', async () => {
      const agent = makeAgent(server)
      await answerYes(agent)

      const res = await post(agent, GB_MITIGATION, {
        detail: ''
      })
      expect(res.statusCode).toBe(200)
      expect(res.payload).toContain(
        'Enter how you will mitigate the constraint'
      )
    })

    test('rejects statements longer than 750 characters', async () => {
      const agent = makeAgent(server)
      await answerYes(agent)

      const res = await post(agent, GB_MITIGATION, {
        detail: 'x'.repeat(751)
      })
      expect(res.statusCode).toBe(200)
      expect(res.payload).toContain('750 characters or fewer')
    })

    test('a valid statement completes the item', async () => {
      const agent = makeAgent(server)
      await answerYes(agent)

      const res = await post(agent, GB_MITIGATION, {
        detail: 'We will plant replacement trees.'
      })
      expect(res.statusCode).toBe(302)
      expect(res.headers.location).toBe(LIST)

      const list = await agent.get(LIST)
      expect(list.payload).toContain('Completed')
    })
  })

  test('changing Yes+detail to No clears the stored explanation', async () => {
    const agent = makeAgent(server)
    await toList(agent, GREEN_BELT)

    await post(agent, GB_QUESTION, { mitigate: 'yes' })
    await post(agent, GB_MITIGATION, {
      detail: 'SECRET MITIGATION TEXT'
    })
    // Switch the answer to No.
    await post(agent, GB_QUESTION, { mitigate: 'no' })
    // Switch back to Yes and reopen the mitigation page.
    await post(agent, GB_QUESTION, { mitigate: 'yes' })
    const page = await agent.get(GB_MITIGATION)

    expect(page.statusCode).toBe(200)
    expect(page.payload).not.toContain('SECRET MITIGATION TEXT')
  })

  test('redrawing keeps answers for entities that still apply', async () => {
    const agent = makeAgent(server)
    await toList(agent, GREEN_BELT)
    await post(agent, GB_QUESTION, { mitigate: 'no' })

    // Redraw, but the same green belt entity still intersects.
    mockConstraints(GREEN_BELT)
    await drawBoundary(agent, boundaryAt(0.9))
    const list = await agent.get(LIST)

    expect(list.payload).toContain('Completed')
    expect(list.payload).not.toContain('Incomplete')
  })

  test('redrawing drops answers for entities that no longer apply', async () => {
    const agent = makeAgent(server)
    await toList(agent, GREEN_BELT)
    await post(agent, GB_QUESTION, { mitigate: 'no' })

    // Redraw onto a different green belt entity — same type, new entity.
    mockConstraints(
      collection(
        feature({ dataset: 'green-belt', entity: 1002, reference: 'GB-2' })
      )
    )
    await drawBoundary(agent, boundaryAt(0.9))
    const list = await agent.get(LIST)

    expect(list.payload).toContain('GB-2')
    expect(list.payload).toContain('Incomplete')
    expect(list.payload).not.toContain('Completed')
  })

  test('redrawing to a boundary with no constraints clears prior answers', async () => {
    const agent = makeAgent(server)
    await toList(agent, GREEN_BELT)
    // Answer the constraint.
    await post(agent, GB_QUESTION, { mitigate: 'no' })

    // Redraw to open country — no constraints.
    mockConstraints(collection())
    await drawBoundary(agent, boundaryAt(0.5))
    const gone = await agent.get(LIST)
    expect(gone.statusCode).toBe(302)
    expect(gone.headers.location).toBe('/call-for-sites/no-constraints')

    // Redraw back onto constraints — the earlier answer must not survive.
    mockConstraints(GREEN_BELT)
    await drawBoundary(agent, boundaryAt(0.9))
    const back = await agent.get(LIST)
    expect(back.statusCode).toBe(200)
    expect(back.payload).toContain('Incomplete')
    expect(back.payload).not.toContain('Completed')
  })
})

describe('#ConstraintsPageController with ENABLE_PLANNING_API=false', () => {
  let server

  beforeAll(async () => {
    config.set('planningData.enabled', false)
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    config.set('planningData.enabled', true)
    await server.stop({ timeout: 0 })
  })

  beforeEach(() => {
    Wreck.get.mockClear()
  })

  test('skips the API and goes straight to aware-of-any-other-constraints', async () => {
    const agent = makeAgent(server)
    await walkToConstraints(agent)
    const res = await agent.get(LIST)

    expect(Wreck.get).not.toHaveBeenCalled()
    expect(res.statusCode).toBe(302)
    expect(res.headers.location).toBe(
      '/call-for-sites/aware-of-any-other-constraints'
    )

    const next = await agent.get(res.headers.location)
    expect(next.statusCode).toBe(200)
    expect(next.payload).toContain('Are you aware of any other constraints?')
    expect(next.payload).toContain('href="/call-for-sites/find-the-new-site"')
  })
})
