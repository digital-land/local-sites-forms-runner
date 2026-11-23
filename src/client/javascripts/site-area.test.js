import { formatHectares, initSiteArea, siteAreaHectares } from './site-area.js'

// A square boundary `size` degrees along each side
const square = (west, south, size) => ({
  type: 'Feature',
  properties: { description: '' },
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [west, south],
        [west + size, south],
        [west + size, south + size],
        [west, south + size],
        [west, south]
      ]
    ]
  }
})

const SMALL_SITE = square(-2.25, 53.48, 0.0015) // ≈ 1.66 ha
const LARGER_SITE = square(-2.2, 53.5, 0.003) // ≈ 6.62 ha

describe('siteAreaHectares', () => {
  test('measures a drawn boundary in hectares', () => {
    expect(siteAreaHectares(JSON.stringify([SMALL_SITE]))).toBeCloseTo(
      1.6555,
      3
    )
  })

  test('adds up more than one shape', () => {
    expect(
      siteAreaHectares(JSON.stringify([SMALL_SITE, LARGER_SITE]))
    ).toBeCloseTo(1.6555 + 6.6189, 3)
  })

  test('accepts a FeatureCollection', () => {
    const value = JSON.stringify({
      type: 'FeatureCollection',
      features: [SMALL_SITE]
    })
    expect(siteAreaHectares(value)).toBeCloseTo(1.6555, 3)
  })

  test('ignores points and lines, which have no area', () => {
    const point = {
      type: 'Feature',
      properties: {},
      geometry: { type: 'Point', coordinates: [-2.25, 53.48] }
    }
    expect(siteAreaHectares(JSON.stringify([point]))).toBeNull()
    expect(siteAreaHectares(JSON.stringify([point, SMALL_SITE]))).toBeCloseTo(
      1.6555,
      3
    )
  })

  test.each([[''], ['   '], ['[]'], ['not json'], ['{}'], [undefined]])(
    'returns null when there is no boundary (%p)',
    (value) => {
      expect(siteAreaHectares(value)).toBeNull()
    }
  )
})

describe('formatHectares', () => {
  test.each([
    [1.655535, '1.66 ha'],
    [2, '2 ha'],
    [1204.5, '1,204.5 ha'],
    [0.01, '0.01 ha'],
    [0.004, 'less than 0.01 ha']
  ])('formats %p as %p', (hectares, expected) => {
    expect(formatHectares(hectares)).toBe(expected)
  })
})

describe('initSiteArea', () => {
  // Stands in for HTMLTextAreaElement: `value` is an accessor on the
  // prototype, as it is in the browser
  class FakeTextarea {
    #value = ''
    listeners = {}
    get value() {
      return this.#value
    }

    set value(newValue) {
      this.#value = String(newValue)
    }

    addEventListener(type, listener) {
      this.listeners[type] = listener
    }
  }

  const setup = (initialValue = '') => {
    const textarea = new FakeTextarea()
    textarea.value = initialValue
    const valueEl = { textContent: '' }
    const output = {
      hidden: true,
      querySelector: (selector) =>
        selector === '[data-site-area-value]' ? valueEl : null
    }
    initSiteArea(textarea, output)
    return { textarea, output, valueEl }
  }

  test('stays hidden while there is no boundary', () => {
    const { output, valueEl } = setup()
    expect(output.hidden).toBe(true)
    expect(valueEl.textContent).toBe('')
  })

  test('shows the size of a boundary drawn earlier', () => {
    const { output, valueEl } = setup(JSON.stringify([SMALL_SITE]))
    expect(output.hidden).toBe(false)
    expect(valueEl.textContent).toBe('1.66 ha')
  })

  test('calculates the size when a boundary is drawn', () => {
    const { textarea, output, valueEl } = setup()
    textarea.value = JSON.stringify([SMALL_SITE])
    expect(output.hidden).toBe(false)
    expect(valueEl.textContent).toBe('1.66 ha')
  })

  test('updates the size when the boundary changes', () => {
    const { textarea, valueEl } = setup(JSON.stringify([SMALL_SITE]))
    textarea.value = JSON.stringify([LARGER_SITE])
    expect(valueEl.textContent).toBe('6.62 ha')
  })

  test('clears the size when the boundary is removed', () => {
    const { textarea, output, valueEl } = setup(JSON.stringify([SMALL_SITE]))
    textarea.value = JSON.stringify([])
    expect(output.hidden).toBe(true)
    expect(valueEl.textContent).toBe('')
  })

  test('still stores the value the map writes', () => {
    const { textarea } = setup()
    const value = JSON.stringify([SMALL_SITE])
    textarea.value = value
    expect(textarea.value).toBe(value)
  })

  test('updates when the textarea is typed in', () => {
    const { textarea, valueEl } = setup()
    // Write past the wrapped setter, as typing does
    Object.getOwnPropertyDescriptor(FakeTextarea.prototype, 'value').set.call(
      textarea,
      JSON.stringify([LARGER_SITE])
    )
    textarea.listeners.input()
    expect(valueEl.textContent).toBe('6.62 ha')
  })
})
