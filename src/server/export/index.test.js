import { buildCsv } from '~/src/server/export/index.js'

jest.mock('~/src/server/common/helpers/mongo-client.js', () => ({
  getUserAnswers: jest.fn()
}))

// ≈ 1.66 ha
const SITE = {
  type: 'Feature',
  properties: {},
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [-2.25, 53.48],
        [-2.2485, 53.48],
        [-2.2485, 53.4815],
        [-2.25, 53.4815],
        [-2.25, 53.48]
      ]
    ]
  }
}

describe('buildCsv', () => {
  test('adds the site area in hectares straight after the site boundary row', () => {
    const rows = buildCsv({
      siteName: 'Old mill',
      geoSpatialCoordinates: [SITE],
      contactEmail: 'a@example.com'
    }).split('\n')

    expect(rows).toEqual([
      'Heading,Value',
      '"siteName","Old mill"',
      `"geoSpatialCoordinates","${JSON.stringify([SITE]).replace(/"/g, '""')}"`,
      '"siteAreaHectares","1.66"',
      '"contactEmail","a@example.com"'
    ])
  })

  test('works when the boundary is stored as a JSON string', () => {
    const csv = buildCsv({ geoSpatialCoordinates: JSON.stringify([SITE]) })
    expect(csv).toContain('"siteAreaHectares","1.66"')
  })

  test('leaves out the area when there is no boundary to measure', () => {
    expect(buildCsv({ geoSpatialCoordinates: [] })).not.toContain(
      'siteAreaHectares'
    )
    expect(buildCsv({ siteName: 'Old mill' })).not.toContain('siteAreaHectares')
  })
})
