import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'

import { getConstraintMeta } from '~/src/server/constraints/metadata.js'

const VIEW = 'constraints/mitigation'
const LIST_PATH = '/call-for-sites/which-constraints-apply'
const QUESTION_PATH = '/call-for-sites/constraint-question'
const SAVE_AND_EXIT = 'save-and-exit'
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
    return { slug, group }
  }

  buildViewModel(slug, group, { detail, error } = {}) {
    const meta = getConstraintMeta(slug)
    const plural = group.names.length > 1

    return {
      type: slug,
      pageTitle: plural ? meta.detailTitlePlural : meta.detailTitleSingular,
      detail,
      maxLength: MAX_LENGTH,
      error,
      backLink: {
        text: 'Back',
        href: `${QUESTION_PATH}?type=${encodeURIComponent(slug)}`
      },
      saveAndExit: SAVE_AND_EXIT
    }
  }

  makeGetRouteHandler() {
    return (request, context, h) => {
      const { slug, group } = this.getGroup(request, context)
      if (!group) {
        return h.redirect(LIST_PATH)
      }

      const prior = context.state?.constraintMitigation?.[slug]
      return h.view(
        VIEW,
        this.buildViewModel(slug, group, { detail: prior?.detail })
      )
    }
  }

  makePostRouteHandler() {
    return async (request, context, h) => {
      if (request.payload?.action === SAVE_AND_EXIT) {
        // Persist whatever was typed before leaving, so progress isn't lost.
        const { slug } = this.getGroup(request, context)
        const detail = (request.payload?.detail ?? '').trim()
        if (slug && detail) {
          const existing = context.state?.constraintMitigation ?? {}
          await this.setState(request, {
            ...context.state,
            constraintMitigation: {
              ...existing,
              [slug]: { mitigate: 'yes', detail }
            }
          })
        }
        return this.handleSaveAndExit(request, context, h)
      }

      const { slug, group } = this.getGroup(request, context)
      if (!group) {
        return h.redirect(LIST_PATH)
      }

      const detail = (request.payload?.detail ?? '').trim()

      if (!detail) {
        return h.view(
          VIEW,
          this.buildViewModel(slug, group, {
            error: 'Enter how you will mitigate this constraint'
          })
        )
      }
      if (detail.length > MAX_LENGTH) {
        return h.view(
          VIEW,
          this.buildViewModel(slug, group, {
            detail,
            error: `Your answer must be ${MAX_LENGTH} characters or fewer`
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

      return h.redirect(LIST_PATH)
    }
  }
}
