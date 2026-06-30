import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'

import { getConstraintMeta } from '~/src/server/constraints/metadata.js'

const VIEW = 'constraints/question'
const LIST_PATH = '/call-for-sites/which-constraints-apply'
const MITIGATION_PATH = '/call-for-sites/constraint-mitigation'
const SAVE_AND_EXIT = 'save-and-exit'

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
    return { slug, group }
  }

  buildViewModel(slug, group, { mitigate, error } = {}) {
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
      backLink: { text: 'Back', href: LIST_PATH },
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
        this.buildViewModel(slug, group, { mitigate: prior?.mitigate })
      )
    }
  }

  makePostRouteHandler() {
    return async (request, context, h) => {
      if (request.payload?.action === SAVE_AND_EXIT) {
        // Persist whatever was selected before leaving, so progress isn't lost.
        const { slug } = this.getGroup(request, context)
        const mitigate = request.payload?.mitigate
        if (slug && (mitigate === 'yes' || mitigate === 'no')) {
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
        }
        return this.handleSaveAndExit(request, context, h)
      }

      const { slug, group } = this.getGroup(request, context)
      if (!group) {
        return h.redirect(LIST_PATH)
      }

      const mitigate = request.payload?.mitigate
      if (mitigate !== 'yes' && mitigate !== 'no') {
        return h.view(
          VIEW,
          this.buildViewModel(slug, group, {
            error: 'Select yes if you will mitigate this constraint'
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
        return h.redirect(LIST_PATH)
      }
      return h.redirect(
        `${MITIGATION_PATH}?type=${encodeURIComponent(slug)}`
      )
    }
  }
}
