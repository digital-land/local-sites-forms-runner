import { createServer } from '~/src/server/index.js'
import {
  makeAgent,
  submit,
  walkToChoice
} from '~/src/server/common/test-helpers/cfs-journey.js'

jest.mock('~/src/server/common/helpers/mongo-client.js', () => ({
  saveUserAnswers: jest.fn()
}))

describe('#BoundarySelectController', () => {
  /** @type {import('@hapi/hapi').Server} */
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  test('renders the choice page with a "Find address" submit button', async () => {
    const agent = makeAgent(server)
    await walkToChoice(agent)

    const res = await agent.get(
      '/call-for-sites/how-do-you-want-to-select-your-site-boundary'
    )

    expect(res.statusCode).toBe(200)
    expect(res.payload).toMatch(/<button[^>]*>\s*Find address/)
  })

  test('shows an error when no option is selected', async () => {
    const agent = makeAgent(server)
    await walkToChoice(agent)

    const res = await submit(
      agent,
      '/how-do-you-want-to-select-your-site-boundary',
      {}
    )

    expect(res.statusCode).toBe(200)
    expect(res.payload).toMatch(/Select how you want to find the site/)
  })
})
