import { groupByDataset } from '~/src/server/constraints/grouping.js'

function feature(props) {
  return { type: 'Feature', properties: props, geometry: null }
}

describe('groupByDataset', () => {
  test('splits flood-risk-zone into one group per flood-risk-level', () => {
    const fc = {
      type: 'FeatureCollection',
      features: [
        feature({
          dataset: 'flood-risk-zone',
          reference: 'FRZ-1',
          'flood-risk-level': '1'
        }),
        feature({
          dataset: 'flood-risk-zone',
          reference: 'FRZ-2',
          'flood-risk-level': '3b'
        }),
        feature({
          dataset: 'flood-risk-zone',
          reference: 'FRZ-3',
          'flood-risk-level': '3b'
        }),
        feature({ dataset: 'green-belt', reference: 'GB-1' })
      ]
    }

    const groups = groupByDataset(fc)

    expect(groups).toEqual(
      expect.arrayContaining([
        { slug: 'flood-risk-zone:1', names: ['FRZ-1'] },
        { slug: 'flood-risk-zone:3b', names: ['FRZ-2', 'FRZ-3'] },
        { slug: 'green-belt', names: ['GB-1'] }
      ])
    )
    expect(groups).toHaveLength(3)
  })

  test('uses the metadata valueField for the display value', () => {
    const fc = {
      type: 'FeatureCollection',
      features: [
        // green-belt valueField is "reference"
        feature({ dataset: 'green-belt', reference: 'GB-9', name: 'ignored' }),
        // special-area-of-conservation valueField is "name"
        feature({
          dataset: 'special-area-of-conservation',
          name: 'Some SAC',
          reference: 'ignored'
        })
      ]
    }

    expect(groupByDataset(fc)).toEqual([
      { slug: 'green-belt', names: ['GB-9'] },
      { slug: 'special-area-of-conservation', names: ['Some SAC'] }
    ])
  })

  test('falls back to the base slug when the level property is missing', () => {
    const fc = {
      type: 'FeatureCollection',
      features: [feature({ dataset: 'flood-risk-zone', reference: 'FRZ-X' })]
    }

    expect(groupByDataset(fc)).toEqual([
      { slug: 'flood-risk-zone', names: ['FRZ-X'] }
    ])
  })

  test('skips features with no dataset and handles empty input', () => {
    expect(groupByDataset({ features: [feature({ reference: 'x' })] })).toEqual(
      []
    )
    expect(groupByDataset(undefined)).toEqual([])
  })
})
