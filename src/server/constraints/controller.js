import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'
import Wreck from '@hapi/wreck'

import { config } from '~/src/config/config.js'
import { groupByDataset } from '~/src/server/constraints/grouping.js'
import {
  getConstraintTypeName,
  getDatasetSlugs
} from '~/src/server/constraints/metadata.js'
import { safeReturnUrl } from '~/src/server/common/helpers/return-url.js'
import { CONSTRAINTS_RETURN_KEY } from '~/src/server/find-the-new-site/controller.js'

const EMPTY_FEATURE_COLLECTION = { type: 'FeatureCollection', features: [] }

const NO_CONSTRAINTS_PATH = '/call-for-sites/no-constraints'
const NEXT_PATH = '/call-for-sites/aware-of-any-other-constraints'
const SAVE_AND_EXIT = 'save-and-exit'

/**
 * Build a WKT POLYGON string from the GeospatialField features stored in state.
 * Each feature geometry is GeoJSON Polygon with coordinates[0] = outer ring of
 * [lng, lat] pairs (already closed). Returns null when no usable polygon exists.
 */
function featuresToWktPolygon(features) {
  if (!Array.isArray(features)) {
    return null
  }

  const polygon = features.find(
    (feature) => feature?.geometry?.type === 'Polygon'
  )

  const ring = polygon?.geometry?.coordinates?.[0]

  if (!Array.isArray(ring) || ring.length < 4) {
    return null
  }

  const points = ring.map(([lng, lat]) => `${lng} ${lat}`).join(', ')

  return `POLYGON ((${points}))`
}

/**
 * Fetch the constraints intersecting the drawn site as a GeoJSON FeatureCollection,
 * grouped by dataset. Returns empty results when there is no polygon or on error.
 */
async function fetchConstraints(request, features) {
  const wkt = featuresToWktPolygon(features)

  if (!wkt) {
    request.logger.warn(
      'No site polygon found in state — skipping planning data lookup'
    )
    return {
      featureCollection: EMPTY_FEATURE_COLLECTION,
      groups: [],
      error: false
    }
  }

  const params = new URLSearchParams()
  params.set('geometry', wkt)
  params.set('geometry_relation', 'intersects')
  params.set('period', 'current')
  for (const slug of getDatasetSlugs()) {
    params.append('dataset', slug)
  }
  params.set('limit', '500')

  const url = `${config.get('planningData.entityUrl')}?${params.toString()}`

  try {
    const { payload } = await Wreck.get(url, { json: true })
    return {
      featureCollection: payload,
      groups: groupByDataset(payload),
      error: false
    }
  } catch (error) {
    request.logger.error(
      error,
      'Failed to fetch constraints from planning.data.gov.uk'
    )
    return {
      featureCollection: EMPTY_FEATURE_COLLECTION,
      groups: [],
      error: true
    }
  }
}

/**
 * Attach Completed/Incomplete status and a question-page link to each entity,
 * based on answers stored in state.constraintMitigation (keyed by entity id).
 */
function decorateGroups(groups, mitigation) {
  return groups.map((group) => {
    const entities = group.entities.map((entity) => {
      const answer = mitigation[entity.id]
      // "No" completes immediately; "Yes" only once a mitigation detail is given
      // on the second screen.
      const completed = Boolean(
        answer && (answer.mitigate === 'no' || answer.detail)
      )
      return {
        ...entity,
        status: completed ? 'Completed' : 'Incomplete',
        href: `/call-for-sites/constraint-question?entity=${encodeURIComponent(entity.id)}`
      }
    })
    return {
      ...group,
      entities,
      status: entities.every((e) => e.status === 'Completed')
        ? 'Completed'
        : 'Incomplete'
    }
  })
}

/**
 * Constraints grouped by type with individual entities
 */
function toRows(decorated) {
  return decorated.map((group) => ({
    name: getConstraintTypeName(group.slug),
    entities: group.entities ?? [],
    status: group.status
  }))
}

function getCacheService(request) {
  return request.server.plugins['forms-engine-plugin']?.cacheService
}

/**
 * Pop the pending check-your-answers return destination stashed by the map
 * page when the boundary was (re)drawn via a summary Change link. Cleared on
 * read so it cannot leak into a later, unrelated pass through the list.
 */
function takeReturnUrl(request) {
  const returnUrl = safeReturnUrl(request.yar.get(CONSTRAINTS_RETURN_KEY))
  request.yar.clear(CONSTRAINTS_RETURN_KEY)
  return returnUrl
}

/** Append a returnUrl query param when one is set. */
function withReturnUrl(path, returnUrl) {
  return returnUrl ? `${path}?returnUrl=${encodeURIComponent(returnUrl)}` : path
}

const BACK_LINK = { text: 'Back', href: '/call-for-sites/find-the-new-site' }
const API_ERROR =
  'We could not retrieve constraints right now. Try again later.'

function siteFeatureCollection(features) {
  return {
    type: 'FeatureCollection',
    features: Array.isArray(features) ? features : []
  }
}

const ADDRESS_COMPONENT = 'appliedSite'

/**
 * The chosen address coordinate (from the address-lookup step), used to centre
 * the constraints map. Returns undefined when no coordinate is stored.
 */
function mapCenterFromState(state) {
  const easting = Number(state?.[`${ADDRESS_COMPONENT}__easting`])
  const northing = Number(state?.[`${ADDRESS_COMPONENT}__northing`])
  if (
    Number.isFinite(easting) &&
    Number.isFinite(northing) &&
    easting &&
    northing
  ) {
    return { easting, northing }
  }
  return undefined
}

/**
 * Drop stored mitigation answers for constraint entities that are no longer
 * present (e.g. after the user redraws the site boundary). Answers are keyed by
 * entity id.
 */
function pruneMitigation(mitigation, groups) {
  const present = new Set(
    groups.flatMap((g) => (g.entities ?? []).map((e) => e.id))
  )
  return Object.fromEntries(
    Object.entries(mitigation).filter(([id]) => present.has(id))
  )
}

// The "no constraints" branch answers vs the constraints-branch answers. The two
// branches are mutually exclusive, so whenever we render one branch we clear the
// other's state — keeps the form free of orphaned/contradictory answers after the
// user redraws the site boundary and flips branches.
const NO_CONSTRAINTS_BRANCH_KEYS = [
  'noConstraints',
  'anyOtherConstraints',
  'explainConstraints'
]
const CONSTRAINT_BRANCH_KEYS = ['constraintMitigation', 'constraintsFound']

function omit(state, keys) {
  const next = { ...state }
  for (const key of keys) {
    delete next[key]
  }
  return next
}

export function isPlanningApiEnabled() {
  return config.get('planningData.enabled')
}

export class ConstraintsPageController extends QuestionPageController {
  /**
   * Planning API disabled, go to the next page.
   */
  async skipToNextPage(request, context, h) {
    const cacheService = getCacheService(request)
    if (cacheService) {
      await cacheService.setState(request, {
        ...omit(context.state, NO_CONSTRAINTS_BRANCH_KEYS),
        constraintsFound: [],
        constraintMitigation: {},
        constraintsPresent: true
      })
    }
    return h.redirect(takeReturnUrl(request) ?? NEXT_PATH)
  }

  /**
   * Fetch + prune + persist, then render the list. Shared by GET and the failed
   * Continue re-render. `extraError` is shown above the list (e.g. gating).
   * Returns either an h.view or an h.redirect.
   */
  async renderList(request, context, h, extraError) {
    const features = context.state?.geoSpatialCoordinates
    const mapInitialCenter = mapCenterFromState(context.state)
    const { featureCollection, groups, error } = await fetchConstraints(
      request,
      features
    )

    // API failure — stay on the page and surface the error rather than treating
    // it as "no constraints" (which would wrongly divert to /no-constraints).
    if (error) {
      return h.view('constraints/index', {
        backLink: BACK_LINK,
        mapInitialCenter,
        pageTitle: 'Potential site constraints',
        errors: extraError ? [{ text: extraError }] : [],
        data: {
          payload: EMPTY_FEATURE_COLLECTION,
          siteGeoJSON: siteFeatureCollection(features),
          rows: [],
          allComplete: false,
          saveAndExit: SAVE_AND_EXIT,
          error: API_ERROR
        }
      })
    }

    const cacheService = getCacheService(request)

    // Genuinely no constraints intersect the site — divert to the dedicated page.
    // Clear any constraint-branch answers left over from a previous boundary so
    // they don't linger once the user is in the no-constraints branch.
    if (!groups.length) {
      if (cacheService) {
        await cacheService.setState(request, {
          ...omit(context.state, CONSTRAINT_BRANCH_KEYS),
          // Steers the relevance walk to the no-constraints branch.
          constraintsPresent: false
        })
      }
      return h.redirect(
        withReturnUrl(NO_CONSTRAINTS_PATH, takeReturnUrl(request))
      )
    }

    // Keep answers for constraints the new boundary still intersects; drop the
    // rest (constraints that no longer apply after a boundary edit).
    const mitigation = pruneMitigation(
      context.state?.constraintMitigation ?? {},
      groups
    )

    // Persist grouped constraints (for the question/mitigation pages + map) and
    // the pruned answers. Also drop any no-constraints-branch answers left over
    // from a previous boundary now that we're in the constraints branch.
    if (cacheService) {
      await cacheService.setState(request, {
        ...omit(context.state, NO_CONSTRAINTS_BRANCH_KEYS),
        constraintsFound: groups,
        constraintMitigation: mitigation,
        // Steers the relevance walk to the aware-of-any-other-constraints branch.
        constraintsPresent: true
      })
    }

    const decorated = decorateGroups(groups, mitigation)
    const allComplete = decorated.every((g) => g.status === 'Completed')

    return h.view('constraints/index', {
      backLink: BACK_LINK,
      mapInitialCenter,
      pageTitle: 'Potential site constraints',
      errors: extraError ? [{ text: extraError }] : [],
      data: {
        payload: featureCollection,
        siteGeoJSON: siteFeatureCollection(features),
        rows: toRows(decorated),
        allComplete,
        saveAndExit: SAVE_AND_EXIT,
        error: !allComplete && extraError ? extraError : undefined
      }
    })
  }

  makeGetRouteHandler() {
    return async (request, context, h) => {
      if (!isPlanningApiEnabled()) {
        return this.skipToNextPage(request, context, h)
      }
      return this.renderList(request, context, h)
    }
  }

  makePostRouteHandler() {
    return async (request, context, h) => {
      // Save and exit is intercepted here because we fully override the base POST.
      if (request.payload?.action === SAVE_AND_EXIT) {
        return this.handleSaveAndExit(request, context, h)
      }

      if (!isPlanningApiEnabled()) {
        return this.skipToNextPage(request, context, h)
      }

      const features = context.state?.geoSpatialCoordinates
      const { groups, error } = await fetchConstraints(request, features)

      if (error) {
        return this.renderList(request, context, h)
      }
      if (!groups.length) {
        const cacheService = getCacheService(request)
        if (cacheService) {
          await cacheService.setState(request, {
            ...omit(context.state, CONSTRAINT_BRANCH_KEYS),
            constraintsPresent: false
          })
        }
        return h.redirect(
          withReturnUrl(NO_CONSTRAINTS_PATH, takeReturnUrl(request))
        )
      }

      const mitigation = pruneMitigation(
        context.state?.constraintMitigation ?? {},
        groups
      )
      const allComplete = decorateGroups(groups, mitigation).every(
        (g) => g.status === 'Completed'
      )

      // Gate the Continue button: every constraint must be answered first.
      if (!allComplete) {
        return this.renderList(
          request,
          context,
          h,
          'Check all potential site constraints'
        )
      }

      // A pending check-your-answers return (stashed when the boundary was
      // redrawn via a summary Change link) wins over the normal next page.
      return h.redirect(takeReturnUrl(request) ?? NEXT_PATH)
    }
  }
}
