import { area } from '@turf/area'

const SQUARE_METRES_PER_HECTARE = 10_000
const AREA_TYPES = new Set(['Polygon', 'MultiPolygon'])

/**
 * Total area of the drawn shapes, in hectares.
 * @param {string} value - the geospatial field's textarea value
 * @returns {number | null} null when there's no shape to measure
 */
export function siteAreaHectares(value) {
  let features
  try {
    features = JSON.parse(value?.trim() || '[]')
  } catch {
    return null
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

/**
 * @param {number} hectares
 */
export function formatHectares(hectares) {
  if (hectares < 0.01) {
    return 'less than 0.01 ha'
  }
  const number = hectares.toLocaleString('en-GB', {
    maximumFractionDigits: 2
  })
  return `${number} ha`
}

/**
 * Show the site size under the map
 * @param {HTMLTextAreaElement} textarea - the geospatial field's textarea
 * @param {HTMLElement} output - shown with the size, hidden when there's none
 */
export function initSiteArea(textarea, output) {
  const valueEl = output.querySelector('[data-site-area-value]') ?? output

  const update = () => {
    const hectares = siteAreaHectares(textarea.value)
    if (hectares === null) {
      output.hidden = true
      valueEl.textContent = ''
    } else {
      valueEl.textContent = formatHectares(hectares)
      output.hidden = false
    }
  }

  const descriptor = Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(textarea),
    'value'
  )
  if (descriptor?.get && descriptor.set) {
    Object.defineProperty(textarea, 'value', {
      configurable: true,
      enumerable: descriptor.enumerable,
      get() {
        return descriptor.get.call(this)
      },
      set(newValue) {
        descriptor.set.call(this, newValue)
        update()
      }
    })
  }

  // Covers the textarea being edited directly when the map can't load
  textarea.addEventListener('input', update)

  // A boundary drawn earlier (back link, check your answers, resume)
  update()
}
