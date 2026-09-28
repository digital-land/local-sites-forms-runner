import { SiteDevelopmentCompleteController } from '~/src/server/site-development-complete/controller.js'

jest.mock('@defra/forms-engine-plugin/controllers/index.js', () => ({
  QuestionPageController: class {
    getViewModel(request, context) {
      return { request, context, base: true }
    }
  }
}))

const FIELD_NAME = 'siteDevelopmentComplete'
const LABEL = 'Development completion date'

describe('SiteDevelopmentCompleteController', () => {
  test('rewrites the missing month message', () => {
    const controller = new SiteDevelopmentCompleteController()
    const context = {
      errors: [
        {
          name: `${FIELD_NAME}__month`,
          text: 'When do you expect the development to be complete? must include a month',
          context: {}
        }
      ]
    }

    controller.getViewModel({}, context)

    expect(context.errors[0].text).toBe(`${LABEL} must include a month`)
  })

  test('rewrites the missing year message', () => {
    const controller = new SiteDevelopmentCompleteController()
    const context = {
      errors: [
        {
          name: `${FIELD_NAME}__year`,
          text: 'When do you expect the development to be complete? must include a year',
          context: {}
        }
      ]
    }

    controller.getViewModel({}, context)

    expect(context.errors[0].text).toBe(`${LABEL} must include a year`)
  })

  test('rewrites the invalid date (e.g. month 13) message', () => {
    const controller = new SiteDevelopmentCompleteController()
    const context = {
      errors: [
        {
          name: `${FIELD_NAME}__month`,
          text: 'When do you expect the development to be complete? must be a real date',
          context: { limit: 12, value: 13 }
        }
      ]
    }

    controller.getViewModel({}, context)

    expect(context.errors[0].text).toBe(`${LABEL} must be a real date`)
  })

  test('rewrites the past-date message, identified by a Date limit', () => {
    const controller = new SiteDevelopmentCompleteController()
    const context = {
      errors: [
        {
          name: `${FIELD_NAME}__month`,
          text: 'When do you expect the development to be complete? must be the same as or after 1 September 2026',
          context: { limit: new Date('2026-09-01') }
        }
      ]
    }

    controller.getViewModel({}, context)

    expect(context.errors[0].text).toBe(`${LABEL} must be in the future`)
  })

  test('leaves errors for other fields untouched', () => {
    const controller = new SiteDevelopmentCompleteController()
    const context = {
      errors: [{ name: 'someOtherField', text: 'Default message', context: {} }]
    }

    controller.getViewModel({}, context)

    expect(context.errors[0].text).toBe('Default message')
  })

  test('does not throw when context.errors is undefined', () => {
    const controller = new SiteDevelopmentCompleteController()

    expect(() => controller.getViewModel({}, {})).not.toThrow()
  })

  test('calls the base getViewModel and returns its result', () => {
    const controller = new SiteDevelopmentCompleteController()
    const request = { some: 'request' }
    const context = { errors: [] }

    const result = controller.getViewModel(request, context)

    expect(result).toEqual({ request, context, base: true })
  })
})
