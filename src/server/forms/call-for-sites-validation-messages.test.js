import { createServer } from '~/src/server/index.js'
import {
  makeAgent,
  submit
} from '~/src/server/common/test-helpers/cfs-journey.js'

jest.mock('~/src/server/common/helpers/mongo-client.js', () => ({
  saveUserAnswers: jest.fn()
}))

describe('call-for-sites custom validation messages', () => {
  /** @type {import('@hapi/hapi').Server} */
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  async function stepsToTheirMainConnectionPage(
    agent,
    type = 'Parish council'
  ) {
    const onBehalf = await submit(agent, '/on-behalf-of-someone-else', {
      behalfOfSomeoneElse: 'true'
    })
    expect(onBehalf.statusCode).toBe(303)
    expect(onBehalf.headers.location).toBe(
      '/call-for-sites/submitting-yourself'
    )

    const submittingYourself = await submit(agent, '/submitting-yourself', {
      behalfOfSomeoneElseType: type
    })
    expect(submittingYourself.statusCode).toBe(303)
    expect(submittingYourself.headers.location).toBe(
      '/call-for-sites/their-main-connection-to-site'
    )
  }

  async function stepsToOtherSiteConnection(agent, type = 'Company') {
    const onBehalf = await submit(agent, '/on-behalf-of-someone-else', {
      behalfOfSomeoneElse: 'false'
    })
    expect(onBehalf.statusCode).toBe(303)
    expect(onBehalf.headers.location).toBe('/call-for-sites/describes-you')

    const describesYou = await submit(agent, '/describes-you', {
      describesYou: type
    })
    expect(describesYou.statusCode).toBe(303)
    expect(describesYou.headers.location).toBe(
      '/call-for-sites/connection-to-site'
    )

    const connectionToSite = await submit(agent, '/connection-to-site', {
      yourMainConnectionToTheSite: 'Other'
    })
    expect(connectionToSite.statusCode).toBe(303)
    expect(connectionToSite.headers.location).toBe(
      '/call-for-sites/other-site-connection'
    )
  }

  async function stepsToConnectionToSite(agent, type = 'Company') {
    const onBehalf = await submit(agent, '/on-behalf-of-someone-else', {
      behalfOfSomeoneElse: 'false'
    })
    expect(onBehalf.statusCode).toBe(303)
    expect(onBehalf.headers.location).toBe('/call-for-sites/describes-you')

    const describesYou = await submit(agent, '/describes-you', {
      describesYou: type
    })
    expect(describesYou.statusCode).toBe(303)
    expect(describesYou.headers.location).toBe(
      '/call-for-sites/connection-to-site'
    )
  }

  test('empty submit on /on-behalf-of-someone-else shows the custom yes/no message', async () => {
    const agent = makeAgent(server)

    const res = await submit(agent, '/on-behalf-of-someone-else', {})

    expect(res.statusCode).toBe(200)
    expect(res.payload).toContain(
      'Select yes if you are submitting this site on behalf of someone else'
    )
    // Custom messages are showed with the helper withCustomValidationMessages
    // without this helper the forms engine shows its own built-in default messages,
    // so we assert that the default messages are not showed, if they are, then something
    // is off.
    //
    // The engine's default message for yes/no fields.
    expect(res.payload).not.toContain(' - select yes or no')
  })

  test('empty submit on /describes-you shows the custom radios message', async () => {
    const agent = makeAgent(server)

    const first = await submit(agent, '/on-behalf-of-someone-else', {
      behalfOfSomeoneElse: 'false'
    })
    expect(first.statusCode).toBe(303)
    expect(first.headers.location).toBe('/call-for-sites/describes-you')

    const res = await submit(agent, '/describes-you', {})

    expect(res.statusCode).toBe(200)
    expect(res.payload).toContain(
      'Select an option that best describes you or your organisation'
    )
    // The engine's default message for this radios field
    expect(res.payload).not.toContain('Select type of submitter')
  })

  test('empty submit on /connection-to-site shows the custom radios message', async () => {
    const agent = makeAgent(server)
    await stepsToConnectionToSite(agent)

    const res = await submit(agent, '/connection-to-site', {})

    expect(res.statusCode).toBe(200)
    expect(res.payload).toContain(
      'Select what your main connection to the site is'
    )
    // The engine's default message for this radios field
    expect(res.payload).not.toContain('Select connection to site')
  })

  test('empty submit on /other-site-connection shows the required error message', async () => {
    const agent = makeAgent(server)
    await stepsToOtherSiteConnection(agent)

    const res = await submit(agent, '/other-site-connection', {})

    expect(res.statusCode).toBe(200)
    expect(res.payload).toContain('Tell us what your connection to the site is')
    // The length message only shows when the text is too long
    expect(res.payload).not.toContain(
      'Your connection to the site must be 250 characters or less'
    )
  })

  test('too long submit on /other-site-connection shows the length error message', async () => {
    const agent = makeAgent(server)
    await stepsToOtherSiteConnection(agent)

    const res = await submit(agent, '/other-site-connection', {
      otherSiteConnection: 'a'.repeat(251)
    })

    expect(res.statusCode).toBe(200)
    expect(res.payload).toContain(
      'Your connection to the site must be 250 characters or less'
    )
  })

  test('submit with 250 characters on /other-site-connection is accepted', async () => {
    const agent = makeAgent(server)
    await stepsToOtherSiteConnection(agent)

    const res = await submit(agent, '/other-site-connection', {
      otherSiteConnection: 'a'.repeat(250)
    })

    expect(res.statusCode).toBe(303)
  })

  test('empty submit on /submitting-yourself shows the custom radios message', async () => {
    const agent = makeAgent(server)

    // Answer "Yes" on the first page, so the form moves on to this page
    const first = await submit(agent, '/on-behalf-of-someone-else', {
      behalfOfSomeoneElse: 'true'
    })
    expect(first.statusCode).toBe(303)
    expect(first.headers.location).toBe('/call-for-sites/submitting-yourself')

    const res = await submit(agent, '/submitting-yourself', {})

    expect(res.statusCode).toBe(200)
    expect(res.payload).toContain(
      'Select what type of person you are submitting this site on behalf of'
    )
    // The engine's default message for this radios field
    expect(res.payload).not.toContain('Select type of person')
  })

  test('empty submit on /their-main-connection-to-site shows the custom radios message', async () => {
    const agent = makeAgent(server)

    await stepsToTheirMainConnectionPage(agent)

    const res = await submit(agent, '/their-main-connection-to-site', {})

    expect(res.statusCode).toBe(200)
    expect(res.payload).toContain(
      'Select what their main connection to the site is'
    )
    // The engine's default message for this radios field
    expect(res.payload).not.toContain('Select their connection to site')
  })

  test('empty submit on /explain-their-connection shows the required error message', async () => {
    const agent = makeAgent(server)

    await stepsToTheirMainConnectionPage(agent)

    const first = await submit(agent, '/their-main-connection-to-site', {
      theirConnectionToSite: 'Other'
    })
    expect(first.statusCode).toBe(303)
    expect(first.headers.location).toBe(
      '/call-for-sites/explain-their-connection'
    )

    const res = await submit(agent, '/explain-their-connection', {
      explainTheirConnection: ''
    })

    expect(res.statusCode).toBe(200)
    expect(res.payload).toContain(
      'Tell us what their connection to the site is'
    )
  })

  test('empty submit on /their-contact-details shows the custom messages', async () => {
    const agent = makeAgent(server)
    await stepsToTheirMainConnectionPage(agent)

    const first = await submit(agent, '/their-main-connection-to-site', {
      theirConnectionToSite: 'Land owner'
    })
    expect(first.statusCode).toBe(303)
    expect(first.headers.location).toBe('/call-for-sites/their-contact-details')

    const empty = await submit(agent, '/their-contact-details', {})

    expect(empty.statusCode).toBe(200)
    expect(empty.payload).toContain('Enter their first name')
    expect(empty.payload).toContain('Enter their last name')
    expect(empty.payload).toContain('Enter their phone number')
    expect(empty.payload).toContain('Enter their email address')
    // The engine's default messages for these fields
    expect(empty.payload).not.toContain('Select first name')
    expect(empty.payload).not.toContain('Select last name')
    expect(empty.payload).not.toContain('Select telephone number')
    expect(empty.payload).not.toContain('Select email address')

    // The format messages only show once the fields have a wrong value
    const invalid = await submit(agent, '/their-contact-details', {
      theirFirstName: 'John',
      theirLastName: 'Doe',
      theirPhone: 'not-a-phone-number',
      theirEmail: 'not-an-email'
    })

    expect(invalid.statusCode).toBe(200)
    expect(invalid.payload).toContain(
      'Enter a phone number, like 01623 960 001, 07700 900 982 or +44 808 157 0192'
    )
    expect(invalid.payload).toContain(
      'Enter an email address in the correct format, like name@example.com'
    )
    // The engine's default messages for these formats
    expect(invalid.payload).not.toContain('Enter a valid telephone number')
    expect(invalid.payload).not.toContain(
      'Enter email address in the correct format'
    )
  })

  test('empty submit on /your-contact-details shows the custom validation messages', async () => {
    const agent = makeAgent(server)
    await stepsToConnectionToSite(agent)

    const first = await submit(agent, '/connection-to-site', {
      yourMainConnectionToTheSite: 'Land owner'
    })
    expect(first.statusCode).toBe(303)
    expect(first.headers.location).toBe('/call-for-sites/your-contact-details')

    const empty = await submit(agent, '/your-contact-details', {})

    expect(empty.statusCode).toBe(200)
    expect(empty.payload).toContain('Enter your first name')
    expect(empty.payload).toContain('Enter your last name')
    expect(empty.payload).toContain('Enter your phone number')
    expect(empty.payload).toContain('Enter your email address')
    // The engine's default messages for these fields
    expect(empty.payload).not.toContain('Select first name')
    expect(empty.payload).not.toContain('Select last name')
    expect(empty.payload).not.toContain('Select telephone number')
    expect(empty.payload).not.toContain('Select email address')

    // The format messages only show once the fields have a wrong value
    const invalid = await submit(agent, '/your-contact-details', {
      firstName: 'John',
      lastName: 'Doe',
      phoneNumber: 'not-a-phone-number',
      emailAddress: 'not-an-email'
    })

    expect(invalid.statusCode).toBe(200)
    expect(invalid.payload).toContain(
      'Enter a phone number, like 01623 960 001, 07700 900 982 or +44 808 157 0192'
    )
    expect(invalid.payload).toContain(
      'Enter an email address in the correct format, like name@example.com'
    )
    // The engine's default messages for these formats
    expect(invalid.payload).not.toContain('Enter a valid telephone number')
    expect(invalid.payload).not.toContain(
      'Enter email address in the correct format'
    )
  })
})
