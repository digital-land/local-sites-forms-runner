// Imported from the controller module directly (not controllers/index.js):
// the index sits inside the engine's internal import cycle and its
// SummaryPageController binding is still undefined when this class evaluates.
import { SummaryPageController } from '@defra/forms-engine-plugin/controllers/SummaryPageController.js'

import { getConstraintMeta } from '~/src/server/constraints/metadata.js'

const SUMMARY_PATH = '/call-for-sites/summary'
const QUESTION_PATH = '/call-for-sites/constraint-question'

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

/**
 * Human-readable label for a constraint dataset slug, e.g. 'green-belt' ->
 * 'Green belt', honouring level labels for composite slugs ('flood-risk-zone:3b').
 */
function constraintLabel(slug) {
  const sep = slug.indexOf(':')
  const base = sep === -1 ? slug : slug.slice(0, sep)
  const level = sep === -1 ? undefined : slug.slice(sep + 1)
  const meta = getConstraintMeta(slug)
  const phrase =
    level && meta.levelLabels?.[level]
      ? meta.levelLabels[level]
      : base.replace(/-/g, ' ')
  return phrase.charAt(0).toUpperCase() + phrase.slice(1)
}

/**
 * A govuk-summary-list row for one found constraint group, showing the user's
 * mitigation answer with a Change link back to the question page (and from
 * there back to the summary via returnUrl).
 */
function constraintRow(group, mitigation) {
  const label = `${constraintLabel(group.slug)} constraint`
  const answer = mitigation[group.slug]

  let html = 'Not provided'
  if (answer?.mitigate === 'no') {
    html = 'Will not mitigate'
  } else if (answer?.mitigate === 'yes') {
    html = answer.detail
      ? `Will mitigate — ${escapeHtml(answer.detail)}`
      : 'Will mitigate'
  }

  const href = `${QUESTION_PATH}?type=${encodeURIComponent(group.slug)}&returnUrl=${encodeURIComponent(SUMMARY_PATH)}`

  return {
    key: { text: label },
    value: { classes: 'app-prose-scope', html },
    actions: {
      items: [
        {
          href,
          text: 'Change',
          classes: 'govuk-link--no-visited-state',
          visuallyHiddenText: label
        }
      ]
    }
  }
}

/**
 * Check-your-answers page. Extends the engine's summary controller to surface
 * the constraints sub-flow answers, which live in custom state keys
 * (constraintsFound / constraintMitigation) rather than form components and so
 * are invisible to the stock summary — and to drop the constraintsPresent
 * bookkeeping field, which is not a user answer.
 */
export class CheckYourAnswersController extends SummaryPageController {
  getSummaryViewModel(request, context) {
    const viewModel = super.getSummaryViewModel(request, context)
    const { state } = context

    // details[i].items maps 1:1 onto checkAnswers[i].summaryList.rows, so a
    // shared index keeps both structures (display + submission data) in sync.
    viewModel.details.forEach((detail, sectionIndex) => {
      const index = detail.items.findIndex(
        (item) => item.name === 'constraintsPresent'
      )
      if (index === -1) {
        return
      }

      const constraintRows = state.constraintsPresent
        ? (state.constraintsFound ?? []).map((group) =>
            constraintRow(group, state.constraintMitigation ?? {})
          )
        : []

      detail.items.splice(index, 1)
      viewModel.checkAnswers[sectionIndex]?.summaryList.rows.splice(
        index,
        1,
        ...constraintRows
      )
    })

    this.addSiteMiniMap(viewModel, state)

    return viewModel
  }

  /**
   * Append a mini-map container to the drawn-boundary row's value and expose
   * the site GeoJSON to the view, which loads summary-map.js to render a
   * non-interactive thumbnail of the site. Without JS the row keeps its
   * textual answer only.
   */
  addSiteMiniMap(viewModel, state) {
    const features = state.geoSpatialCoordinates
    if (!Array.isArray(features) || !features.length) {
      return
    }

    viewModel.details.forEach((detail, sectionIndex) => {
      const index = detail.items.findIndex(
        (item) => item.name === 'geoSpatialCoordinates'
      )
      if (index === -1) {
        return
      }

      const row = viewModel.checkAnswers[sectionIndex]?.summaryList.rows[index]
      if (!row?.value) {
        return
      }

      row.value.html =
        `${row.value.html}` +
        '<div class="app-summary-map">' +
        '<div id="summary-site-map" class="app-summary-map__canvas" aria-hidden="true"></div>' +
        '<img id="summary-site-map-print" class="app-summary-map__print" alt="">' +
        '</div>'
    })

    viewModel.siteGeoJSON = { type: 'FeatureCollection', features }
  }
}
