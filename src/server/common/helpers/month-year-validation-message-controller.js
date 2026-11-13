import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'

/**
 * MonthYearField never reads any customValidationMessage(s) option for its
 * own date errors — those come from a Joi custom validator attached directly
 * to the field (getValidatorMonthYear in the engine), which only ever uses
 * the engine's default message templates, always prefixed with the full
 * question title. This factory builds a controller that rewrites those
 * messages to use a shorter label instead of the full question title.
 * @param {string} fieldName - the MonthYearField component's name
 * @param {string} label - short label to prefix each message with, e.g.
 * "Ready for development date"
 * @param {object} [options]
 * @param {string} [options.emptyText] - message to show instead when both
 * month and year are left blank — the engine otherwise only reports the
 * missing month
 * @param {*} [options.Base] - base class to extend, overridable in tests so
 * the message-rewriting logic can be exercised without constructing a real
 * QuestionPageController
 */
export function createMonthYearMessageController(
  fieldName,
  label,
  { emptyText, Base = QuestionPageController } = {}
) {
  const messageOverrides = [
    { suffix: 'must include a month', text: `${label} must include a month` },
    { suffix: 'must include a year', text: `${label} must include a year` },
    { suffix: 'must be a real date', text: `${label} must be a real date` }
  ]

  const isThisField = (error) =>
    error.name === fieldName ||
    error.name === `${fieldName}__month` ||
    error.name === `${fieldName}__year`

  const isBlank = (value) => value === undefined || String(value).trim() === ''

  return class extends Base {
    getViewModel(request, context, translator) {
      const payload = context.payload ?? {}
      const isEmpty =
        emptyText !== undefined &&
        isBlank(payload[`${fieldName}__month`]) &&
        isBlank(payload[`${fieldName}__year`])

      if (isEmpty && context.errors?.some(isThisField)) {
        // Keep a single error for the field, pointing at the month input
        const [first] = context.errors.filter(isThisField)
        first.text = emptyText
        context.errors = context.errors.filter(
          (error) => !isThisField(error) || error === first
        )
        return super.getViewModel(request, context, translator)
      }

      context.errors?.forEach((error) => {
        if (!isThisField(error)) {
          return
        }

        // Joi's error.context.key names the first peer key (the month
        // subfield), not the parent field name passed to helpers.error() —
        // the limit (a Date) is only ever set on the date.min/date.max
        // branches of the custom validator, and this field has no
        // latestMonthYear, so a limit here always means "date is in the
        // past".
        if (error.context?.limit instanceof Date) {
          error.text = `${label} must be in the future`
          return
        }

        const override = messageOverrides.find(({ suffix }) =>
          error.text.endsWith(suffix)
        )
        if (override) {
          error.text = override.text
        }
      })
      return super.getViewModel(request, context, translator)
    }
  }
}
