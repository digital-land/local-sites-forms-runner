import Wreck from '@hapi/wreck'

import {
  clearLpaBoundsCache,
  getBoundingBox,
  getLpaBounds
} from '~/src/server/common/services/lpa-boundary-service.js'

jest.mock('@hapi/wreck')

const CURIE = 'statistical-geography:E60000043'

const boundary = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      geometry: {
        type: 'MultiPolygon',
        coordinates: [
          [
            [
              [-2.4, 53.6],
              [-2.1, 53.6],
              [-2.1, 53.8],
              [-2.4, 53.6]
            ]
          ],
          [
            [
              [-2.3, 53.5],
              [-2.2, 53.5],
              [-2.2, 53.55],
              [-2.3, 53.5]
            ]
          ]
        ]
      }
    }
  ]
}

describe('getBoundingBox', () => {
  test('covers every polygon in the collection', () => {
    expect(getBoundingBox(boundary)).toEqual([-2.4, 53.5, -2.1, 53.8])
  })

  test('returns null when there are no features', () => {
    expect(
      getBoundingBox({ type: 'FeatureCollection', features: [] })
    ).toBeNull()
    expect(getBoundingBox(undefined)).toBeNull()
  })
})

describe('getLpaBounds', () => {
  beforeEach(() => {
    clearLpaBoundsCache()
  })

  test('looks up the boundary by CURIE', async () => {
    Wreck.get.mockResolvedValue({ payload: boundary })

    await expect(getLpaBounds(CURIE)).resolves.toEqual([-2.4, 53.5, -2.1, 53.8])
    const [url] = Wreck.get.mock.calls[0]
    expect(url).toContain(
      'entity.geojson?curie=statistical-geography%3AE60000043&limit=1'
    )
  })

  test('returns null without a request when there is no CURIE', async () => {
    await expect(getLpaBounds('')).resolves.toBeNull()
    expect(Wreck.get).not.toHaveBeenCalled()
  })

  test('caches a found boundary', async () => {
    Wreck.get.mockResolvedValue({ payload: boundary })

    await getLpaBounds(CURIE)
    await getLpaBounds(CURIE)

    expect(Wreck.get).toHaveBeenCalledTimes(1)
  })

  test('shares one request between concurrent lookups', async () => {
    Wreck.get.mockResolvedValue({ payload: boundary })

    await Promise.all([getLpaBounds(CURIE), getLpaBounds(CURIE)])

    expect(Wreck.get).toHaveBeenCalledTimes(1)
  })

  test('returns null when the lookup fails, and retries later', async () => {
    jest.useFakeTimers()
    try {
      Wreck.get.mockRejectedValueOnce(new Error('boom'))
      await expect(getLpaBounds(CURIE)).resolves.toBeNull()

      // Not retried straight away
      await expect(getLpaBounds(CURIE)).resolves.toBeNull()
      expect(Wreck.get).toHaveBeenCalledTimes(1)

      // Retried after 5 minutes
      jest.advanceTimersByTime(5 * 60 * 1000 + 1)
      Wreck.get.mockResolvedValue({ payload: boundary })
      await expect(getLpaBounds(CURIE)).resolves.toEqual([
        -2.4, 53.5, -2.1, 53.8
      ])
      expect(Wreck.get).toHaveBeenCalledTimes(2)
    } finally {
      jest.useRealTimers()
    }
  })

  test('returns null when the CURIE matches nothing', async () => {
    Wreck.get.mockResolvedValue({
      payload: { type: 'FeatureCollection', features: [] }
    })

    await expect(getLpaBounds(CURIE)).resolves.toBeNull()
  })
})
