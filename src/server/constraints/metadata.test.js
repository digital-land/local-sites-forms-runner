import {
  getConstraintMeta,
  getConstraintTypeName,
  getDatasetSlugs,
  isKnownConstraintSlug
} from '~/src/server/constraints/metadata.js'

describe('getConstraintMeta', () => {
  test('returns the metadata entry for a known slug', () => {
    const meta = getConstraintMeta('special-area-of-conservation')
    expect(meta.titleSingular).toBe(
      'A special area of conservation constraint may apply to your site'
    )
    expect(meta.valueField).toBe('name')
  })

  test('resolves level-specific titles for a composite flood-risk-zone slug', () => {
    const meta = getConstraintMeta('flood-risk-zone:3b')
    expect(meta.titleSingular).toBe(
      'A Flood Zone 3b constraint may apply to your site'
    )
    expect(meta.titlePlural).toBe(
      'Flood Zone 3b constraints may apply to your site'
    )
    expect(meta.detailTitleSingular).toBe(
      'How will you mitigate the Flood Zone 3b constraint?'
    )
    expect(meta.detailTitlePlural).toBe(
      'How will you mitigate the Flood Zone 3b constraints?'
    )
    // Inherited from the base entry.
    expect(meta.nameLabel).toBe('Name')
    expect(meta.valueField).toBe('name')
  })

  test('falls back to the base entry when the composite level is unknown', () => {
    const meta = getConstraintMeta('flood-risk-zone:99')
    expect(meta.titleSingular).toBe(
      'A flood risk zone constraint may apply to your site'
    )
  })

  test('humanises slugs with no metadata entry', () => {
    const meta = getConstraintMeta('some-unknown-thing')
    expect(meta.titleSingular).toBe(
      'A some unknown thing constraint may apply to your site'
    )
    expect(meta.valueField).toBe('name')
  })
})

describe('getConstraintTypeName', () => {
  test('humanises a base slug', () => {
    expect(getConstraintTypeName('green-belt')).toBe('Green belt')
    expect(getConstraintTypeName('special-area-of-conservation')).toBe(
      'Special area of conservation'
    )
  })

  test('uses the level label for a composite slug', () => {
    expect(getConstraintTypeName('flood-risk-zone:3b')).toBe('Flood Zone 3b')
  })

  test('falls back to humanised base plus level when the level is unknown', () => {
    expect(getConstraintTypeName('flood-risk-zone:99')).toBe(
      'Flood risk zone 99'
    )
  })
})

describe('getDatasetSlugs', () => {
  const slugs = getDatasetSlugs()

  test('queries only the agreed datasets', () => {
    expect(slugs).toEqual([
      'special-area-of-conservation',
      'special-protection-area',
      'site-of-special-scientific-interest',
      'national-nature-reserve',
      'scheduled-monument',
      'ancient-woodland',
      'public-safety-zone-around-airport',
      'flood-risk-zone',
      'ramsar',
      'world-heritage-site',
      'coastal-change-management-area',
      'park-and-garden',
      'battlefield',
      'tree',
      'tree-preservation-zone',
      'wildlife',
      'local-nature-reserve',
      'conservation-area',
      'listed-building-outline',
      'mineral-safeguarding-area',
      'article-4-direction-area',
      'archaeological-priority-area',
      'area-of-outstanding-natural-beauty',
      'building-preservation-notice',
      'flood-storage-area',
      'heritage-coast',
      'green-belt'
    ])
  })

  test('contains only base slugs (no composite keys)', () => {
    expect(slugs).toContain('flood-risk-zone')
    expect(slugs.every((slug) => !slug.includes(':'))).toBe(true)
  })
})

describe('isKnownConstraintSlug', () => {
  test('accepts a known base slug and a composite level slug', () => {
    expect(isKnownConstraintSlug('green-belt')).toBe(true)
    expect(isKnownConstraintSlug('flood-risk-zone:3b')).toBe(true)
  })

  test('rejects unknown, removed, empty, and non-string values', () => {
    expect(isKnownConstraintSlug('tree-preservation-order')).toBe(false)
    expect(isKnownConstraintSlug('https://external.example')).toBe(false)
    expect(isKnownConstraintSlug('')).toBe(false)
    expect(isKnownConstraintSlug(undefined)).toBe(false)
  })
})
