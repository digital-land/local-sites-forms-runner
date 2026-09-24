import { withCustomValidationMessages } from '~/src/server/common/helpers/custom-validation-message-controller.js'

/**
 * A minimal fake base class rather than a real QuestionPageController — the
 * mixin only ever reads `this.collection.fields` and calls
 * `super.getViewModel(request, context)`, so this is enough to unit test it
 * in isolation without constructing the engine's full page/model machinery.
 */
class FakeBase {
  constructor(fields) {
    this.collection = { fields }
  }

  getViewModel(request, context) {
    return { request, context, base: true }
  }
}

function controllerWithFields(fields) {
  const Controller = withCustomValidationMessages(FakeBase)
  return new Controller(fields)
}

describe('withCustomValidationMessages', () => {
  test('overrides error text using customValidationMessage (singular)', () => {
    const controller = controllerWithFields([
      {
        name: 'anyOtherConstraints',
        options: {
          customValidationMessage: 'Custom message'
        }
      }
    ])
    const context = {
      errors: [{ name: 'anyOtherConstraints', text: 'Default message' }]
    }

    controller.getViewModel({}, context)

    expect(context.errors[0].text).toBe('Custom message')
  })

  test('overrides error text using customValidationMessages[any.required] (plural) when no singular is set', () => {
    const controller = controllerWithFields([
      {
        name: 'anyOtherConstraints',
        options: {
          customValidationMessages: { 'any.required': 'Plural message' }
        }
      }
    ])
    const context = {
      errors: [{ name: 'anyOtherConstraints', text: 'Default message' }]
    }

    controller.getViewModel({}, context)

    expect(context.errors[0].text).toBe('Plural message')
  })

  test('prefers customValidationMessage over customValidationMessages when both are set', () => {
    const controller = controllerWithFields([
      {
        name: 'anyOtherConstraints',
        options: {
          customValidationMessage: 'Singular message',
          customValidationMessages: { 'any.required': 'Plural message' }
        }
      }
    ])
    const context = {
      errors: [{ name: 'anyOtherConstraints', text: 'Default message' }]
    }

    controller.getViewModel({}, context)

    expect(context.errors[0].text).toBe('Singular message')
  })

  test('leaves the error untouched when the field has no custom message configured', () => {
    const controller = controllerWithFields([
      { name: 'anyOtherConstraints', options: {} }
    ])
    const context = {
      errors: [{ name: 'anyOtherConstraints', text: 'Default message' }]
    }

    controller.getViewModel({}, context)

    expect(context.errors[0].text).toBe('Default message')
  })

  test('leaves the error untouched when no field matches its name', () => {
    const controller = controllerWithFields([
      { name: 'someOtherField', options: { customValidationMessage: 'x' } }
    ])
    const context = {
      errors: [{ name: 'anyOtherConstraints', text: 'Default message' }]
    }

    controller.getViewModel({}, context)

    expect(context.errors[0].text).toBe('Default message')
  })

  test('only rewrites the matching error, leaving other errors on the page alone', () => {
    const controller = controllerWithFields([
      { name: 'fieldA', options: { customValidationMessage: 'Message A' } },
      { name: 'fieldB', options: {} }
    ])
    const context = {
      errors: [
        { name: 'fieldA', text: 'Default A' },
        { name: 'fieldB', text: 'Default B' }
      ]
    }

    controller.getViewModel({}, context)

    expect(context.errors[0].text).toBe('Message A')
    expect(context.errors[1].text).toBe('Default B')
  })

  test('does not throw when context.errors is undefined', () => {
    const controller = controllerWithFields([
      { name: 'anyOtherConstraints', options: { customValidationMessage: 'x' } }
    ])

    expect(() => controller.getViewModel({}, {})).not.toThrow()
  })

  test('does not throw when context.errors is empty', () => {
    const controller = controllerWithFields([
      { name: 'anyOtherConstraints', options: { customValidationMessage: 'x' } }
    ])

    expect(() => controller.getViewModel({}, { errors: [] })).not.toThrow()
  })

  test('calls the base getViewModel and returns its result', () => {
    const controller = controllerWithFields([])
    const request = { some: 'request' }
    const context = { errors: [], state: 'some state' }

    const result = controller.getViewModel(request, context)

    expect(result).toEqual({ request, context, base: true })
  })
})
