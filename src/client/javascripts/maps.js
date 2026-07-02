import { initMaps, map as fmap } from '@defra/forms-engine-plugin/shared.js'

// Centre the geospatial map on the address chosen in the address-lookup step.
// The server renders the easting/northing into #map-initial-center; mutate the
// shared defaultConfig before initMaps so processGeospatial picks up the centre.
const centerEl = document.getElementById('map-initial-center')
if (centerEl?.textContent) {
  try {
    const { easting, northing } = JSON.parse(centerEl.textContent)
    const { lat, long } = fmap.eastingNorthingToLatLong({
      easting: Number(easting),
      northing: Number(northing)
    })
    if (Number.isFinite(lat) && Number.isFinite(long)) {
      fmap.defaultConfig.center = [long, lat]
      fmap.defaultConfig.zoom = '16'
    }
  } catch {
    // Ignore malformed centre data and fall back to the default map view.
  }
}

initMaps({
  assetPath: '/assets',
  apiPath: '/api',
  data: {
    VTS_OUTDOOR_URL: '/api/maps/vts/OS_VTS_3857_Outdoor.json',
    VTS_DARK_URL: '/api/maps/vts/OS_VTS_3857_Dark.json',
    VTS_BLACK_AND_WHITE_URL: '/api/maps/vts/OS_VTS_3857_Black_and_White.json',
    VTS_AERIAL_URL: '/api/maps/vts/esri-aerial.json'
  }
})
