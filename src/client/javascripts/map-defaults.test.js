// The real engine module pulls in @defra/interactive-map and MapLibre, which
// need a browser — stand in for it with just what map-defaults.js uses.
jest.mock(
  '../../../node_modules/@defra/forms-engine-plugin/.server/client/javascripts/map.js',
  () => ({
    getDefaultConfig: () => ({ zoom: '6', center: [-1.5, 52.5] }),
    createMap: jest.fn()
  })
)

describe('map-defaults', () => {
  /** @type {typeof import('./map-defaults.js')} */
  let mapDefaults

  beforeEach(async () => {
    mapDefaults = await import('./map-defaults.js')
  })

  test("returns the engine's defaults when nothing is set", () => {
    expect(mapDefaults.getDefaultConfig()).toEqual({
      zoom: '6',
      center: [-1.5, 52.5]
    })
  })

  test("merges the app's options over the engine's defaults", () => {
    mapDefaults.setMapDefaults({ center: [-2.2, 53.6], zoom: '16' })
    mapDefaults.setMapDefaults({ maxBounds: [-3, 53, -2, 54] })

    expect(mapDefaults.getDefaultConfig()).toEqual({
      zoom: '16',
      center: [-2.2, 53.6],
      maxBounds: [-3, 53, -2, 54]
    })
  })

  test('returns a fresh object each call', () => {
    const config = mapDefaults.getDefaultConfig()
    config.zoom = '1'

    expect(mapDefaults.getDefaultConfig().zoom).toBe('6')
  })

  test("re-exports the engine's other functions", () => {
    expect(mapDefaults.createMap).toEqual(expect.any(Function))
  })
})
