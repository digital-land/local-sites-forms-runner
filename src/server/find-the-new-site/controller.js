import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'

import { safeReturnUrl } from '~/src/server/common/helpers/return-url.js'
import { withCustomValidationMessages } from '~/src/server/common/helpers/custom-validation-message-controller.js'

const YAR_KEY = 'addressLookupJourney'
const COMPONENT = 'appliedSite'
const DESCRIPTION_REQUIRED_MESSAGE = 'Enter a site name or description'

/**
 * Where the constraints list stores a pending check-your-answers return
 * destination while the (re)drawn boundary is re-checked.
 */
export const CONSTRAINTS_RETURN_KEY = 'constraintsReturnUrl'

/**
 * The "Select the site boundary" map page. Default rendering, but its Back link
 * returns to the exact address-lookup sub-step the user came through
 * (?step=select|confirm|manual). When the user reached the map via
 * "Draw on a map" there is no journey step, so the engine's default
 * previous-page back link is used (the choice page).
 */
export class FindTheNewSiteController extends withCustomValidationMessages(
  QuestionPageController
) {
  constructor(model, pageDef) {
    super(model, pageDef)

    // Full-width layout so the map uses the full width of the page
    this.viewName = 'find-the-new-site'

    // GeospatialField.getErrors() hardcodes "Enter description for location
    // N" for the drawn shape's name/description field, ignoring any
    // customValidationMessage — the same class of engine bug
    // withCustomValidationMessages works around, but this one can't be
    // fixed that way: it's set on the "description" sub-error inside
    // collection.getViewErrors(), which the route handler calls *after*
    // getViewModel() returns, so rewriting context.errors there gets
    // clobbered by this method running afterwards. Wrapping the field
    // instance's own getErrors (rather than replacing it) keeps its
    // href-per-location logic intact and only overrides the text.
    const field = this.collection.fields.find(
      (item) => item.name === 'geoSpatialCoordinates'
    )
    if (field) {
      const originalGetErrors = field.getErrors.bind(field)
      // versions (v5 is getErrors(translator, errors)).
      field.getErrors = (...args) => {
        const fieldErrors = originalGetErrors(...args)
        fieldErrors?.forEach((err) => {
          if (err.name === 'description') {
            err.text = DESCRIPTION_REQUIRED_MESSAGE
          }
        })
        return fieldErrors
      }
    }
  }

  /**
   * Pass the chosen address's coordinate (from the address-lookup step) to the
   * view so the map can centre on it. Read client-side in maps.js.
   */
  getViewModel(request, context, translator) {
    const viewModel = super.getViewModel(request, context, translator)
    const easting = Number(context.state?.[`${COMPONENT}__easting`])
    const northing = Number(context.state?.[`${COMPONENT}__northing`])
    if (
      Number.isFinite(easting) &&
      Number.isFinite(northing) &&
      easting &&
      northing
    ) {
      viewModel.mapInitialCenter = { easting, northing }
    }
    return viewModel
  }

  getBackLink(request, context, t) {
    const journey = request.yar.get(YAR_KEY) ?? {}
    if (journey.lastStep) {
      return {
        text: 'Back',
        href: `${this.getHref('/find-an-address')}?step=${journey.lastStep}`
      }
    }
    return super.getBackLink(request, context, t)
  }

  /**
   * A (re)drawn boundary must go through the constraints check before any
   * return to check-your-answers — the engine would otherwise honour returnUrl
   * and jump straight back to the summary with stale constraint results. Stash
   * the return intent for the constraints list to consume once every found
   * constraint is answered.
   */
  proceed(request, h, nextPath) {
    const returnUrl = safeReturnUrl(request.query.returnUrl)
    if (returnUrl) {
      request.yar.set(CONSTRAINTS_RETURN_KEY, returnUrl)
      return h.redirect(this.getHref(nextPath ?? '/which-constraints-apply'))
    }
    return super.proceed(request, h, nextPath)
  }
}
