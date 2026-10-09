import Wreck from '@hapi/wreck'

import { config } from '~/src/config/config.js'
import { createLogger } from '~/src/server/common/helpers/logging/logger.js'

const logger = createLogger()

// A failed lookup is retried after this long, so a planning.data.gov.uk outage
// doesn't add a request to every page view
const RETRY_AFTER_MS = 5 * 60 * 1000
const TIMEOUT_MS = 5000

/** @type {Map<string, { bounds: Bounds | null, expires: number } | Promise<Bounds | null>>} */
const cache = new Map()

/**
 * Compute [west, south, east, north] across every coordinate in a GeoJSON
 * FeatureCollection. Returns null when there are no coordinates.
 * @param {{ features?: Array<{ geometry?: { coordinates?: unknown } }> }} collection
 * @returns {Bounds | null}
 */
export function getBoundingBox(collection) {
  let west = Infinity
  let south = Infinity
  let east = -Infinity
  let north = -Infinity

  const visit = (coords) => {
    if (!Array.isArray(coords)) {
      return
    }
    if (typeof coords[0] === 'number') {
      const [x, y] = coords
      west = Math.min(west, x)
      south = Math.min(south, y)
      east = Math.max(east, x)
      north = Math.max(north, y)
      return
    }
    coords.forEach(visit)
  }

  for (const feature of collection?.features ?? []) {
    visit(feature.geometry?.coordinates)
  }

  return Number.isFinite(west) ? [west, south, east, north] : null
}

async function fetchBounds(curie) {
  const params = new URLSearchParams({ curie, limit: '1' })
  const url = `${config.get('planningData.entityUrl')}?${params.toString()}`

  try {
    const { payload } = await Wreck.get(url, {
      json: true,
      timeout: TIMEOUT_MS
    })
    const bounds = getBoundingBox(payload)
    if (!bounds) {
      logger.warn(`No boundary found on planning.data.gov.uk for ${curie}`)
    }
    return bounds
  } catch (error) {
    logger.error(error, `Failed to fetch the LPA boundary for ${curie}`)
    return null
  }
}

/**
 * The bounding box of an LPA's boundary, looked up on planning.data.gov.uk by
 * the entity's CURIE, e.g. 'statistical-geography:E60000043'. Found boundaries
 * are cached for the life of the process; failed lookups are retried after
 * RETRY_AFTER_MS.
 * @param {string | undefined} curie
 * @returns {Promise<Bounds | null>}
 */
export async function getLpaBounds(curie) {
  if (!curie) {
    return null
  }

  const cached = cache.get(curie)
  if (cached instanceof Promise) {
    return cached
  }
  if (cached && (cached.bounds || cached.expires > Date.now())) {
    return cached.bounds
  }

  // Share one in-flight request between concurrent page views
  const pending = fetchBounds(curie).then((bounds) => {
    cache.set(curie, { bounds, expires: Date.now() + RETRY_AFTER_MS })
    return bounds
  })
  cache.set(curie, pending)
  return pending
}

/**
 * For tests only.
 */
export function clearLpaBoundsCache() {
  cache.clear()
}

/**
 * @typedef {[number, number, number, number]} Bounds - [west, south, east, north]
 */
