import { CurrentLeasesExpireController } from '~/src/server/current-leases-expire/controller.js'

jest.mock('@defra/forms-engine-plugin/controllers/index.js', () => ({
  QuestionPageController: class {
    getViewModel(request, context) {
      return { request, context, base: true }
    }
  }
}))

const FIELD_NAME = 'currentLeasesExpire'
const LABEL = 'Lease expiry date'
const EMPTY_TEXT = 'Enter the date the current leases expire'

describe('CurrentLeasesExpireController', () => {
  test('asks for the date when month and year are both blank', () => {
    const controller = new CurrentLeasesExpireController()
    const context = {
      payload: { [`${FIELD_NAME}__month`]: '', [`${FIELD_NAME}__year`]: '' },
      errors: [
        {
          name: `${FIELD_NAME}__month`,
          text: 'When do the current leases expire? must include a month',
          context: {}
        },
        {
          name: `${FIELD_NAME}__year`,
          text: 'When do the current leases expire? must include a year',
          context: {}
        }
      ]
    }

    controller.getViewModel({}, context)

    expect(context.errors).toEqual([
      expect.objectContaining({
        name: `${FIELD_NAME}__month`,
        text: EMPTY_TEXT
      })
    ])
  })

  test('asks for the date when the fields are missing from the payload', () => {
    const controller = new CurrentLeasesExpireController()
    const context = {
      payload: {},
      errors: [
        {
          name: `${FIELD_NAME}__month`,
          text: 'When do the current leases expire? must include a month',
          context: {}
        }
      ]
    }

    controller.getViewModel({}, context)

    expect(context.errors[0].text).toBe(EMPTY_TEXT)
  })

  test('rewrites the missing month message when only the year is given', () => {
    const controller = new CurrentLeasesExpireController()
    const context = {
      payload: {
        [`${FIELD_NAME}__month`]: '',
        [`${FIELD_NAME}__year`]: '2030'
      },
      errors: [
        {
          name: `${FIELD_NAME}__month`,
          text: 'When do the current leases expire? must include a month',
          context: {}
        }
      ]
    }

    controller.getViewModel({}, context)

    expect(context.errors[0].text).toBe(`${LABEL} must include a month`)
  })

  test('rewrites the past-date message, identified by a Date limit', () => {
    const controller = new CurrentLeasesExpireController()
    const context = {
      payload: {
        [`${FIELD_NAME}__month`]: '1',
        [`${FIELD_NAME}__year`]: '2020'
      },
      errors: [
        {
          name: `${FIELD_NAME}__month`,
          text: 'When do the current leases expire? must be the same as or after 1 September 2026',
          context: { limit: new Date('2026-09-01') }
        }
      ]
    }

    controller.getViewModel({}, context)

    expect(context.errors[0].text).toBe(`${LABEL} must be in the future`)
  })

  test('leaves errors for other fields untouched when the date is blank', () => {
    const controller = new CurrentLeasesExpireController()
    const context = {
      payload: {},
      errors: [{ name: 'someOtherField', text: 'Default message', context: {} }]
    }

    controller.getViewModel({}, context)

    expect(context.errors).toEqual([
      { name: 'someOtherField', text: 'Default message', context: {} }
    ])
  })

  test('does not throw when context.errors is undefined', () => {
    const controller = new CurrentLeasesExpireController()

    expect(() => controller.getViewModel({}, {})).not.toThrow()
  })
})
