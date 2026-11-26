import { area } from '@turf/area'

const SQUARE_METRES_PER_HECTARE = 10_000
const AREA_TYPES = new Set(['Polygon', 'MultiPolygon'])

/**
 * Total area of the drawn site boundary, in hectares.
 * @param {unknown} value - a JSON string
 * @returns {number | null} null when there's no shape to measure
 */
export function siteAreaHectares(value) {
  let features = value
  if (typeof value === 'string') {
    try {
      features = JSON.parse(value.trim() || '[]')
    } catch {
      return null
    }
  }

  if (!Array.isArray(features)) {
    features = features?.type === 'FeatureCollection' ? features.features : []
  }

  const shapes = (features ?? []).filter((feature) =>
    AREA_TYPES.has(feature?.geometry?.type)
  )
  if (!shapes.length) {
    return null
  }

  const squareMetres = shapes.reduce((total, shape) => total + area(shape), 0)
  return squareMetres / SQUARE_METRES_PER_HECTARE
}
