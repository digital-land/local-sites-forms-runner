import { map as formsMap } from '@defra/forms-engine-plugin/shared.js'

import { configureMapLibreWorker, WORKER_URL } from './maplibre-worker-url.js'

import { readLpaBounds, toMaxBounds } from './lpa-bounds.js'

// Same tile/style config the forms-engine uses for the drawing maps.
const MAP_CONFIG = {
  assetPath: '/assets',
  apiPath: '/api',
  workerPath: WORKER_URL,
  data: {
    VTS_OUTDOOR_URL: '/api/maps/vts/OS_VTS_3857_Outdoor.json',
    VTS_DARK_URL: '/api/maps/vts/OS_VTS_3857_Dark.json',
    VTS_BLACK_AND_WHITE_URL: '/api/maps/vts/OS_VTS_3857_Black_and_White.json',
    VTS_AERIAL_URL: '/api/maps/vts/esri-aerial.json'
  }
}

const EMPTY = { type: 'FeatureCollection', features: [] }

/**
 * Read a GeoJSON FeatureCollection embedded in a <script type="application/json"> tag.
 * @param {string} id
 * @returns {{ type: string, features: any[] }}
 */
function readGeoJSON(id) {
  const el = document.getElementById(id)
  if (!el?.textContent) {
    return EMPTY
  }
  try {
    const parsed = JSON.parse(el.textContent)
    return parsed?.features ? parsed : EMPTY
  } catch {
    return EMPTY
  }
}

/**
 * Compute flat [west, south, east, north] bounds across all features — the
 * format @defra/interactive-map expects — or undefined when there are no
 * coordinates.
 * @param {Array<{ features: any[] }>} collections
 */
function getBounds(collections) {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity

  const visit = (coords) => {
    if (typeof coords[0] === 'number') {
      const [x, y] = coords
      if (x < minX) minX = x
      if (y < minY) minY = y
      if (x > maxX) maxX = x
      if (y > maxY) maxY = y
      return
    }
    coords.forEach(visit)
  }

  for (const collection of collections) {
    for (const feature of collection.features) {
      if (feature?.geometry?.coordinates) {
        visit(feature.geometry.coordinates)
      }
    }
  }

  if (minX === Infinity) {
    return undefined
  }

  return [minX, minY, maxX, maxY]
}

/**
 * Draw a GeoJSON FeatureCollection onto the raw MapLibre instance as a fill +
 * outline layer pair. Re-runs safely on every MAP_READY (MapLibre wipes
 * sources/layers on style switch), so it re-adds them for the new style.
 * @param {any} ml - the underlying MapLibre map instance
 * @param {string} id
 * @param {{ features: any[] }} geojson
 * @param {string} lineColor
 * @param {string} fillColor
 */
function addGeoJsonLayers(ml, id, geojson, lineColor, fillColor) {
  if (!geojson.features?.length || ml.getSource(id)) {
    return
  }

  ml.addSource(id, { type: 'geojson', data: geojson })
  ml.addLayer({
    id: `${id}-fill`,
    type: 'fill',
    source: id,
    paint: { 'fill-color': fillColor }
  })
  ml.addLayer({
    id: `${id}-line`,
    type: 'line',
    source: id,
    paint: { 'line-color': lineColor, 'line-width': 2 }
  })
}

async function init() {
  const container = document.getElementById('constraints-map')

  if (!container) {
    return
  }

  await configureMapLibreWorker()

  const constraints = readGeoJSON('constraints-geojson')
  const site = readGeoJSON('site-geojson')

  // Leave the height to the .map-container CSS rule, which reserves the space
  // before the map loads
  const initConfig = { containerHeight: '' }
  const lpaBounds = readLpaBounds()
  if (lpaBounds) {
    initConfig.maxBounds = toMaxBounds(lpaBounds)
  }

  // Open on the drawn site boundary. Without one, fall back to the chosen
  // address (same point as /find-the-new-site), then to the constraints.
  const siteBounds = getBounds([site])
  const center = readCenter()
  if (siteBounds) {
    initConfig.bounds = siteBounds
  } else if (center) {
    initConfig.center = center
    initConfig.zoom = '16'
  } else {
    initConfig.bounds = getBounds([constraints])
  }

  // Render the site + constraints as plain MapLibre GeoJSON layers on MAP_READY.
  // The @defra datasets plugin (beta) bundles an incompatible Preact instance
  // that crashes the map init (`useRef` on a null hooks dispatcher), so we draw
  // the layers directly on the underlying MapLibre map instead.
  const { map } = formsMap.createMap('constraints-map', initConfig, MAP_CONFIG)

  map.on(formsMap.EVENTS.mapReady, ({ map: ml }) => {
    const draw = () => {
      addGeoJsonLayers(ml, 'site', site, '#1d70b8', 'rgba(29,112,184,0.10)')
      addGeoJsonLayers(
        ml,
        'constraints',
        constraints,
        '#d4351c',
        'rgba(212,53,28,0.15)'
      )
    }

    // MAP_READY fires before the MapLibre style finishes loading, and adding
    // sources/layers before then is a no-op that throws. `style.load` fires on
    // the initial load and again on every basemap switch (which wipes all
    // sources/layers), so re-draw each time; the getSource guard prevents dupes.
    ml.on('style.load', draw)
    if (ml.isStyleLoaded()) {
      draw()
    }
  })
}

/**
 * Read the address coordinate the server embedded in #map-initial-center and
 * convert it (easting/northing) to a [long, lat] map centre.
 * @returns {[number, number] | undefined}
 */
function readCenter() {
  const el = document.getElementById('map-initial-center')
  if (!el?.textContent) {
    return undefined
  }
  try {
    const { easting, northing } = JSON.parse(el.textContent)
    const { lat, long } = formsMap.eastingNorthingToLatLong({
      easting: Number(easting),
      northing: Number(northing)
    })
    if (Number.isFinite(lat) && Number.isFinite(long)) {
      return [long, lat]
    }
  } catch {
    // Ignore malformed centre data.
  }
  return undefined
}

const logInitFailure = (/** @type {unknown} */ error) => {
  console.error('Failed to initialise the constraints map', error)
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    init().catch(logInitFailure)
  })
} else {
  init().catch(logInitFailure)
}
