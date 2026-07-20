import Wreck from '@hapi/wreck'

import { createServer } from '~/src/server/index.js'
import { saveUserAnswers } from '~/src/server/common/helpers/mongo-client.js'
import {
  makeAgent,
  crumbOf,
  submit,
  backLinkOf,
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

const BASE = '/call-for-sites'
const SUMMARY = `${BASE}/summary`
const LIST = `${BASE}/which-constraints-apply`

const EMPTY = { payload: { type: 'FeatureCollection', features: [] } }
const GREEN_BELT = {
  payload: {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { dataset: 'green-belt', reference: 'GB-1' },
        geometry: { type: 'Polygon', coordinates: [] }
      }
    ]
  }
}

/** Answer every page from site usage through additional comments (minimal path). */
async function walkUsageToSummary(agent) {
  await submit(agent, '/what-is-site-currently-used-for', {
    currentSiteUsage: 'Undeveloped land'
  })
  await submit(agent, '/existing-uses-of-site-with-lease', {
    existingUseOfSiteWithLease: 'No'
  })
  await submit(agent, '/what-could-site-be-used-for', {
    siteCouldBeUsedFor: 'Green space'
  })
  await submit(agent, '/site-used-for-multiple-developments', {
    siteUsedForMultipleDevelopments: 'No'
  })
  await submit(agent, '/site-multiple-owners', { siteMultipleOwners: 'No' })
  await submit(agent, '/any-site-access-issues', {
    anySiteAccessIssues: 'false'
  })
  await submit(agent, '/existing-vehicle-access-to-site', {
    existingVehicleAccess: 'Yes'
  })
  await submit(agent, '/contamination-or-pollution-constraints', {
    contaminationOrPollutionConstraints: 'false'
  })
  await submit(agent, '/any-of-these-constraints-apply', {})
  await submit(agent, '/has-the-site-been-marketed', {
    hasTheSiteBeenMarketed: 'false'
  })
  const emptyDate = (name) => ({
    [`${name}__day`]: '',
    [`${name}__month`]: '',
    [`${name}__year`]: ''
  })
  await submit(
    agent,
    '/site-ready-for-development',
    emptyDate('siteReadyForDevelopment')
  )
  await submit(
    agent,
    '/first-units-ready-on-site',
    emptyDate('firstUnitsReadyOnSite')
  )
  await submit(
    agent,
    '/site-development-complete',
    emptyDate('siteDevelopmentComplete')
  )
  await submit(agent, '/additional-comments', { additionalComments: '' })
}

/** Full journey via the constraints branch: green belt found, mitigation given. */
async function journeyWithConstraints(agent) {
  Wreck.get.mockResolvedValue(GREEN_BELT)
  await walkToConstraints(agent, SITE_BOUNDARY)
  await agent.get(LIST)
  await submit(agent, '/constraint-question?type=green-belt', {
    mitigate: 'yes'
  })
  await submit(agent, '/constraint-mitigation?type=green-belt', {
    detail: 'Planting screen'
  })
  await submit(agent, '/which-constraints-apply', {})
  await submit(agent, '/aware-of-any-other-constraints', {
    anyOtherConstraints: 'false'
  })
  await walkUsageToSummary(agent)
}

/** Full journey via the no-constraints branch. */
async function journeyWithoutConstraints(agent) {
  Wreck.get.mockResolvedValue(EMPTY)
  await walkToConstraints(agent, SITE_BOUNDARY)
  await agent.get(LIST)
  await submit(agent, '/no-constraints', { noConstraints: 'false' })
  await walkUsageToSummary(agent)
}

describe('#CheckYourAnswersController', () => {
  /** @type {import('@hapi/hapi').Server} */
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  test('renders title, buttons and back link per the ticket', async () => {
    const agent = makeAgent(server)
    await journeyWithoutConstraints(agent)

    const res = await agent.get(SUMMARY)
    expect(res.statusCode).toBe(200)
    expect(res.payload).toContain(
      'Check your answers before sending your application'
    )
    expect(res.payload).toContain('Continue')
    expect(res.payload).not.toContain('>Submit<')
    expect(res.payload).toContain('data-print-page')
    expect(res.payload).toContain('Save and exit')
    expect(backLinkOf(res.payload)).toBe(`${BASE}/additional-comments`)
  })

  test('shows constraint mitigation answers with Change links, hides the bookkeeping field', async () => {
    const agent = makeAgent(server)
    await journeyWithConstraints(agent)

    const res = await agent.get(SUMMARY)
    expect(res.statusCode).toBe(200)
    expect(res.payload).toContain('Green belt constraint')
    expect(res.payload).toContain('Will mitigate — Planting screen')
    expect(res.payload).not.toContain('Constraints present')
    expect(res.payload).toContain(
      `/constraint-question?type=green-belt&amp;returnUrl=${encodeURIComponent(SUMMARY)}`
    )
  })

  test('standard Change links carry returnUrl back to the summary', async () => {
    const agent = makeAgent(server)
    await journeyWithoutConstraints(agent)

    const res = await agent.get(SUMMARY)
    expect(res.payload).toContain(
      `${BASE}/on-behalf-of-someone-else?returnUrl=${encodeURIComponent(SUMMARY)}`
    )
  })

  test('constraint Change link threads returnUrl through question and mitigation', async () => {
    const agent = makeAgent(server)
    await journeyWithConstraints(agent)

    const question = `/constraint-question?type=green-belt&returnUrl=${encodeURIComponent(SUMMARY)}`
    const yes = await submit(agent, question, { mitigate: 'yes' })
    expect(yes.headers.location).toBe(
      `${BASE}/constraint-mitigation?type=green-belt&returnUrl=${encodeURIComponent(SUMMARY)}`
    )

    const done = await submit(
      agent,
      `/constraint-mitigation?type=green-belt&returnUrl=${encodeURIComponent(SUMMARY)}`,
      { detail: 'Wider planting screen' }
    )
    expect(done.headers.location).toBe(SUMMARY)

    const summary = await agent.get(SUMMARY)
    expect(summary.payload).toContain('Will mitigate — Wider planting screen')
  })

  test('answering No via returnUrl goes straight back to the summary', async () => {
    const agent = makeAgent(server)
    await journeyWithConstraints(agent)

    const res = await submit(
      agent,
      `/constraint-question?type=green-belt&returnUrl=${encodeURIComponent(SUMMARY)}`,
      { mitigate: 'no' }
    )
    expect(res.headers.location).toBe(SUMMARY)

    const summary = await agent.get(SUMMARY)
    expect(summary.payload).toContain('Will not mitigate')
  })

  test('without returnUrl the constraint pages keep returning to the task list', async () => {
    const agent = makeAgent(server)
    await journeyWithConstraints(agent)

    const res = await submit(agent, '/constraint-question?type=green-belt', {
      mitigate: 'no'
    })
    expect(res.headers.location).toBe(LIST)
  })

  test('Continue submits, saves constraint answers to Mongo and lands on Application sent', async () => {
    const agent = makeAgent(server)
    await journeyWithConstraints(agent)

    const page = await agent.get(SUMMARY)
    const res = await agent.post(SUMMARY, {
      crumb: crumbOf(page.payload),
      action: 'send'
    })
    expect(res.headers.location).toBe(`${BASE}/status`)

    expect(saveUserAnswers).toHaveBeenCalledTimes(1)
    const [reference, saved] = saveUserAnswers.mock.calls[0]
    expect(reference).toEqual(expect.any(String))
    expect(saved).toEqual(
      expect.objectContaining({
        behalfOfSomeoneElse: false,
        constraintsPresent: true,
        constraintsFound: [{ slug: 'green-belt', names: ['GB-1'] }],
        constraintMitigation: {
          'green-belt': { mitigate: 'yes', detail: 'Planting screen' }
        }
      })
    )

    const status = await agent.get(`${BASE}/status`)
    expect(status.statusCode).toBe(200)
    expect(status.payload).toContain('Application sent')
  })

  test('no-constraints submissions do not carry constraint keys', async () => {
    const agent = makeAgent(server)
    await journeyWithoutConstraints(agent)

    const page = await agent.get(SUMMARY)
    await agent.post(SUMMARY, {
      crumb: crumbOf(page.payload),
      action: 'send'
    })

    expect(saveUserAnswers).toHaveBeenCalledTimes(1)
    const [, saved] = saveUserAnswers.mock.calls[0]
    expect(saved).not.toHaveProperty('constraintsFound')
    expect(saved).not.toHaveProperty('constraintMitigation')
    expect(saved).toEqual(
      expect.objectContaining({ constraintsPresent: false })
    )
  })
})
