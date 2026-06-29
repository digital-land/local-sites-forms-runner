import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'

const YAR_KEY = 'addressLookupJourney'

/**
 * The "Find the new site" map page. Default rendering, but its Back link
 * returns to the exact address-lookup sub-step the user came through
 * (?step=select|confirm|manual). When the user reached the map via
 * "Draw on a map" there is no journey step, so the engine's default
 * previous-page back link is used (the choice page).
 */
export class FindTheNewSiteController extends QuestionPageController {
  getBackLink(request, context) {
    const journey = request.yar.get(YAR_KEY) ?? {}
    if (journey.lastStep) {
      return {
        text: 'Back',
        href: `${this.getHref('/find-an-address')}?step=${journey.lastStep}`
      }
    }
    return super.getBackLink(request, context)
  }
}
