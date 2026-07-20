import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'

import {
  getConstraintMeta,
  isKnownConstraintSlug
} from '~/src/server/constraints/metadata.js'

const VIEW = 'constraints/question'
const LIST_PATH = '/call-for-sites/which-constraints-apply'
const MITIGATION_PATH = '/call-for-sites/constraint-mitigation'

/**
 * Optional return destination (e.g. the check-answers page's Change links pass
 * returnUrl=/call-for-sites/summary). Relative paths only, so the query param
 * can never redirect off-site.
 */
export function safeReturnUrl(raw) {
  return typeof raw === 'string' && raw.startsWith('/') && !raw.startsWith('//')
    ? raw
    : undefined
}

/**
 * Screen 1 of the per-constraint mitigation flow: "A <type> constraint may apply
 * to your site" + the area name(s) + "Will you mitigate this/these constraint(s)?".
 *
 * The constraint type is carried in the `?type=<dataset-slug>` query param. The
 * grouped constraints (with their names) were persisted into
 * state.constraintsFound by the list page (ConstraintsPageController).
 */
export class ConstraintQuestionController extends QuestionPageController {
  /**
   * Look up the grouped constraint for the requested type from state.
   */
  getGroup(request, context) {
    const slug = request.query.type ?? request.payload?.type
    const groups = context.state?.constraintsFound ?? []
    const group = groups.find((g) => g.slug === slug)
    const returnUrl = safeReturnUrl(request.query.returnUrl)
    return { slug, group, returnUrl }
  }

  buildViewModel(slug, group, { mitigate, error, returnUrl } = {}) {
    const meta = getConstraintMeta(slug)
    const plural = group.names.length > 1

    const rows = group.names.map((name, index) => ({
      key: { text: plural ? `${meta.nameLabel} ${index + 1}` : meta.nameLabel },
      value: { text: name }
    }))

    return {
      type: slug,
      pageTitle: plural ? meta.titlePlural : meta.titleSingular,
      rows,
      plural,
      mitigate,
      error,
      backLink: { text: 'Back', href: returnUrl ?? LIST_PATH }
    }
  }

  makeGetRouteHandler() {
    return (request, context, h) => {
      const { slug, group, returnUrl } = this.getGroup(request, context)
      if (!group) {
        return h.redirect(LIST_PATH)
      }

      const prior = context.state?.constraintMitigation?.[slug]
      return h.view(
        VIEW,
        this.buildViewModel(slug, group, {
          mitigate: prior?.mitigate,
          returnUrl
        })
      )
    }
  }

  makePostRouteHandler() {
    return async (request, context, h) => {
      const { slug, group, returnUrl } = this.getGroup(request, context)
      if (!group) {
        return h.redirect(LIST_PATH)
      }

      const mitigate = request.payload?.mitigate
      if (mitigate !== 'yes' && mitigate !== 'no') {
        return h.view(
          VIEW,
          this.buildViewModel(slug, group, {
            error: 'Select yes if you will mitigate this constraint',
            returnUrl
          })
        )
      }

      // Persist the answer. "No" keeps no detail; "Yes" preserves any existing
      // detail (entered on screen 2) so re-answering Yes doesn't wipe it.
      const existing = context.state?.constraintMitigation ?? {}
      const priorDetail = existing[slug]?.detail
      const answer =
        mitigate === 'yes'
          ? { mitigate, ...(priorDetail ? { detail: priorDetail } : {}) }
          : { mitigate }

      await this.setState(request, {
        ...context.state,
        constraintMitigation: { ...existing, [slug]: answer }
      })

      if (mitigate === 'no') {
        return h.redirect(returnUrl ?? LIST_PATH)
      }
      // Only ever redirect to the mitigation page for a known constraint slug —
      // the `type` param must not be able to steer the redirect elsewhere.
      if (!isKnownConstraintSlug(slug)) {
        return h.redirect(LIST_PATH)
      }
      const returnQuery = returnUrl
        ? `&returnUrl=${encodeURIComponent(returnUrl)}`
        : ''
      return h.redirect(
        `${MITIGATION_PATH}?type=${encodeURIComponent(slug)}${returnQuery}`
      )
    }
  }
}
