import Wreck from '@hapi/wreck'

import { createServer } from '~/src/server/index.js'
import {
  crumbOf,
  makeAgent,
  submit,
  walkToConstraints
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
const OTHER_DETAILS = `${BASE}/provide-description-proposed-usage`
const HOMES = `${BASE}/how-many-homes-will-this-site-create`
const JOBS = `${BASE}/how-many-jobs-will-this-create`
const NEXT = `${BASE}/landowner-supports-development`

describe('proposed use routing', () => {
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  // Reach "What could the site be used for?" via a site with no constraints.
  async function toProposedUse() {
    const agent = makeAgent(server)
    Wreck.get.mockResolvedValue({
      payload: { type: 'FeatureCollection', features: [] }
    })
    await walkToConstraints(agent)
    await agent.get(`${BASE}/which-constraints-apply`)
    await submit(agent, '/no-constraints', { noConstraints: 'false' })
    await submit(agent, '/what-is-site-currently-used-for', {
      currentSiteUsage: 'Open space'
    })
    await submit(agent, '/existing-uses-of-site-with-lease', {
      existingUseOfSiteWithLease: 'No'
    })
    return agent
  }

  // Checkboxes need a repeated field, so build the payload rather than using submit()
  async function proposeUses(agent, uses) {
    const path = `${BASE}/what-could-site-be-used-for`
    const page = await agent.get(path)
    const fields = new URLSearchParams({ crumb: crumbOf(page.payload) })
    for (const use of uses) fields.append('siteCouldBeUsedFor', use)
    return agent.post(path, fields)
  }

  test('lists the updated uses without the Planning Portal link', async () => {
    const agent = await toProposedUse()
    const res = await agent.get(`${BASE}/what-could-site-be-used-for`)
    expect(res.payload).toContain('Traveller accommodation')
    expect(res.payload).toContain('Warehousing or storage and distribution')
    expect(res.payload).not.toContain('Planning Portal')
    expect(res.payload).not.toContain('Class B2')
  })

  test.each([['Residential'], ['Traveller accommodation']])(
    '%s goes to the number of homes question',
    async (use) => {
      const agent = await toProposedUse()
      const res = await proposeUses(agent, [use])
      expect(res.headers.location).toBe(HOMES)
    }
  )

  test.each([
    ['Office'],
    ['Retail'],
    ['Light industrial'],
    ['General industrial'],
    ['Warehousing or storage and distribution']
  ])('%s goes to the number of jobs question', async (use) => {
    const agent = await toProposedUse()
    const res = await proposeUses(agent, [use])
    expect(res.headers.location).toBe(JOBS)
  })

  test('residential and a jobs use asks homes then jobs', async () => {
    const agent = await toProposedUse()
    const res = await proposeUses(agent, ['Residential', 'Office'])
    expect(res.headers.location).toBe(HOMES)
    const homes = await submit(agent, '/how-many-homes-will-this-site-create', {
      homesCreated: '10'
    })
    expect(homes.headers.location).toBe(JOBS)
  })

  test('Other goes to the details page', async () => {
    const agent = await toProposedUse()
    const res = await proposeUses(agent, ['Other'])
    expect(res.headers.location).toBe(OTHER_DETAILS)
  })

  test('a use with no follow-up question skips homes and jobs', async () => {
    const agent = await toProposedUse()
    const res = await proposeUses(agent, ['Open space'])
    expect(res.headers.location).toBe(NEXT)
  })
})
