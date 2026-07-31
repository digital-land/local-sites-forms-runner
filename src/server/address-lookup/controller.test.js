import { createServer } from '~/src/server/index.js'
import { search } from '~/src/server/common/services/ordnance-survey-service.js'
import {
  makeAgent,
  walkToFindAnAddress,
  submit,
  titleOf
} from '~/src/server/common/test-helpers/cfs-journey.js'

jest.mock('~/src/server/common/helpers/mongo-client.js', () => ({
  saveUserAnswers: jest.fn()
}))
jest.mock('~/src/server/common/services/ordnance-survey-service.js', () => ({
  search: jest.fn(),
  searchByUPRN: jest.fn()
}))

const ADDR = {
  uprn: '100',
  address: '10 DOWNING STREET',
  addressLine1: '10',
  addressLine2: 'Downing Street',
  town: 'London',
  county: '',
  postcode: 'SW1A 2AA',
  formatted: '10, Downing Street, London, SW1A 2AA'
}
const ADDR2 = {
  ...ADDR,
  uprn: '200',
  formatted: '11, Downing Street, London, SW1A 2AA'
}

describe('#AddressLookupController', () => {
  /** @type {import('@hapi/hapi').Server} */
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  test.each([
    [[], 'none', 'No address found'],
    [[ADDR], 'confirm', 'Confirm address'],
    [[ADDR, ADDR2], 'select', 'Select an address']
  ])(
    'postcode search with %j addresses branches to step=%s',
    async (addresses, step, title) => {
      search.mockResolvedValue(addresses)
      const agent = makeAgent(server)
      await walkToFindAnAddress(agent)

      const res = await submit(agent, '/find-an-address?step=details', {
        step: 'details',
        postcode: 'SW1A 2AA',
        building: ''
      })

      expect(res.headers.location).toContain(`step=${step}`)

      const page = await agent.get(
        `/call-for-sites/find-an-address?step=${step}`
      )
      expect(titleOf(page.payload)).toBe(title)
    }
  )

  test('invalid postcode re-renders the details page with an error', async () => {
    const agent = makeAgent(server)
    await walkToFindAnAddress(agent)

    const res = await submit(agent, '/find-an-address?step=details', {
      step: 'details',
      postcode: 'NOPE'
    })

    expect(res.statusCode).toBe(200)
    expect(res.payload).toContain('There is a problem')
  })

  test('manual entry with missing mandatory fields shows validation errors', async () => {
    const agent = makeAgent(server)
    await walkToFindAnAddress(agent)

    const res = await submit(agent, '/find-an-address?step=manual', {
      step: 'manual',
      addressLine1: '',
      town: '',
      postcode: ''
    })

    expect(res.statusCode).toBe(200)
    expect(res.payload).toContain('There is a problem')
    expect(res.payload).toContain('Enter address line 1')
  })

  test('selecting an address proceeds to the map page', async () => {
    search.mockResolvedValue([ADDR, ADDR2])
    const agent = makeAgent(server)
    await walkToFindAnAddress(agent)

    await submit(agent, '/find-an-address?step=details', {
      step: 'details',
      postcode: 'SW1A 2AA',
      building: ''
    })

    const res = await submit(agent, '/find-an-address?step=select', {
      step: 'select',
      uprn: '100'
    })

    expect(res.headers.location).toContain('/find-the-new-site')
  })
})
