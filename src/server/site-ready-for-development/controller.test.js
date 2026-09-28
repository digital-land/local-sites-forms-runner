import { SiteReadyForDevelopmentController } from '~/src/server/site-ready-for-development/controller.js'

jest.mock('@defra/forms-engine-plugin/controllers/index.js', () => ({
  QuestionPageController: class {
    getViewModel(request, context) {
      return { request, context, base: true }
    }
  }
}))

const FIELD_NAME = 'siteReadyForDevelopment'
const LABEL = 'Ready for development date'

describe('SiteReadyForDevelopmentController', () => {
  test('rewrites the missing month message', () => {
    const controller = new SiteReadyForDevelopmentController()
    const context = {
      errors: [
        {
          name: `${FIELD_NAME}__month`,
          text: 'When do you expect the site to be ready for development? must include a month',
          context: {}
        }
      ]
    }

    controller.getViewModel({}, context)

    expect(context.errors[0].text).toBe(`${LABEL} must include a month`)
  })

  test('rewrites the missing year message', () => {
    const controller = new SiteReadyForDevelopmentController()
    const context = {
      errors: [
        {
          name: `${FIELD_NAME}__year`,
          text: 'When do you expect the site to be ready for development? must include a year',
          context: {}
        }
      ]
    }

    controller.getViewModel({}, context)

    expect(context.errors[0].text).toBe(`${LABEL} must include a year`)
  })

  test('rewrites the invalid date (e.g. month 13) message', () => {
    const controller = new SiteReadyForDevelopmentController()
    const context = {
      errors: [
        {
          name: `${FIELD_NAME}__month`,
          text: 'When do you expect the site to be ready for development? must be a real date',
          context: { limit: 12, value: 13 }
        }
      ]
    }

    controller.getViewModel({}, context)

    expect(context.errors[0].text).toBe(`${LABEL} must be a real date`)
  })

  test('rewrites the past-date message, identified by a Date limit', () => {
    const controller = new SiteReadyForDevelopmentController()
    const context = {
      errors: [
        {
          name: `${FIELD_NAME}__month`,
          text: 'When do you expect the site to be ready for development? must be the same as or after 1 September 2026',
          context: { limit: new Date('2026-09-01') }
        }
      ]
    }

    controller.getViewModel({}, context)

    expect(context.errors[0].text).toBe(`${LABEL} must be in the future`)
  })

  test('does not treat a numeric limit as a past-date error', () => {
    const controller = new SiteReadyForDevelopmentController()
    const context = {
      errors: [
        {
          name: `${FIELD_NAME}__month`,
          text: 'must be a real date',
          context: { limit: 12 }
        }
      ]
    }

    controller.getViewModel({}, context)

    expect(context.errors[0].text).toBe(`${LABEL} must be a real date`)
  })

  test('leaves errors for other fields untouched', () => {
    const controller = new SiteReadyForDevelopmentController()
    const context = {
      errors: [{ name: 'someOtherField', text: 'Default message', context: {} }]
    }

    controller.getViewModel({}, context)

    expect(context.errors[0].text).toBe('Default message')
  })

  test('does not throw when context.errors is undefined', () => {
    const controller = new SiteReadyForDevelopmentController()

    expect(() => controller.getViewModel({}, {})).not.toThrow()
  })

  test('calls the base getViewModel and returns its result', () => {
    const controller = new SiteReadyForDevelopmentController()
    const request = { some: 'request' }
    const context = { errors: [] }

    const result = controller.getViewModel(request, context)

    expect(result).toEqual({ request, context, base: true })
  })
})
