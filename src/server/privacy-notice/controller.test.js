import { config } from '~/src/config/config.js'
import { createServer } from '~/src/server/index.js'
import { statusCodes } from '~/src/server/common/constants/status-codes.js'

describe('#privacyNoticeController', () => {
  /** @type {Server} */
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  test('Should provide expected response', async () => {
    const { result, statusCode } = await server.inject({
      method: 'GET',
      url: '/privacy-notice'
    })

    expect(result).toEqual(
      expect.stringContaining('Privacy policy for Submit a Site —')
    )
    expect(statusCode).toBe(statusCodes.ok)
  })

  // Skipping this test suit for now since the "Admin" section work is not yet approved
  describe.skip('footer admin link', () => {
    const originalAdminUrl = config.get('admin.url')

    afterEach(() => {
      config.set('admin.url', originalAdminUrl)
    })

    test('Should link to the admin screens when ADMIN_URL is set', async () => {
      config.set('admin.url', 'https://admin.example.gov.uk')

      const { result } = await server.inject({
        method: 'GET',
        url: '/privacy-notice'
      })

      expect(result).toMatch(
        /<a class="govuk-footer__link" href="https:\/\/admin\.example\.gov\.uk">\s*Admin\s*<\/a>/
      )
    })

    test('Should not show the admin link when ADMIN_URL is empty', async () => {
      config.set('admin.url', '')

      const { result } = await server.inject({
        method: 'GET',
        url: '/privacy-notice'
      })

      expect(result).toContain('Accessibility Statement')
      expect(result).not.toMatch(/>\s*Admin\s*<\/a>/)
    })
  })
})

/**
 * @import { Server } from '@hapi/hapi'
 */
