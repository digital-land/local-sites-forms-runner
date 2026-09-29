import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'

import {
  findEntity,
  entitySummaryRows
} from '~/src/server/constraints/grouping.js'
import {
  getConstraintMeta,
  isKnownConstraintSlug
} from '~/src/server/constraints/metadata.js'
import { safeReturnUrl } from '~/src/server/common/helpers/return-url.js'

const VIEW = 'constraints/question'
const LIST_PATH = '/call-for-sites/which-constraints-apply'
const MITIGATION_PATH = '/call-for-sites/constraint-mitigation'

/**
 * Screen 1 of the per-constraint mitigation flow: "A <type> constraint may apply
 * to your site" + the entity's reference (and name, if it has one) + "Will you
 * mitigate this constraint?".
 *
 * Each page covers a single constraint entity, carried in the
 * `?entity=<entity-id>` query param. The grouped constraints (with their
 * entities) were persisted into state.constraintsFound by the list page
 * (ConstraintsPageController). Answers are stored in state.constraintMitigation,
 * keyed by entity id.
 */
export class ConstraintQuestionController extends QuestionPageController {
  /**
   * Look up the requested constraint entity, and the constraint group it
   * belongs to, from state. The entity id comes from `?entity=` on GET or the
   * hidden `entity` field on POST. `group` and `entity` are undefined when the
   * id doesn't match an entity found for the site.
   * @returns {{ group?: object, entity?: object, returnUrl?: string }}
   */
  getEntity(request, context) {
    const id = request.query.entity ?? request.payload?.entity
    const { group, entity } = findEntity(context.state?.constraintsFound, id)
    const returnUrl = safeReturnUrl(request.query.returnUrl)
    return { group, entity, returnUrl }
  }

  buildViewModel(group, entity, { mitigate, error, returnUrl } = {}) {
    const meta = getConstraintMeta(group.slug)
    const rows = entitySummaryRows(entity, meta.nameLabel)

    return {
      entity: entity.id,
      pageTitle: meta.titleSingular,
      rows,
      mitigate,
      error,
      backLink: { text: 'Back', href: returnUrl ?? LIST_PATH }
    }
  }

  makeGetRouteHandler() {
    return (request, context, h) => {
      const { group, entity, returnUrl } = this.getEntity(request, context)
      if (!entity) {
        return h.redirect(LIST_PATH)
      }

      const prior = context.state?.constraintMitigation?.[entity.id]
      return h.view(
        VIEW,
        this.buildViewModel(group, entity, {
          mitigate: prior?.mitigate,
          returnUrl
        })
      )
    }
  }

  makePostRouteHandler() {
    return async (request, context, h) => {
      const { group, entity, returnUrl } = this.getEntity(request, context)
      if (!entity) {
        return h.redirect(LIST_PATH)
      }

      const mitigate = request.payload?.mitigate
      if (mitigate !== 'yes' && mitigate !== 'no') {
        return h.view(
          VIEW,
          this.buildViewModel(group, entity, {
            error: 'Select yes if you will mitigate this constraint',
            returnUrl
          })
        )
      }

      // Persist the answer. "No" keeps no detail; "Yes" preserves any existing
      // detail (entered on screen 2) so re-answering Yes doesn't wipe it.
      const existing = context.state?.constraintMitigation ?? {}
      const priorDetail = existing[entity.id]?.detail
      const answer =
        mitigate === 'yes'
          ? { mitigate, ...(priorDetail ? { detail: priorDetail } : {}) }
          : { mitigate }

      await this.setState(request, {
        ...context.state,
        constraintMitigation: { ...existing, [entity.id]: answer }
      })

      if (mitigate === 'no') {
        return h.redirect(returnUrl ?? LIST_PATH)
      }
      // Only ever redirect to the mitigation page for an entity found in state
      // under a known constraint type — the `entity` param must not be able to
      // steer the redirect elsewhere.
      if (!isKnownConstraintSlug(group.slug)) {
        return h.redirect(LIST_PATH)
      }
      const returnQuery = returnUrl
        ? `&returnUrl=${encodeURIComponent(returnUrl)}`
        : ''
      return h.redirect(
        `${MITIGATION_PATH}?entity=${encodeURIComponent(entity.id)}${returnQuery}`
      )
    }
  }
}
