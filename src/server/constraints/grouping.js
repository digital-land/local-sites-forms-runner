import { getConstraintMeta } from '~/src/server/constraints/metadata.js'

/**
 * Group an entity.geojson FeatureCollection by dataset slug into the shape the
 * list template + the per-constraint question pages consume.
 *
 * Datasets with a `groupBy` field in the metadata are split into one group per
 * sub-property value (e.g. flood-risk-zone by flood-risk-level ->
 * `flood-risk-zone:3b`). Features missing that property fall back to the base
 * slug.
 * @returns {{ slug: string, names: string[], entities: { id: string, reference: string, name?: string }[] }[]}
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
      groups.set(groupKey, { slug: groupKey, names: [], entities: [] })
    }
    const group = groups.get(groupKey)
    group.names.push(String(value))
    group.entities.push({
      id: String(props.entity ?? `${groupKey}:${group.entities.length}`),
      reference: props.reference,
      name: props.name ? String(props.name) : undefined
    })
  }

  return Array.from(groups.values())
}

/**
 * Find a found entity, and the constraint group it belongs to, by entity id.
 * @returns {{ group?: object, entity?: object }}
 */
export function findEntity(groups, id) {
  for (const group of groups ?? []) {
    const entity = group.entities?.find((e) => e.id === id)
    if (entity) {
      return { group, entity }
    }
  }
  return {}
}

/**
 * govuk-summary-list rows describing a single constraint entity: always its
 * reference, plus its name (labelled per the constraint type) when it has one.
 * Shared by the question and mitigation pages.
 */
export function entitySummaryRows(entity, nameLabel) {
  return [
    { key: { text: 'Reference' }, value: { text: entity.reference } },
    ...(entity.name
      ? [{ key: { text: nameLabel }, value: { text: entity.name } }]
      : [])
  ]
}
