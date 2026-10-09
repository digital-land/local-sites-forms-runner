import { readLpaBounds, toMaxBounds } from './lpa-bounds.js'

describe('readLpaBounds', () => {
  const withElement = (textContent) => {
    globalThis.document = {
      getElementById: (id) => (id === 'lpa-bounds' ? { textContent } : null)
    }
  }

  afterEach(() => {
    delete globalThis.document
  })

  test('reads the bounds rendered by the page', () => {
    withElement('[-2.4,53.5,-2.1,53.8]')
    expect(readLpaBounds()).toEqual([-2.4, 53.5, -2.1, 53.8])
  })

  test('returns null when the page has no bounds', () => {
    globalThis.document = { getElementById: () => null }
    expect(readLpaBounds()).toBeNull()
  })

  test.each([['not json'], ['[1,2,3]'], ['{"a":1}'], ['[1,2,3,"x"]']])(
    'returns null for malformed bounds %s',
    (text) => {
      withElement(text)
      expect(readLpaBounds()).toBeNull()
    }
  )
})

describe('toMaxBounds', () => {
  test('adds half the larger side all round', () => {
    // 0.3 wide, 0.2 tall, so a 0.15 margin
    const [west, south, east, north] = toMaxBounds([-2.4, 53.6, -2.1, 53.8])
    expect(west).toBeCloseTo(-2.55)
    expect(south).toBeCloseTo(53.45)
    expect(east).toBeCloseTo(-1.95)
    expect(north).toBeCloseTo(53.95)
  })
})
