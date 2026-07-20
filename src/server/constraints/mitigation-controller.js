import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'

import { getConstraintMeta } from '~/src/server/constraints/metadata.js'
import { safeReturnUrl } from '~/src/server/constraints/question-controller.js'

const VIEW = 'constraints/mitigation'
const LIST_PATH = '/call-for-sites/which-constraints-apply'
const QUESTION_PATH = '/call-for-sites/constraint-question'
const MAX_LENGTH = 750

/**
 * Screen 2 of the per-constraint mitigation flow: "How will you mitigate the
 * <type> constraint(s)?" + a 750-character text area. Reached only when the user
 * answered "Yes" on screen 1. The type is carried in `?type=<dataset-slug>`.
 */
export class ConstraintMitigationController extends QuestionPageController {
  getGroup(request, context) {
    const slug = request.query.type ?? request.payload?.type
    const groups = context.state?.constraintsFound ?? []
    const group = groups.find((g) => g.slug === slug)
    const returnUrl = safeReturnUrl(request.query.returnUrl)
    return { slug, group, returnUrl }
  }

  buildViewModel(slug, group, { detail, error, returnUrl } = {}) {
    const meta = getConstraintMeta(slug)
    const plural = group.names.length > 1
    const returnQuery = returnUrl
      ? `&returnUrl=${encodeURIComponent(returnUrl)}`
      : ''

    return {
      type: slug,
      pageTitle: plural ? meta.detailTitlePlural : meta.detailTitleSingular,
      detail,
      maxLength: MAX_LENGTH,
      error,
      backLink: {
        text: 'Back',
        href: `${QUESTION_PATH}?type=${encodeURIComponent(slug)}${returnQuery}`
      }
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
        this.buildViewModel(slug, group, { detail: prior?.detail, returnUrl })
      )
    }
  }

  makePostRouteHandler() {
    return async (request, context, h) => {
      const { slug, group, returnUrl } = this.getGroup(request, context)
      if (!group) {
        return h.redirect(LIST_PATH)
      }

      const detail = (request.payload?.detail ?? '').trim()

      if (!detail) {
        return h.view(
          VIEW,
          this.buildViewModel(slug, group, {
            error: 'Enter how you will mitigate this constraint',
            returnUrl
          })
        )
      }
      if (detail.length > MAX_LENGTH) {
        return h.view(
          VIEW,
          this.buildViewModel(slug, group, {
            detail,
            error: `Your answer must be ${MAX_LENGTH} characters or fewer`,
            returnUrl
          })
        )
      }

      const existing = context.state?.constraintMitigation ?? {}
      await this.setState(request, {
        ...context.state,
        constraintMitigation: {
          ...existing,
          [slug]: { mitigate: 'yes', detail }
        }
      })

      return h.redirect(returnUrl ?? LIST_PATH)
    }
  }
}
