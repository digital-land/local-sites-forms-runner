import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'

import {
  findEntity,
  entitySummaryRows
} from '~/src/server/constraints/grouping.js'
import { getConstraintMeta } from '~/src/server/constraints/metadata.js'
import { safeReturnUrl } from '~/src/server/common/helpers/return-url.js'

const VIEW = 'constraints/mitigation'
const LIST_PATH = '/call-for-sites/which-constraints-apply'
const QUESTION_PATH = '/call-for-sites/constraint-question'
const MAX_LENGTH = 750

/**
 * Screen 2 of the per-constraint mitigation flow: "How will you mitigate the
 * <type> constraint?" + the entity's reference (and name, if it has one) + a
 * 750-character text area. Reached only when the user answered "Yes" on
 * screen 1.
 *
 * Each page covers a single constraint entity, carried in the
 * `?entity=<entity-id>` query param. The detail is stored in
 * state.constraintMitigation, keyed by entity id.
 */
export class ConstraintMitigationController extends QuestionPageController {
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

  buildViewModel(group, entity, { detail, error, returnUrl } = {}) {
    const meta = getConstraintMeta(group.slug)
    const rows = entitySummaryRows(entity, meta.nameLabel)
    const returnQuery = returnUrl
      ? `&returnUrl=${encodeURIComponent(returnUrl)}`
      : ''

    return {
      entity: entity.id,
      pageTitle: meta.detailTitleSingular,
      rows,
      detail,
      maxLength: MAX_LENGTH,
      error,
      backLink: {
        text: 'Back',
        href: `${QUESTION_PATH}?entity=${encodeURIComponent(entity.id)}${returnQuery}`
      }
    }
  }

  makeGetRouteHandler() {
    return (request, context, h) => {
      const { group, entity, returnUrl } = this.getEntity(request, context)
      if (!group) {
        return h.redirect(LIST_PATH)
      }

      const prior = context.state?.constraintMitigation?.[entity.id]
      return h.view(
        VIEW,
        this.buildViewModel(group, entity, {
          detail: prior?.detail,
          returnUrl
        })
      )
    }
  }

  makePostRouteHandler() {
    return async (request, context, h) => {
      const { group, entity, returnUrl } = this.getEntity(request, context)
      if (!group) {
        return h.redirect(LIST_PATH)
      }

      const detail = (request.payload?.detail ?? '').trim()

      if (!detail) {
        return h.view(
          VIEW,
          this.buildViewModel(group, entity, {
            error: 'Enter how you will mitigate the constraint',
            returnUrl
          })
        )
      }
      if (detail.length > MAX_LENGTH) {
        return h.view(
          VIEW,
          this.buildViewModel(group, entity, {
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
          [entity.id]: { mitigate: 'yes', detail }
        }
      })

      return h.redirect(returnUrl ?? LIST_PATH)
    }
  }
}
