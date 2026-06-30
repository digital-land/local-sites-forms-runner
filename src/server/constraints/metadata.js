import constraintsMetadata from '~/src/server/common/data/constraints-metadata.json' with { type: 'json' }

const { constraints } = constraintsMetadata

/**
 * Build a human-readable label from a dataset slug, e.g.
 * 'flood-risk-zone' -> 'Flood risk zone'. Used as a fallback when a slug has no
 * entry in constraints-metadata.json.
 * @param {string} slug
 */
function humaniseSlug(slug) {
  const words = slug.replace(/-/g, ' ').trim()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/**
 * Display metadata for a constraint dataset. Falls back to sensible defaults for
 * slugs not (yet) listed in constraints-metadata.json so the flow never breaks.
 * @param {string} slug
 */
export function getConstraintMeta(slug) {
  const meta = constraints[slug]
  if (meta) {
    return meta
  }

  const phrase = slug.replace(/-/g, ' ').trim()
  return {
    titleSingular: `A ${phrase} constraint may apply to your site`,
    titlePlural: `${humaniseSlug(slug)} constraints may apply to your site`,
    nameLabel: 'Name',
    valueField: 'name',
    detailTitleSingular: `How will you mitigate the ${phrase} constraint?`,
    detailTitlePlural: `How will you mitigate the ${phrase} constraints?`
  }
}

/**
 * The dataset slugs queried from planning.data.gov.uk — the single source of
 * truth is constraints-metadata.json (keys of `constraints`).
 * @returns {string[]}
 */
export function getDatasetSlugs() {
  return Object.keys(constraints)
}
