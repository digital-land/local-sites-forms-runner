import definition from '~/src/server/forms/call-for-sites.json' with { type: 'json' }

// forms-engine-plugin v5 looks up display text by ID
// IDs must be unique, and a list item ID shared between lists must
// always carry the same text.

const pages = definition.pages ?? []
const components = pages.flatMap((page) => page.components ?? [])
const lists = definition.lists ?? []

const duplicates = (ids) =>
  ids.filter((id, index) => id && ids.indexOf(id) !== index)

describe('call-for-sites form IDs', () => {
  test('every page has a unique ID', () => {
    expect(duplicates(pages.map(({ id }) => id))).toEqual([])
  })

  test('every component has a unique ID', () => {
    expect(duplicates(components.map(({ id }) => id))).toEqual([])
  })

  test('every list has a unique ID', () => {
    expect(duplicates(lists.map(({ id }) => id))).toEqual([])
  })

  test('a list item ID always has the same text', () => {
    /** @type {Map<string, Set<string>>} */
    const textsById = new Map()
    for (const { items } of lists) {
      for (const { id, text } of items) {
        textsById.set(id, (textsById.get(id) ?? new Set()).add(text))
      }
    }

    const conflicting = [...textsById]
      .filter(([, texts]) => texts.size > 1)
      .map(([id, texts]) => `${id}: ${[...texts].join(' / ')}`)

    expect(conflicting).toEqual([])
  })
})
