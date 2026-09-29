import {
  entitySummaryRows,
  findEntity,
  groupByDataset
} from '~/src/server/constraints/grouping.js'

function feature(props) {
  return { type: 'Feature', properties: props, geometry: null }
}

function collection(...features) {
  return { type: 'FeatureCollection', features }
}

describe('groupByDataset', () => {
  test('groups entities by dataset, keeping each entity separately', () => {
    const groups = groupByDataset(
      collection(
        feature({
          dataset: 'article-4-direction-area',
          entity: 7010000001,
          reference: 'A4D001',
          name: 'Holcombe village'
        }),
        feature({
          dataset: 'article-4-direction-area',
          entity: 7010000004,
          reference: 'A4D004',
          name: 'Bury borough HMO'
        }),
        feature({
          dataset: 'conservation-area',
          entity: 44000005,
          reference: 'CA005',
          name: 'Holcombe village'
        })
      )
    )

    expect(groups).toEqual([
      {
        slug: 'article-4-direction-area',
        names: ['Holcombe village', 'Bury borough HMO'],
        entities: [
          { id: '7010000001', reference: 'A4D001', name: 'Holcombe village' },
          { id: '7010000004', reference: 'A4D004', name: 'Bury borough HMO' }
        ]
      },
      {
        slug: 'conservation-area',
        names: ['Holcombe village'],
        entities: [
          { id: '44000005', reference: 'CA005', name: 'Holcombe village' }
        ]
      }
    ])
  })

  test('leaves name undefined when the entity has no name', () => {
    const [group] = groupByDataset(
      collection(
        feature({
          dataset: 'agricultural-land-classification',
          entity: 32024,
          reference: '6K/Urban',
          name: ''
        })
      )
    )

    expect(group.entities).toEqual([
      { id: '32024', reference: '6K/Urban', name: undefined }
    ])
  })

  test('falls back to a generated id when the entity number is missing', () => {
    const [group] = groupByDataset(
      collection(
        feature({ dataset: 'green-belt', reference: 'GB-1' }),
        feature({ dataset: 'green-belt', reference: 'GB-2' })
      )
    )

    expect(group.entities.map((e) => e.id)).toEqual([
      'green-belt:0',
      'green-belt:1'
    ])
  })

  test('splits flood-risk-zone into one group per flood-risk-level', () => {
    const groups = groupByDataset(
      collection(
        feature({
          dataset: 'flood-risk-zone',
          entity: 1,
          reference: 'FRZ-1',
          'flood-risk-level': '1'
        }),
        feature({
          dataset: 'flood-risk-zone',
          entity: 2,
          reference: 'FRZ-2',
          'flood-risk-level': '3b'
        }),
        feature({
          dataset: 'flood-risk-zone',
          entity: 3,
          reference: 'FRZ-3',
          'flood-risk-level': '3b'
        })
      )
    )

    expect(groups.map((g) => g.slug)).toEqual([
      'flood-risk-zone:1',
      'flood-risk-zone:3b'
    ])
    expect(groups[1].entities.map((e) => e.reference)).toEqual([
      'FRZ-2',
      'FRZ-3'
    ])
  })

  test('falls back to the base slug when the level property is missing', () => {
    const groups = groupByDataset(
      collection(
        feature({ dataset: 'flood-risk-zone', entity: 9, reference: 'FRZ-X' })
      )
    )

    expect(groups.map((g) => g.slug)).toEqual(['flood-risk-zone'])
  })

  test('skips features with no dataset and handles empty input', () => {
    expect(groupByDataset(collection(feature({ reference: 'x' })))).toEqual([])
    expect(groupByDataset(undefined)).toEqual([])
  })
})

describe('findEntity', () => {
  const groups = [
    {
      slug: 'green-belt',
      entities: [{ id: '1001', reference: 'GB-1' }]
    },
    {
      slug: 'conservation-area',
      entities: [
        { id: '2001', reference: 'CA-1', name: 'Old Town' },
        { id: '2002', reference: 'CA-2', name: 'New Town' }
      ]
    }
  ]

  test('returns the entity and the group it belongs to', () => {
    const { group, entity } = findEntity(groups, '2002')

    expect(group.slug).toBe('conservation-area')
    expect(entity).toEqual({ id: '2002', reference: 'CA-2', name: 'New Town' })
  })

  test('returns an empty object for an unknown id', () => {
    expect(findEntity(groups, '9999')).toEqual({})
  })

  test('returns an empty object when there are no groups', () => {
    expect(findEntity(undefined, '1001')).toEqual({})
  })
})

describe('entitySummaryRows', () => {
  test('shows the reference and the name when the entity has a name', () => {
    const rows = entitySummaryRows(
      { id: '2001', reference: 'CA-1', name: 'Old Town' },
      'Area name'
    )

    expect(rows).toEqual([
      { key: { text: 'Reference' }, value: { text: 'CA-1' } },
      { key: { text: 'Area name' }, value: { text: 'Old Town' } }
    ])
  })

  test('shows only the reference when the entity has no name', () => {
    const rows = entitySummaryRows(
      { id: '32024', reference: '6K/Urban' },
      'Name'
    )

    expect(rows).toEqual([
      { key: { text: 'Reference' }, value: { text: '6K/Urban' } }
    ])
  })
})
