import Boom from '@hapi/boom'
import services from '~/src/server/forms-service.js'
import { config } from '~/src/config/config.js'
import { sendNotifyEmail } from '~/src/server/common/helpers/notify-client.js'
import {
  buildCsvForReference,
  createSignedExportUrl
} from '~/src/server/export/index.js'

jest.mock('~/src/server/common/helpers/mongo-client.js', () => ({
  saveUserAnswers: jest.fn()
}))
jest.mock('~/src/server/common/helpers/notify-client.js', () => ({
  sendNotifyEmail: jest.fn()
}))
jest.mock('~/src/server/export/index.js', () => ({
  buildCsvForReference: jest.fn(),
  createSignedExportUrl: jest.fn()
}))

const { formsService, outputService } = services

const VALID_ID = '48158770-647d-4fde-a3c5-1fc1e28f780d'
const VALID_SLUG = 'call-for-sites'

describe('formsService', () => {
  describe('getFormMetadata', () => {
    test('returns metadata for known slug', async () => {
      const result = await formsService.getFormMetadata(VALID_SLUG)
      expect(result.id).toBe(VALID_ID)
      expect(result.slug).toBe(VALID_SLUG)
    })

    test('throws Boom.notFound for unknown slug', async () => {
      await expect(formsService.getFormMetadata('unknown')).rejects.toThrow(
        Boom.notFound().message
      )
    })
  })

  describe('getFormMetadataById', () => {
    test('returns metadata for known id', async () => {
      const result = await formsService.getFormMetadataById(VALID_ID)
      expect(result.id).toBe(VALID_ID)
    })

    test('throws Boom.notFound for unknown id', async () => {
      await expect(
        formsService.getFormMetadataById('00000000-0000-0000-0000-000000000000')
      ).rejects.toThrow(Boom.notFound().message)
    })
  })

  describe('getFormDefinition', () => {
    test('returns definition for known id', async () => {
      const result = await formsService.getFormDefinition(VALID_ID)
      expect(result.engine).toBe('V2')
      expect(result.pages.length).toBeGreaterThan(0)
    })

    test('ignores state parameter and still returns definition', async () => {
      const result = await formsService.getFormDefinition(VALID_ID, 'live')
      expect(result.engine).toBe('V2')
    })

    test('throws Boom.notFound for unknown id', async () => {
      await expect(
        formsService.getFormDefinition('00000000-0000-0000-0000-000000000000')
      ).rejects.toThrow(Boom.notFound().message)
    })
  })

  describe('getFormSecret', () => {
    test('throws Boom.notFound always', async () => {
      await expect(
        formsService.getFormSecret(VALID_ID, 'some-secret')
      ).rejects.toThrow(Boom.notFound().message)
    })
  })

  describe('earliestMonthYear tracking', () => {
    afterEach(() => {
      jest.useRealTimers()
      formsService.monthYearDefinitionCache = null
    })

    const monthYearComponents = (definition) =>
      definition.pages
        .flatMap((p) => p.components ?? [])
        .filter((c) => c.options?.earliestMonthYear !== undefined)

    test('earliestMonthYear is set to the current month and year', async () => {
      jest.useFakeTimers({ doNotFake: ['nextTick'] })
      jest.setSystemTime(new Date(2030, 8, 15, 12))

      const definition = await formsService.getFormDefinition(VALID_ID)
      const components = monthYearComponents(definition)

      expect(components.length).toBeGreaterThan(0)

      for (const component of components) {
        expect(component.options.earliestMonthYear).toBe('2030-09')
      }
    })

    test('definition is rebuilt when the month rolls over', async () => {
      jest.useFakeTimers({ doNotFake: ['nextTick'] })

      jest.setSystemTime(new Date(2030, 8, 30, 23))
      const before = await formsService.getFormDefinition(VALID_ID)

      for (const component of monthYearComponents(before)) {
        expect(component.options.earliestMonthYear).toBe('2030-09')
      }

      jest.setSystemTime(new Date(2030, 9, 1, 1))
      const after = await formsService.getFormDefinition(VALID_ID)

      for (const component of monthYearComponents(after)) {
        expect(component.options.earliestMonthYear).toBe('2030-10')
      }
    })

    test('definition is rebuilt when the year rolls over', async () => {
      jest.useFakeTimers({ doNotFake: ['nextTick'] })

      jest.setSystemTime(new Date(2030, 11, 31, 23))
      const before = await formsService.getFormDefinition(VALID_ID)

      for (const component of monthYearComponents(before)) {
        expect(component.options.earliestMonthYear).toBe('2030-12')
      }

      jest.setSystemTime(new Date(2031, 0, 1, 1))
      const after = await formsService.getFormDefinition(VALID_ID)

      for (const component of monthYearComponents(after)) {
        expect(component.options.earliestMonthYear).toBe('2031-01')
      }
    })

    test('metadata updatedAt changes when the month rolls over', async () => {
      jest.useFakeTimers({ doNotFake: ['nextTick'] })

      jest.setSystemTime(new Date(2030, 5, 15, 12))
      const before = await formsService.getFormMetadata(VALID_SLUG)

      jest.setSystemTime(new Date(2030, 6, 1, 1))
      const after = await formsService.getFormMetadata(VALID_SLUG)

      expect(after.live.updatedAt).not.toEqual(before.live.updatedAt)
    })
  })

  describe('site boundary / address-lookup flow', () => {
    /** @type {Awaited<ReturnType<typeof formsService.getFormDefinition>>} */
    let definition
    /** @param {string} path */
    const pageByPath = (path) => definition.pages.find((p) => p.path === path)

    beforeAll(async () => {
      definition = await formsService.getFormDefinition(VALID_ID)
    })

    test('choice page uses BoundarySelectController', () => {
      const page = pageByPath('/how-do-you-want-to-select-your-site-boundary')
      expect(page).toBeDefined()
      expect(page.controller).toBe('BoundarySelectController')
    })

    test('find-an-address page uses AddressLookupController and is conditional', () => {
      const page = pageByPath('/find-an-address')
      expect(page).toBeDefined()
      expect(page.controller).toBe('AddressLookupController')
      expect(page.condition).toBeTruthy()
    })

    test('find-the-new-site page uses FindTheNewSiteController', () => {
      const page = pageByPath('/find-the-new-site')
      expect(page).toBeDefined()
      expect(page.controller).toBe('FindTheNewSiteController')
    })

    test('boundarySelect list has the two options', () => {
      const list = definition.lists.find((l) => l.name === 'boundarySelect')
      expect(list).toBeDefined()
      expect(list.items.map((i) => i.value)).toEqual([
        'Enter a postcode',
        'Find on a map'
      ])
    })

    test('the find-an-address condition is a ListItemRef', () => {
      const page = pageByPath('/find-an-address')
      const condition = definition.conditions.find(
        (c) => c.id === page.condition
      )
      expect(condition).toBeDefined()
      expect(condition.items[0].type).toBe('ListItemRef')
    })
  })

  describe('outputService.submit LPA email', () => {
    const DAY_MS = 24 * 60 * 60 * 1000
    const LPA_TEMPLATE_ID = 'lpa-template-id'
    const originalLifetime = config.get('exportLinkLifetimeMs')

    const answers = {
      firstName: 'Jane',
      lastName: 'Smith',
      emailAddress: 'jane@example.com'
    }
    const model = {
      componentMap: new Map(
        Object.entries(answers).map(([name, value]) => [
          name,
          { getFormValueFromState: () => value }
        ])
      )
    }
    const request = {
      headers: {},
      info: { host: 'localhost:3000' },
      server: { info: { protocol: 'http' } },
      logger: { error: jest.fn() },
      app: {
        tenant: {
          lpa: { name: 'Test LPA', email: 'lpa@example.com' },
          notify: {
            apiKey: 'api-key',
            applicationReceivedTemplateId: 'applicant-template-id',
            applicationReceivedLpaTemplateId: LPA_TEMPLATE_ID
          }
        }
      }
    }
    const context = {
      referenceNumber: 'ABC-123-XYZ',
      state: {},
      relevantState: {}
    }

    /** Submit at `now` and return the personalisation sent to the LPA. */
    async function lpaPersonalisationAt(now) {
      jest.setSystemTime(new Date(now))
      await outputService.submit(context, request, model)
      const call = sendNotifyEmail.mock.calls.find(
        ([, , templateId]) => templateId === LPA_TEMPLATE_ID
      )
      expect(call).toBeDefined()
      return call[1]
    }

    beforeEach(() => {
      jest.useFakeTimers({ doNotFake: ['nextTick'] })
      jest.clearAllMocks()
      config.set('exportLinkLifetimeMs', 7 * DAY_MS)
      createSignedExportUrl.mockReturnValue('https://example.com/export.csv')
      buildCsvForReference.mockResolvedValue({ byteLength: 2048 })
    })

    afterEach(() => {
      jest.useRealTimers()
      config.set('exportLinkLifetimeMs', originalLifetime)
    })

    test('sends the link expiry date and time separately, in UK time', async () => {
      const personalisation = await lpaPersonalisationAt('2030-06-10T13:05:00Z')

      expect(personalisation).toMatchObject({
        reference_number: 'ABC-123-XYZ',
        download_link: 'https://example.com/export.csv',
        file_size: '2 KB',
        // 13:05 UTC is 14:05 BST
        csv_link_expiry_date: '17 June 2030',
        csv_link_expiry_time: '2:05pm'
      })
    })

    test('uses the configured exportLinkLifetimeMs', async () => {
      config.set('exportLinkLifetimeMs', DAY_MS)

      const personalisation = await lpaPersonalisationAt('2030-06-10T13:05:00Z')

      expect(personalisation.csv_link_expiry_date).toBe('11 June 2030')
      expect(personalisation.csv_link_expiry_time).toBe('2:05pm')
    })

    test('handles the change from BST to GMT', async () => {
      // 09:30 UTC is 10:30 BST now, but 09:30 GMT a week later
      const personalisation = await lpaPersonalisationAt('2030-10-20T09:30:00Z')

      expect(personalisation.csv_link_expiry_date).toBe('27 October 2030')
      expect(personalisation.csv_link_expiry_time).toBe('9:30am')
    })

    test('uses the UK date when UK time is past midnight', async () => {
      // 23:30 UTC is 00:30 BST the next day
      const personalisation = await lpaPersonalisationAt('2030-06-10T23:30:00Z')

      expect(personalisation.csv_link_expiry_date).toBe('18 June 2030')
      expect(personalisation.csv_link_expiry_time).toBe('12:30am')
    })

    test('still sends the expiry when the CSV size cannot be computed', async () => {
      buildCsvForReference.mockRejectedValue(new Error('boom'))

      const personalisation = await lpaPersonalisationAt('2030-01-10T12:00:00Z')

      expect(personalisation.file_size).toBe('N/A')
      expect(personalisation.csv_link_expiry_date).toBe('17 January 2030')
      expect(personalisation.csv_link_expiry_time).toBe('12:00pm')
    })
  })
})
