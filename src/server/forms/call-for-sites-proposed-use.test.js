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
const FLOORSPACE = `${BASE}/non-residential-floorspace`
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

  // Reach "What is the site currently used for?" via a site with no constraints.
  async function toCurrentUse() {
    const agent = makeAgent(server)
    Wreck.get.mockResolvedValue({
      payload: { type: 'FeatureCollection', features: [] }
    })
    await walkToConstraints(agent)
    await agent.get(`${BASE}/which-constraints-apply`)
    await submit(agent, '/no-constraints', { noConstraints: 'false' })
    return agent
  }

  // Reach "What could the site be used for?".
  async function toProposedUse() {
    const agent = await toCurrentUse()
    await submit(agent, '/what-is-site-currently-used-for', {
      currentSiteUsage: 'Open space'
    })
    await submit(agent, '/current-status-of-site', {
      siteCurrentStatus: 'In active use'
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

  test('current use goes to the site status question', async () => {
    const agent = await toCurrentUse()
    const res = await submit(agent, '/what-is-site-currently-used-for', {
      currentSiteUsage: 'Open space'
    })
    expect(res.headers.location).toBe(`${BASE}/current-status-of-site`)

    const status = await agent.get(`${BASE}/current-status-of-site`)
    expect(status.payload).toContain('What is the current status of the site?')
    for (const option of [
      'In active use',
      'Vacant (buildings are empty or land is unused)',
      'Unused or abandoned',
      'Don’t know'
    ]) {
      expect(status.payload).toContain(option)
    }
  })

  test('site status goes to the lease question', async () => {
    const agent = await toCurrentUse()
    await submit(agent, '/what-is-site-currently-used-for', {
      currentSiteUsage: 'Open space'
    })
    const res = await submit(agent, '/current-status-of-site', {
      siteCurrentStatus: 'Don’t know'
    })
    expect(res.headers.location).toBe(
      `${BASE}/existing-uses-of-site-with-lease`
    )
  })

  describe('lease expiry', () => {
    const LEASE_EXPIRY = `${BASE}/when-do-current-leases-expire`
    const MOVE_OUT = `${BASE}/when-will-tenants-move-out`

    // Answer the lease question, leaving the agent ready for what follows.
    async function answerLease(answer) {
      const agent = await toCurrentUse()
      await submit(agent, '/what-is-site-currently-used-for', {
        currentSiteUsage: 'Open space'
      })
      await submit(agent, '/current-status-of-site', {
        siteCurrentStatus: 'In active use'
      })
      const res = await submit(agent, '/existing-uses-of-site-with-lease', {
        existingUseOfSiteWithLease: answer
      })
      return { agent, res }
    }

    const expire = (agent, month, year) =>
      submit(agent, '/when-do-current-leases-expire', {
        currentLeasesExpire__month: month,
        currentLeasesExpire__year: year
      })

    test('Yes goes to the lease expiry question', async () => {
      const { agent, res } = await answerLease('Yes')
      expect(res.headers.location).toBe(LEASE_EXPIRY)

      const page = await agent.get(LEASE_EXPIRY)
      expect(page.payload).toContain('When do the current leases expire?')
      expect(page.payload).toContain('name="currentLeasesExpire__month"')
      expect(page.payload).toContain('name="currentLeasesExpire__year"')
    })

    test.each([['No'], ['I do not know']])(
      '%s skips the lease expiry question',
      async (answer) => {
        const { res } = await answerLease(answer)
        expect(res.headers.location).toBe(`${BASE}/what-could-site-be-used-for`)
      }
    )

    test('asks for the date when it is left blank', async () => {
      const { agent } = await answerLease('Yes')
      const res = await expire(agent, '', '')
      expect(res.statusCode).toBe(200)
      expect(res.payload).toContain('Enter the date the current leases expire')
    })

    test('asks for a date in the future when it is in the past', async () => {
      const { agent } = await answerLease('Yes')
      const res = await expire(agent, '1', '2020')
      expect(res.statusCode).toBe(200)
      expect(res.payload).toContain('Lease expiry date must be in the future')
    })

    test('a future date goes to the move out question', async () => {
      const { agent } = await answerLease('Yes')
      const res = await expire(agent, '1', String(new Date().getFullYear() + 1))
      expect(res.headers.location).toBe(MOVE_OUT)

      const page = await agent.get(MOVE_OUT)
      expect(page.payload).toContain(
        'When are tenants expected to move out of the site?'
      )
      expect(page.payload).toContain('name="tenantsMoveOut__month"')
      expect(page.payload).toContain('name="tenantsMoveOut__year"')
    })

    describe('move out', () => {
      // Answer the lease questions, leaving the agent on the move out page.
      async function toMoveOut() {
        const { agent } = await answerLease('Yes')
        await expire(agent, '1', String(new Date().getFullYear() + 1))
        return agent
      }

      const moveOut = (agent, month, year) =>
        submit(agent, '/when-will-tenants-move-out', {
          tenantsMoveOut__month: month,
          tenantsMoveOut__year: year
        })

      test('asks for the date when it is left blank', async () => {
        const agent = await toMoveOut()
        const res = await moveOut(agent, '', '')
        expect(res.statusCode).toBe(200)
        expect(res.payload).toContain(
          'Enter the date tenants are expected to move out'
        )
      })

      test('asks for a date in the future when it is in the past', async () => {
        const agent = await toMoveOut()
        const res = await moveOut(agent, '1', '2020')
        expect(res.statusCode).toBe(200)
        expect(res.payload).toContain('Move out date must be in the future')
      })

      test('a future date goes to the proposed use question', async () => {
        const agent = await toMoveOut()
        const res = await moveOut(
          agent,
          '6',
          String(new Date().getFullYear() + 1)
        )
        expect(res.headers.location).toBe(`${BASE}/what-could-site-be-used-for`)
      })
    })
  })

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
  ])('%s goes to the non-residential floorspace question', async (use) => {
    const agent = await toProposedUse()
    const res = await proposeUses(agent, [use])
    expect(res.headers.location).toBe(FLOORSPACE)
  })

  test('asks about floorspace with the area hint', async () => {
    const agent = await toProposedUse()
    await proposeUses(agent, ['Office'])
    const res = await agent.get(FLOORSPACE)
    expect(res.payload).toContain(
      'How much non-residential floorspace are you proposing?'
    )
    expect(res.payload).toContain(
      'Enter the gross internal area (GIA) in square metres (m²) or the total site area in hectares (ha).'
    )
  })

  test('residential and a non-residential use asks homes then floorspace', async () => {
    const agent = await toProposedUse()
    const res = await proposeUses(agent, ['Residential', 'Office'])
    expect(res.headers.location).toBe(HOMES)
    const homes = await submit(agent, '/how-many-homes-will-this-site-create', {
      homesCreated: '10'
    })
    expect(homes.headers.location).toBe(FLOORSPACE)
  })

  test('Other goes to the details page', async () => {
    const agent = await toProposedUse()
    const res = await proposeUses(agent, ['Other'])
    expect(res.headers.location).toBe(OTHER_DETAILS)
  })

  test('a use with no follow-up question skips homes and floorspace', async () => {
    const agent = await toProposedUse()
    const res = await proposeUses(agent, ['Open space'])
    expect(res.headers.location).toBe(NEXT)
  })
})
