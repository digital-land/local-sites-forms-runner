import { addLpaBounds } from '~/src/server/common/helpers/tenancy/tenant-context.js'
import { getLpaBounds } from '~/src/server/common/services/lpa-boundary-service.js'

jest.mock('~/src/server/common/services/lpa-boundary-service.js', () => ({
  getLpaBounds: jest.fn()
}))

const BOUNDS = [-2.4, 53.5, -2.1, 53.8]
const h = { continue: Symbol('continue') }

const request = ({
  curie,
  variety = 'view',
  context = { pageTitle: 'Map' }
}) => ({
  app: { tenant: { lpa: { boundaryCurie: curie } } },
  response: { variety, source: { template: 'index', context } }
})

describe('addLpaBounds', () => {
  test('adds the LPA bounds to a rendered page', async () => {
    getLpaBounds.mockResolvedValue(BOUNDS)
    const req = request({ curie: 'statistical-geography:E60000043' })

    await expect(addLpaBounds(req, h)).resolves.toBe(h.continue)

    expect(getLpaBounds).toHaveBeenCalledWith('statistical-geography:E60000043')
    expect(req.response.source.context).toEqual({
      pageTitle: 'Map',
      lpaBounds: BOUNDS
    })
  })

  test('leaves the page alone when the tenant has no boundary', async () => {
    const req = request({ curie: '' })

    await addLpaBounds(req, h)

    expect(getLpaBounds).not.toHaveBeenCalled()
    expect(req.response.source.context).toEqual({ pageTitle: 'Map' })
  })

  test('leaves the page alone when the boundary is not available', async () => {
    getLpaBounds.mockResolvedValue(null)
    const req = request({ curie: 'statistical-geography:E60000043' })

    await addLpaBounds(req, h)

    expect(req.response.source.context).toEqual({ pageTitle: 'Map' })
  })

  test('ignores responses that are not pages', async () => {
    const req = request({
      curie: 'statistical-geography:E60000043',
      variety: 'plain'
    })

    await addLpaBounds(req, h)

    expect(getLpaBounds).not.toHaveBeenCalled()
  })

  test('ignores errors, which have no variety', async () => {
    const req = {
      app: { tenant: { lpa: { boundaryCurie: 'x' } } },
      response: new Error('boom')
    }

    await expect(addLpaBounds(req, h)).resolves.toBe(h.continue)
    expect(getLpaBounds).not.toHaveBeenCalled()
  })
})
