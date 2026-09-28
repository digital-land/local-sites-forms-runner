import { FirstUnitsReadyOnSiteController } from '~/src/server/first-units-ready-on-site/controller.js'

jest.mock('@defra/forms-engine-plugin/controllers/index.js', () => ({
  QuestionPageController: class {
    getViewModel(request, context) {
      return { request, context, base: true }
    }
  }
}))

const FIELD_NAME = 'firstUnitsReadyOnSite'
const LABEL = 'First units ready date'

describe('FirstUnitsReadyOnSiteController', () => {
  test('rewrites the missing month message', () => {
    const controller = new FirstUnitsReadyOnSiteController()
    const context = {
      errors: [
        {
          name: `${FIELD_NAME}__month`,
          text: 'When do you expect the first units to be ready on site? must include a month',
          context: {}
        }
      ]
    }

    controller.getViewModel({}, context)

    expect(context.errors[0].text).toBe(`${LABEL} must include a month`)
  })

  test('rewrites the missing year message', () => {
    const controller = new FirstUnitsReadyOnSiteController()
    const context = {
      errors: [
        {
          name: `${FIELD_NAME}__year`,
          text: 'When do you expect the first units to be ready on site? must include a year',
          context: {}
        }
      ]
    }

    controller.getViewModel({}, context)

    expect(context.errors[0].text).toBe(`${LABEL} must include a year`)
  })

  test('rewrites the invalid date (e.g. month 13) message', () => {
    const controller = new FirstUnitsReadyOnSiteController()
    const context = {
      errors: [
        {
          name: `${FIELD_NAME}__month`,
          text: 'When do you expect the first units to be ready on site? must be a real date',
          context: { limit: 12, value: 13 }
        }
      ]
    }

    controller.getViewModel({}, context)

    expect(context.errors[0].text).toBe(`${LABEL} must be a real date`)
  })

  test('rewrites the past-date message, identified by a Date limit', () => {
    const controller = new FirstUnitsReadyOnSiteController()
    const context = {
      errors: [
        {
          name: `${FIELD_NAME}__month`,
          text: 'When do you expect the first units to be ready on site? must be the same as or after 1 September 2026',
          context: { limit: new Date('2026-09-01') }
        }
      ]
    }

    controller.getViewModel({}, context)

    expect(context.errors[0].text).toBe(`${LABEL} must be in the future`)
  })

  test('leaves errors for other fields untouched', () => {
    const controller = new FirstUnitsReadyOnSiteController()
    const context = {
      errors: [{ name: 'someOtherField', text: 'Default message', context: {} }]
    }

    controller.getViewModel({}, context)

    expect(context.errors[0].text).toBe('Default message')
  })

  test('does not throw when context.errors is undefined', () => {
    const controller = new FirstUnitsReadyOnSiteController()

    expect(() => controller.getViewModel({}, {})).not.toThrow()
  })

  test('calls the base getViewModel and returns its result', () => {
    const controller = new FirstUnitsReadyOnSiteController()
    const request = { some: 'request' }
    const context = { errors: [] }

    const result = controller.getViewModel(request, context)

    expect(result).toEqual({ request, context, base: true })
  })
})
