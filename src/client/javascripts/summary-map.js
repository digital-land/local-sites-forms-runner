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
 * format @defra/interactive-map expects — padded so the polygon doesn't touch
 * the thumbnail edges. Returns undefined when there are no coordinates.
 * @param {{ features: any[] }} collection
 */
function getBounds(collection) {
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

  for (const feature of collection.features) {
    if (feature?.geometry?.coordinates) {
      visit(feature.geometry.coordinates)
    }
  }

  if (minX === Infinity) {
    return undefined
  }

  const padX = (maxX - minX) * 0.15 || 0.001
  const padY = (maxY - minY) * 0.15 || 0.001
  return [minX - padX, minY - padY, maxX + padX, maxY + padY]
}

/**
 * Turn off every user interaction handler MapLibre exposes — the thumbnail is
 * a picture of the answer, not a map to explore.
 * @param {any} ml - the underlying MapLibre map instance
 */
function disableInteractions(ml) {
  for (const name of [
    'scrollZoom',
    'boxZoom',
    'dragRotate',
    'dragPan',
    'keyboard',
    'doubleClickZoom',
    'touchZoomRotate'
  ]) {
    ml[name]?.disable?.()
  }
}

/**
 * The provider creates the WebGL context with preserveDrawingBuffer:false, so
 * the canvas prints blank. Capture a PNG snapshot inside a render frame (the
 * only moment the buffer is readable) and feed it to a print-only <img>.
 * @param {any} ml
 * @param {HTMLImageElement} img
 */
function capturePrintSnapshot(ml, img) {
  ml.once('render', () => {
    try {
      img.src = ml.getCanvas().toDataURL('image/png')
    } catch {
      // Snapshot is best-effort; printing simply omits the map on failure.
    }
  })
  ml.triggerRepaint()
}

function addSiteLayers(ml, geojson) {
  if (!geojson.features?.length || ml.getSource('site')) {
    return
  }

  ml.addSource('site', { type: 'geojson', data: geojson })
  ml.addLayer({
    id: 'site-fill',
    type: 'fill',
    source: 'site',
    paint: { 'fill-color': 'rgba(29,112,184,0.10)' }
  })
  ml.addLayer({
    id: 'site-line',
    type: 'line',
    source: 'site',
    paint: { 'line-color': '#1d70b8', 'line-width': 2 }
  })
}

/**
 * Hide the map-styles / search / scale-bar plugin UI — createMap always adds
 * the plugins, so their buttons are removed here. JS-side (not just CSS) so a
 * stale cached stylesheet can't bring them back.
 * @param {HTMLElement} container
 */
function hidePluginUi(container) {
  const selector =
    '.im-c-map-button, .im-c-button-wrapper, .im-c-control, .im-c-panel, .im-c-actions'
  for (const el of container.querySelectorAll(selector)) {
    el.style.display = 'none'
  }
}

async function init() {
  const container = document.getElementById('summary-site-map')
  const printImg = document.getElementById('summary-site-map-print')

  if (!container) {
    return
  }

  const site = readGeoJSON('summary-site-geojson')
  if (!site.features.length) {
    return
  }

  await configureMapLibreWorker()

  const lpaBounds = readLpaBounds()
  const { map } = formsMap.createMap(
    'summary-site-map',
    {
      bounds: getBounds(site),
      ...(lpaBounds && { maxBounds: toMaxBounds(lpaBounds) }),
      containerHeight: '220px',
      enableFullscreen: false,
      enableZoomControls: false
    },
    MAP_CONFIG
  )

  map.on(formsMap.EVENTS.mapReady, ({ map: ml }) => {
    disableInteractions(ml)
    hidePluginUi(container)

    // MAP_READY fires before the MapLibre style finishes loading, and adding
    // sources/layers before then throws. `style.load` fires on the initial
    // load (and again on any style switch, which wipes sources/layers), so
    // draw there; the getSource guard prevents dupes.
    const draw = () => addSiteLayers(ml, site)
    ml.on('style.load', draw)
    if (ml.isStyleLoaded()) {
      draw()
    }

    // First idle = style + tiles + site layer all rendered; snapshot then.
    if (printImg instanceof HTMLImageElement) {
      ml.once('idle', () => capturePrintSnapshot(ml, printImg))
    }
  })

  // Plugin UI can mount after MAP_READY — sweep any stragglers.
  const observer = new MutationObserver(() => hidePluginUi(container))
  observer.observe(container, { childList: true, subtree: true })
}

init().catch((error) => {
  console.error('Failed to initialise the summary map', error)
})
