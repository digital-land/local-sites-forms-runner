import { getConstraintMeta } from '~/src/server/constraints/metadata.js'

/**
 * Group an entity.geojson FeatureCollection by dataset slug into the shape the
 * list template + the per-constraint question pages consume.
 *
 * Datasets with a `groupBy` field in the metadata are split into one group per
 * sub-property value (e.g. flood-risk-zone by flood-risk-level ->
 * `flood-risk-zone:3b`). Features missing that property fall back to the base
 * slug.
 * @returns {{ slug: string, names: string[] }[]}
 */
export function groupByDataset(featureCollection) {
  const groups = new Map()

  for (const feature of featureCollection?.features ?? []) {
    const props = feature?.properties ?? {}
    const slug = props.dataset
    if (!slug) {
      continue
    }

    const meta = getConstraintMeta(slug)
    const value =
      props[meta.valueField] ?? props.name ?? props.reference ?? slug

    const level = meta.groupBy ? props[meta.groupBy] : undefined
    const groupKey = level ? `${slug}:${level}` : slug

    if (!groups.has(groupKey)) {
      groups.set(groupKey, { slug: groupKey, names: [] })
    }
    groups.get(groupKey).names.push(String(value))
  }

  return Array.from(groups.values())
}
