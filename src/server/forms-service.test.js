import Boom from '@hapi/boom'
import services from '~/src/server/forms-service.js'

const { formsService } = services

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
      jest.setSystemTime(new Date('2030-09-15T12:00:00Z'))

      const definition = await formsService.getFormDefinition(VALID_ID)
      const components = monthYearComponents(definition)

      expect(components.length).toBeGreaterThan(0)

      for (const component of components) {
        expect(component.options.earliestMonthYear).toBe('2030-09')
      }
    })

    test('definition is rebuilt when the month rolls over', async () => {
      jest.useFakeTimers({ doNotFake: ['nextTick'] })

      jest.setSystemTime(new Date('2030-09-30T23:00:00Z'))
      const before = await formsService.getFormDefinition(VALID_ID)

      for (const component of monthYearComponents(before)) {
        expect(component.options.earliestMonthYear).toBe('2030-10')
      }

      jest.setSystemTime(new Date('2030-10-01T01:00:00Z'))
      const after = await formsService.getFormDefinition(VALID_ID)

      for (const component of monthYearComponents(after)) {
        expect(component.options.earliestMonthYear).toBe('2030-10')
      }
    })

    test('definition is rebuilt when the year rolls over', async () => {
      jest.useFakeTimers({ doNotFake: ['nextTick'] })

      jest.setSystemTime(new Date('2030-12-31T23:00:00Z'))
      const before = await formsService.getFormDefinition(VALID_ID)

      for (const component of monthYearComponents(before)) {
        expect(component.options.earliestMonthYear).toBe('2030-12')
      }

      jest.setSystemTime(new Date('2031-01-01T01:00:00Z'))
      const after = await formsService.getFormDefinition(VALID_ID)

      for (const component of monthYearComponents(after)) {
        expect(component.options.earliestMonthYear).toBe('2031-01')
      }
    })

    test('metadata updatedAt changes when the month rolls over', async () => {
      jest.useFakeTimers({ doNotFake: ['nextTick'] })

      jest.setSystemTime(new Date('2030-06-15T12:00:00Z'))
      const before = await formsService.getFormMetadata(VALID_SLUG)

      jest.setSystemTime(new Date('2030-07-01T01:00:00Z'))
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
})
