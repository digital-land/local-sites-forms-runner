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
 *
 * A slug may be composite (`base:level`, e.g. 'flood-risk-zone:3b') when a dataset
 * is split by a sub-property (see `groupBy`/`levelLabels` in the metadata). In that
 * case the base entry's fields are inherited and the titles are rebuilt from the
 * level label.
 * @param {string} slug
 */
export function getConstraintMeta(slug) {
  const sep = slug.indexOf(':')
  const base = sep === -1 ? slug : slug.slice(0, sep)
  const level = sep === -1 ? undefined : slug.slice(sep + 1)
  const meta = constraints[base]

  if (meta && level && meta.levelLabels?.[level]) {
    const label = meta.levelLabels[level]
    return {
      ...meta,
      titleSingular: `A ${label} constraint may apply to your site`,
      titlePlural: `${label} constraints may apply to your site`,
      detailTitleSingular: `How will you mitigate the ${label} constraint?`,
      detailTitlePlural: `How will you mitigate the ${label} constraints?`
    }
  }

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
 * Display name for a constraint type, e.g. 'green-belt' -> 'Green belt',
 * 'flood-risk-zone:3b' -> 'Flood Zone 3b'. Composite slugs use the level label
 * from constraints-metadata.json when one exists.
 * @param {string} slug
 */
export function getConstraintTypeName(slug) {
  const sep = slug.indexOf(':')
  const base = sep === -1 ? slug : slug.slice(0, sep)
  const level = sep === -1 ? undefined : slug.slice(sep + 1)
  const meta = constraints[base]

  if (level) {
    return meta?.levelLabels?.[level] ?? `${humaniseSlug(base)} ${level}`
  }
  return humaniseSlug(base)
}

/**
 * The dataset slugs queried from planning.data.gov.uk — the single source of
 * truth is constraints-metadata.json (keys of `constraints`).
 * @returns {string[]}
 */
export function getDatasetSlugs() {
  return Object.keys(constraints)
}

/**
 * Whether `slug` names a known constraint dataset (accepting composite
 * `base:level` slugs, e.g. 'flood-risk-zone:3b'). Used to validate the `type`
 * query param before it is echoed back into a redirect URL — guards against an
 * open-redirect / tainted-parameter finding even though the value is already
 * gated by the constraints found for the site.
 * @param {string} slug
 */
export function isKnownConstraintSlug(slug) {
  if (typeof slug !== 'string' || !slug) {
    return false
  }
  const sep = slug.indexOf(':')
  const base = sep === -1 ? slug : slug.slice(0, sep)
  return Object.prototype.hasOwnProperty.call(constraints, base)
}
