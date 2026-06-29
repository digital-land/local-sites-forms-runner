import Wreck from '@hapi/wreck'

import {
  search,
  searchByPostcode,
  searchByUPRN
} from '~/src/server/common/services/ordnance-survey-service.js'

jest.mock('@hapi/wreck', () => ({ get: jest.fn() }))

const dpa = (overrides = {}) => ({
  DPA: {
    UPRN: '100',
    ADDRESS: '10 DOWNING STREET, LONDON, SW1A 2AA',
    BUILDING_NUMBER: '10',
    THOROUGHFARE_NAME: 'DOWNING STREET',
    POST_TOWN: 'LONDON',
    POSTCODE: 'SW1A 2AA',
    ...overrides
  }
})

describe('ordnance-survey-service', () => {
  describe('searchByPostcode', () => {
    test('strips spaces from postcode and includes key in the URL', async () => {
      Wreck.get.mockResolvedValue({ payload: { results: [] } })

      await searchByPostcode('SW1A 2AA', 'KEY123')

      const url = Wreck.get.mock.calls[0][0]
      expect(url).toContain('/search/places/v1/postcode?postcode=SW1A2AA')
      expect(url).toContain('key=KEY123')
    })

    test('maps DPA results into formatted addresses', async () => {
      Wreck.get.mockResolvedValue({ payload: { results: [dpa()] } })

      const result = await searchByPostcode('SW1A 2AA', 'KEY')

      expect(result).toEqual([
        {
          uprn: '100',
          address: '10 DOWNING STREET, LONDON, SW1A 2AA',
          addressLine1: '10',
          addressLine2: 'Downing Street',
          town: 'London',
          county: '',
          postcode: 'SW1A 2AA',
          formatted: '10, Downing Street, London, SW1A 2AA'
        }
      ])
    })

    test('returns [] when results is not an array', async () => {
      Wreck.get.mockResolvedValue({ payload: {} })
      expect(await searchByPostcode('SW1A 2AA', 'KEY')).toEqual([])
    })

    test('returns [] when the request throws', async () => {
      Wreck.get.mockRejectedValue(new Error('401 Unauthorized'))
      expect(await searchByPostcode('SW1A 2AA', 'KEY')).toEqual([])
    })
  })

  describe('search (postcode + building filter)', () => {
    test('keeps only addresses whose raw address contains the building query', async () => {
      Wreck.get.mockResolvedValue({
        payload: {
          results: [
            dpa({ UPRN: '1', ADDRESS: '10 DOWNING STREET, LONDON, SW1A 2AA' }),
            dpa({ UPRN: '2', ADDRESS: '11 DOWNING STREET, LONDON, SW1A 2AA' })
          ]
        }
      })

      const result = await search('SW1A 2AA', '11', 'KEY')

      expect(result.map((a) => a.uprn)).toEqual(['2'])
    })

    test('returns all addresses when no building query', async () => {
      Wreck.get.mockResolvedValue({
        payload: { results: [dpa({ UPRN: '1' }), dpa({ UPRN: '2' })] }
      })

      const result = await search('SW1A 2AA', '', 'KEY')

      expect(result).toHaveLength(2)
    })
  })

  describe('searchByUPRN', () => {
    test('builds the uprn endpoint URL', async () => {
      Wreck.get.mockResolvedValue({ payload: { results: [dpa()] } })

      await searchByUPRN('100', 'KEY')

      expect(Wreck.get.mock.calls[0][0]).toContain(
        '/search/places/v1/uprn?uprn=100'
      )
    })
  })
})
