import { siteAreaHectares } from '~/src/server/common/helpers/site-area.js'

// A square boundary
const square = (west, south, size) => ({
  type: 'Feature',
  properties: { description: '' },
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [west, south],
        [west + size, south],
        [west + size, south + size],
        [west, south + size],
        [west, south]
      ]
    ]
  }
})

const SMALL_SITE = square(-2.25, 53.48, 0.0015)
const LARGER_SITE = square(-2.2, 53.5, 0.003)
const APPROX_SIZE = 1.6555

describe('siteAreaHectares', () => {
  test('measures a boundary stored as an array of features', () => {
    expect(siteAreaHectares([SMALL_SITE])).toBeCloseTo(APPROX_SIZE, 3)
  })

  test('measures a boundary stored as a JSON string', () => {
    expect(siteAreaHectares(JSON.stringify([SMALL_SITE]))).toBeCloseTo(
      APPROX_SIZE,
      3
    )
  })

  test('adds up more than one shape', () => {
    expect(siteAreaHectares([SMALL_SITE, LARGER_SITE])).toBeCloseTo(8.277, 2)
  })

  test('accepts a FeatureCollection', () => {
    expect(
      siteAreaHectares({ type: 'FeatureCollection', features: [SMALL_SITE] })
    ).toBeCloseTo(APPROX_SIZE, 3)
  })

  test('ignores points and lines, which have no area', () => {
    const point = {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [-2.25, 53.48] }
    }
    expect(siteAreaHectares([point])).toBeNull()
  })

  test.each([undefined, null, '', 'not json', [], {}])(
    'returns null for %p',
    (value) => {
      expect(siteAreaHectares(value)).toBeNull()
    }
  )
})
