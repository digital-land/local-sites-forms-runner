// Imported from the controller module directly (not controllers/index.js):
// the index sits inside the engine's internal import cycle and its
// SummaryPageController binding is still undefined when this class evaluates.
import { SummaryPageController } from '@defra/forms-engine-plugin/controllers/SummaryPageController.js'

import { getConstraintMeta } from '~/src/server/constraints/metadata.js'

const SUMMARY_PATH = '/call-for-sites/summary'
const QUESTION_PATH = '/call-for-sites/constraint-question'

/**
 * Overrides for the visible row heading (key text) on specific engine-generated
 * summary rows, keyed by component name — the engine's default (the
 * component's question title, verbatim) is sometimes too long for a summary
 * row heading.
 */
export const SUMMARY_HEADING_OVERRIDES = {
  behalfOfSomeoneElse: 'Submitted on behalf of someone else',
  anyOtherConstraints: 'Aware of other constraints',
  explainConstraints: 'Other constraints details',
  currentSiteUsage: 'Site use',
  siteCurrentStatus: 'Site status',
  existingUseOfSiteWithLease: 'Existing uses with a lease',
  currentLeasesExpire: 'Lease expiry date',
  tenantsMoveOut: 'Move out date',
  nonResidentialFloorspace: 'Non-residential floorspace',
  landownerSupportsDevelopment: 'Landowner support',
  siteUsedForMultipleDevelopments:
    'Willing for site to be joined up with adjacent sites',
  siteMultipleOwners: 'Multiple land owners',
  siteMultipleOwnersAddress: 'Land owner names and addresses',
  anySiteAccessIssues: 'Access issues',
  existingVehicleAccess: 'Vehicle access',
  provideVehicleAccessExplanation: 'New vehicle access details',
  contaminationOrPollutionConstraints: 'Contamination or pollution constraints',
  dangerousSubstancesOnSite: 'Dangerous substances',
  anyOfTheseConstraintsApply: 'Additional constraints',
  provideDetailsOfConstraints: 'Additional constraints details',
  hasTheSiteBeenMarketed: 'Marketed site',
  howHasTheSiteBeenMarketed: 'Marketed site details',
  siteReadyForDevelopment: 'Ready for development date',
  firstUnitsReadyOnSite: 'First units ready date',
  siteDevelopmentComplete: 'Development completion date',
  additionalComments: 'Additional comments'
}

/**
 * Overrides for the "Change" link's visually-hidden text on specific
 * engine-generated summary rows, keyed by component name — the engine's
 * default (the component's title, verbatim) isn't always the clearest
 * context for screen reader users.
 */
export const VISUALLY_HIDDEN_TEXT_OVERRIDES = {
  behalfOfSomeoneElse: 'Submitted on behalf of someone else',
  behalfOfSomeoneElseType: 'Organisation',
  theirConnectionToSite: 'Connection to site',
  explainTheirConnection: 'Connection to site',
  theirTitle: 'their title',
  theirFirstName: 'their first name',
  theirLastName: 'their last name',
  theirOrganisation: 'their organisation',
  theirPhone: 'their phone number',
  theirEmail: 'their email address',
  describesYou: 'Organisation',
  yourMainConnectionToTheSite: 'Connection to site',
  otherSiteConnection: 'Connection to site',
  title: 'your title',
  firstName: 'your first name',
  lastName: 'your last name',
  organisation: 'your organisation',
  phoneNumber: 'your phone number',
  emailAddress: 'your email address',
  boundarySelect: 'Find site',
  appliedSite: 'Site address',
  geoSpatialCoordinates: 'Site name',
  anyOtherConstraints: 'Aware of other constraints',
  explainConstraints: 'Other constraints details',
  currentSiteUsage: 'Site use',
  provideUsageDescription: 'Other site use',
  siteCurrentStatus: 'Site status',
  existingUseOfSiteWithLease: 'Existing uses',
  currentLeasesExpire: 'Lease expiry date',
  tenantsMoveOut: 'Move out date',
  siteCouldBeUsedFor: 'Site could be used for',
  provideProposedUsageDescription: 'Other site uses',
  nonResidentialFloorspace: 'Non-residential floorspace',
  homesCreated: 'Homes created',
  landownerSupportsDevelopment: 'Landowner support',
  siteUsedForMultipleDevelopments: 'Joined with adjacent sites',
  siteMultipleOwners: 'Multiple land owners',
  siteMultipleOwnersAddress: 'Multiple land owner details',
  anySiteAccessIssues: 'Access issues',
  existingVehicleAccess: 'Vehicle access',
  provideVehicleAccessExplanation: 'New vehicle access details',
  contaminationOrPollutionConstraints: 'Contamination or pollution constraints',
  dangerousSubstancesOnSite: 'Dangerous substances',
  anyOfTheseConstraintsApply: 'Additional constraints',
  provideDetailsOfConstraints: 'Additional constraints details',
  hasTheSiteBeenMarketed: 'Marketed',
  howHasTheSiteBeenMarketed: 'Marketing details',
  siteReadyForDevelopment: 'Ready for development date',
  firstUnitsReadyOnSite: 'First units ready date',
  siteDevelopmentComplete: 'Development completion date',
  additionalComments: 'Additional comments'
}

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
function constraintRow(group, entity, mitigation) {
  const name = entity.name
    ? `${entity.reference}: ${entity.name}`
    : entity.reference
  const label = `${constraintLabel(group.slug)}: ${name}`
  const answer = mitigation[entity.id]

  let html = 'Not provided'
  if (answer?.mitigate === 'no') {
    html = 'Will not mitigate'
  } else if (answer?.mitigate === 'yes') {
    html = answer.detail
      ? `Will mitigate — ${escapeHtml(answer.detail)}`
      : 'Will mitigate'
  }

  const href = `${QUESTION_PATH}?entity=${encodeURIComponent(entity.id)}&returnUrl=${encodeURIComponent(SUMMARY_PATH)}`

  return {
    key: { text: label },
    value: { classes: 'app-prose-scope', html },
    actions: {
      items: [
        {
          href,
          text: 'Change',
          classes: 'govuk-link--no-visited-state',
          visuallyHiddenText: label + ' mitigation'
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
  getSummaryViewModel(request, context, translator) {
    const viewModel = super.getSummaryViewModel(request, context, translator)
    const { state } = context
    this.applyVisuallyHiddenTextOverrides(viewModel)
    this.applySummaryHeadingOverrides(viewModel)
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
        ? (state.constraintsFound ?? []).flatMap((group) =>
            (group.entities ?? []).map((entity) =>
              constraintRow(group, entity, state.constraintMitigation ?? {})
            )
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
   * Swap in the shorter row headings configured in SUMMARY_HEADING_OVERRIDES,
   * in place of the engine's default (the component's question title,
   * verbatim).
   */
  applySummaryHeadingOverrides(viewModel) {
    viewModel.details.forEach((detail, sectionIndex) => {
      detail.items.forEach((item, itemIndex) => {
        const override = SUMMARY_HEADING_OVERRIDES[item.name]
        if (!override) {
          return
        }

        const row =
          viewModel.checkAnswers[sectionIndex]?.summaryList.rows[itemIndex]
        if (row?.key) {
          row.key.text = override
        }
      })
    })
  }

  /**
   * Swap in the clearer visually-hidden text configured in
   * VISUALLY_HIDDEN_TEXT_OVERRIDES for specific rows' "Change" links, in
   * place of the engine's default (the component's title, verbatim).
   */
  applyVisuallyHiddenTextOverrides(viewModel) {
    viewModel.details.forEach((detail, sectionIndex) => {
      detail.items.forEach((item, itemIndex) => {
        const override = VISUALLY_HIDDEN_TEXT_OVERRIDES[item.name]
        if (!override) {
          return
        }

        const row =
          viewModel.checkAnswers[sectionIndex]?.summaryList.rows[itemIndex]
        row?.actions?.items.forEach((action) => {
          action.visuallyHiddenText = override
        })
      })
    })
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
