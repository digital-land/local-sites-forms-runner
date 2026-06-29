import { map as formsMap } from '@defra/forms-engine-plugin/shared.js'

// Same tile/style config the forms-engine uses for the drawing maps.
const MAP_CONFIG = {
  assetPath: '/assets',
  apiPath: '/api',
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
 * Compute [[minLng, minLat], [maxLng, maxLat]] across all features, or undefined
 * when there are no coordinates.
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

  return [
    [minX, minY],
    [maxX, maxY]
  ]
}

function init() {
  const container = document.getElementById('constraints-map')
  const defra = window.defra

  if (!container || !defra) {
    return
  }

  const constraints = readGeoJSON('constraints-geojson')
  const site = readGeoJSON('site-geojson')

  const datasetsPlugin = defra.datasetsMaplibrePlugin({
    datasets: [
      {
        id: 'constraints',
        label: 'Planning constraints',
        geojson: constraints,
        style: {
          stroke: '#d4351c',
          strokeWidth: 2,
          fill: 'rgba(212,53,28,0.15)'
        }
      },
      {
        id: 'site',
        label: 'Your site',
        geojson: site,
        showInMenu: false,
        style: {
          stroke: '#1d70b8',
          strokeWidth: 2,
          fill: 'rgba(29,112,184,0.10)'
        }
      }
    ]
  })

  formsMap.createMap(
    'constraints-map',
    {
      bounds: getBounds([site, constraints]),
      plugins: [datasetsPlugin]
    },
    MAP_CONFIG
  )
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init)
} else {
  init()
}
