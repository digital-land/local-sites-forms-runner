import { TenantsMoveOutController } from '~/src/server/tenants-move-out/controller.js'

jest.mock('@defra/forms-engine-plugin/controllers/index.js', () => ({
  QuestionPageController: class {
    getViewModel(request, context) {
      return { request, context, base: true }
    }
  }
}))

const FIELD_NAME = 'tenantsMoveOut'
const TITLE = 'When are tenants expected to move out of the site?'
const LABEL = 'Move out date'
const EMPTY_TEXT = 'Enter the date tenants are expected to move out'

describe('TenantsMoveOutController', () => {
  test('asks for the date when month and year are both blank', () => {
    const controller = new TenantsMoveOutController()
    const context = {
      payload: { [`${FIELD_NAME}__month`]: '', [`${FIELD_NAME}__year`]: '' },
      errors: [
        {
          name: `${FIELD_NAME}__month`,
          text: `${TITLE} must include a month`,
          context: {}
        },
        {
          name: `${FIELD_NAME}__year`,
          text: `${TITLE} must include a year`,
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

  test('rewrites the missing year message when only the month is given', () => {
    const controller = new TenantsMoveOutController()
    const context = {
      payload: {
        [`${FIELD_NAME}__month`]: '3',
        [`${FIELD_NAME}__year`]: ''
      },
      errors: [
        {
          name: `${FIELD_NAME}__year`,
          text: `${TITLE} must include a year`,
          context: {}
        }
      ]
    }

    controller.getViewModel({}, context)

    expect(context.errors[0].text).toBe(`${LABEL} must include a year`)
  })

  test('rewrites the past-date message, identified by a Date limit', () => {
    const controller = new TenantsMoveOutController()
    const context = {
      payload: {
        [`${FIELD_NAME}__month`]: '1',
        [`${FIELD_NAME}__year`]: '2020'
      },
      errors: [
        {
          name: `${FIELD_NAME}__month`,
          text: `${TITLE} must be the same as or after 1 September 2026`,
          context: { limit: new Date('2026-09-01') }
        }
      ]
    }

    controller.getViewModel({}, context)

    expect(context.errors[0].text).toBe(`${LABEL} must be in the future`)
  })
})
