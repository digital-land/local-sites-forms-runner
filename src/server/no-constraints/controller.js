import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'

/**
 * "Our records show there are no constraints on your site" page.
 *
 * YesNoField `noConstraints` ("Do you know of any constraints on your site?").
 * Routing is fully declarative via page conditions + the V2 relevance walk:
 * Yes makes `/explain-constraints` relevant; No falls through to
 * `/what-is-site-currently-used-for`. The only override needed is the back link.
 */
export class NoConstraintsController extends QuestionPageController {
  /**
   * This page is reached via a redirect from the constraints list rather than the
   * relevance walk, so `context.paths` has no prior entry and the default back
   * link is missing/wrong. Point Back at the site-location page (ticket 63).
   */
  getBackLink() {
    return { text: 'Back', href: '/call-for-sites/find-the-new-site' }
  }
}
