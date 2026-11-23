import Wreck from '@hapi/wreck'

import { createServer } from '~/src/server/index.js'
import {
  saveUserAnswers,
  createSaveAndExitRecord,
  getSaveAndExitRecord
} from '~/src/server/common/helpers/mongo-client.js'
import { sendNotifyEmail } from '~/src/server/common/helpers/notify-client.js'
import {
  makeAgent,
  crumbOf,
  submit,
  walkToChoice,
  walkToConstraints,
  walkUsageToSummary,
  SITE_BOUNDARY
} from '~/src/server/common/test-helpers/cfs-journey.js'

jest.mock('~/src/server/common/helpers/mongo-client.js', () => ({
  saveUserAnswers: jest.fn(),
  createSaveAndExitRecord: jest.fn(),
  getSaveAndExitRecord: jest.fn(),
  updateSaveAndExitRecord: jest.fn()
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
const EMPTY = { payload: { type: 'FeatureCollection', features: [] } }
const REFERENCE_FORMAT = /[0-9A-Z]{3}-[0-9A-Z]{3}-[0-9A-Z]{3}/

/** Complete a minimal no-constraints journey, leaving the agent on /summary. */
async function fullJourney(agent) {
  Wreck.get.mockResolvedValue(EMPTY)
  await walkToConstraints(agent, SITE_BOUNDARY)
  await agent.get(`${BASE}/which-constraints-apply`)
  await submit(agent, '/no-constraints', { noConstraints: 'false' })
  await walkUsageToSummary(agent)
}

async function submitApplication(agent) {
  const page = await agent.get(SUMMARY)
  return agent.post(SUMMARY, {
    crumb: crumbOf(page.payload),
    action: 'send'
  })
}

describe('Application sent confirmation page', () => {
  /** @type {import('@hapi/hapi').Server} */
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  test('shows the Application sent panel, the reference number, next steps and a Print button', async () => {
    const agent = makeAgent(server)
    await fullJourney(agent)

    const res = await submitApplication(agent)
    expect(res.headers.location).toBe(`${BASE}/status`)

    const [reference] = saveUserAnswers.mock.calls[0]
    expect(reference).toMatch(REFERENCE_FORMAT)

    const status = await agent.get(`${BASE}/status`)
    expect(status.statusCode).toBe(200)
    expect(status.payload).toContain('Site submitted')
    expect(status.payload).toContain('Your reference number')
    // The reference on the page is the one the answers were saved under
    expect(status.payload).toContain(reference)
    expect(status.payload).toContain('What happens next')
    expect(status.payload).toContain('data-print-page')
  })

  test('service error is shown when when progress cannnot be saved to the database', async () => {
    const agent = makeAgent(server)
    await walkToChoice(agent)
    await submit(agent, '/how-do-you-want-to-select-your-site-boundary', {
      boundarySelect: 'Find on a map',
      action: 'save-and-exit'
    })

    createSaveAndExitRecord.mockRejectedValueOnce(new Error('DB down'))

    const res = await submit(agent, '/save-and-exit', {
      email: 'john@example.com',
      confirmEmail: 'john@example.com',
      securityQuestion: 'memorable-place',
      securityAnswer: 'Paris'
    })

    expect(res.statusCode).toBe(500)
    expect(res.payload).toContain('Sorry, there is a problem with the service')
    expect(res.payload).toContain('We cannot save your progress.')
    expect(res.payload).not.toContain('Your progress has been saved')
    expect(sendNotifyEmail).not.toHaveBeenCalled()
  })

  test('the application reference is tied to the magic link end to end', async () => {
    // 1. Start a journey and save-and-exit part-way through
    const agent = makeAgent(server)
    await walkToChoice(agent)
    const exit = await submit(
      agent,
      '/how-do-you-want-to-select-your-site-boundary',
      {
        boundarySelect: 'Find on a map',
        action: 'save-and-exit'
      }
    )
    expect(exit.headers.location).toBe(`${BASE}/save-and-exit`)

    await submit(agent, '/save-and-exit', {
      email: 'john@example.com',
      confirmEmail: 'john@example.com',
      securityQuestion: 'memorable-place',
      securityAnswer: 'Paris'
    })

    // The stored record carries the journey's reference number (real argon2 hash)
    expect(createSaveAndExitRecord).toHaveBeenCalledTimes(1)
    const [record] = createSaveAndExitRecord.mock.calls[0]
    const reference = record.formState.$$__referenceNumber
    expect(reference).toMatch(REFERENCE_FORMAT)

    // The save-for-later email quotes the same reference
    const [, personalisation] = sendNotifyEmail.mock.calls[0]
    expect(personalisation.ref_number).toBe(reference)

    // 2. A fresh session (the user clicking the emailed magic link later)
    const resumed = makeAgent(server)
    getSaveAndExitRecord.mockResolvedValue(record)

    const question = await resumed.get(`${BASE}/resume?token=${record._id}`)
    expect(question.statusCode).toBe(200)

    const answered = await resumed.post(`${BASE}/resume?token=${record._id}`, {
      crumb: crumbOf(question.payload),
      answer: 'Paris'
    })
    expect(answered.headers.location).toBe(`${BASE}/resume/success`)
    await resumed.get(`${BASE}/resume/success`)

    // 3. Finish the journey in the resumed session and submit
    Wreck.get.mockResolvedValue(EMPTY)
    await submit(resumed, '/find-the-new-site', {
      geoSpatialCoordinates: JSON.stringify(SITE_BOUNDARY)
    })
    await resumed.get(`${BASE}/which-constraints-apply`)
    await submit(resumed, '/no-constraints', { noConstraints: 'false' })
    await walkUsageToSummary(resumed)

    const res = await submitApplication(resumed)
    expect(res.headers.location).toBe(`${BASE}/status`)

    // The submission was saved under the reference tied to the magic link
    expect(saveUserAnswers).toHaveBeenCalledTimes(1)
    const [submittedReference] = saveUserAnswers.mock.calls[0]
    expect(submittedReference).toBe(reference)

    const status = await resumed.get(`${BASE}/status`)
    expect(status.payload).toContain(reference)
  })
})
