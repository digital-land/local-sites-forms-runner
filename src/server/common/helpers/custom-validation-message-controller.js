/**
 * Mixes into a QuestionPageController subclass to work around a gap in
 * Defra forms-engine-plugin - YesNoField always overwrites its "any.required"
 * message with a hardcoded "select yes or no" template, and RadiosField never
 * reads customValidationMessage(s) at all — both silently ignore whatever's
 * set in the form JSON, unlike EmailAddressField/TelephoneNumberField etc.
 *
 * This rewrites the rendered error text for any field on the page that
 * configures customValidationMessage or customValidationMessages['any.required'],
 * before the base controller builds the view model — both the inline field
 * error and the summary box read from the same context.errors this mutates.
 */
export function withCustomValidationMessages(Base) {
  return class extends Base {
    getViewModel(request, context, translator) {
      context.errors?.forEach((error) => {
        const field = this.collection.fields.find(
          (item) => item.name === error.name
        )
        const override =
          field?.options?.customValidationMessage ??
          field?.options?.customValidationMessages?.['any.required']

        if (override) {
          error.text = override
        }
      })

      return super.getViewModel(request, context, translator)
    }
  }
}
