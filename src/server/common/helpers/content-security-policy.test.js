import hapi from '@hapi/hapi'

import { contentSecurityPolicy } from '~/src/server/common/helpers/content-security-policy.js'

function getNonceFromHeader(header) {
  return header?.match(/'nonce-([^']+)'/)?.[1]
}

describe('#contentSecurityPolicy', () => {
  let server

  beforeEach(async () => {
    server = hapi.server()
    await server.register([contentSecurityPolicy])

    server.route([
      {
        method: 'GET',
        path: '/ok',
        handler: (request) => ({ nonce: request.app.cspNonce })
      },
      {
        method: 'GET',
        path: '/boom',
        handler: () => {
          throw new Error('boom')
        }
      }
    ])

    await server.start()
  })

  afterEach(async () => {
    await server.stop({ timeout: 0 })
  })

  test('sends a Content-Security-Policy header on a normal response', async () => {
    const res = await server.inject({ method: 'GET', url: '/ok' })

    expect(res.statusCode).toBe(200)
    expect(res.headers['content-security-policy']).toEqual(
      expect.stringContaining("default-src 'self'")
    )
  })

  test('lets the map fetch aerial tiles from Esri and nothing else external', async () => {
    const res = await server.inject({ method: 'GET', url: '/ok' })

    expect(res.headers['content-security-policy']).toEqual(
      expect.stringContaining(
        "connect-src 'self' https://services.arcgisonline.com;"
      )
    )
  })

  test('the same nonce is used in both the header and request.app.cspNonce', async () => {
    const res = await server.inject({ method: 'GET', url: '/ok' })

    const headerNonce = getNonceFromHeader(
      res.headers['content-security-policy']
    )
    expect(headerNonce).toBeTruthy()
    expect(JSON.parse(res.payload).nonce).toBe(headerNonce)
  })

  test('a fresh nonce is generated for every request', async () => {
    const res1 = await server.inject({ method: 'GET', url: '/ok' })
    const res2 = await server.inject({ method: 'GET', url: '/ok' })

    const nonce1 = getNonceFromHeader(res1.headers['content-security-policy'])
    const nonce2 = getNonceFromHeader(res2.headers['content-security-policy'])

    expect(nonce1).toBeTruthy()
    expect(nonce2).toBeTruthy()
    expect(nonce1).not.toBe(nonce2)
  })

  test('script-src and style-src both carry the same nonce', async () => {
    const res = await server.inject({ method: 'GET', url: '/ok' })
    const header = res.headers['content-security-policy']
    const nonce = getNonceFromHeader(header)

    expect(header).toEqual(
      expect.stringContaining(`script-src 'self' 'nonce-${nonce}'`)
    )
    expect(header).toEqual(
      expect.stringContaining(`style-src 'self' 'nonce-${nonce}'`)
    )
  })

  test('includes the expected locked-down directives', async () => {
    const res = await server.inject({ method: 'GET', url: '/ok' })
    const header = res.headers['content-security-policy']

    expect(header).toEqual(expect.stringContaining("object-src 'none'"))
    expect(header).toEqual(expect.stringContaining("frame-ancestors 'none'"))
    expect(header).toEqual(expect.stringContaining("base-uri 'self'"))
    expect(header).toEqual(expect.stringContaining("worker-src 'self' blob:"))
  })

  test('still sends the header on an error (Boom) response', async () => {
    const res = await server.inject({ method: 'GET', url: '/boom' })

    expect(res.statusCode).toBe(500)
    expect(res.headers['content-security-policy']).toEqual(
      expect.stringContaining("default-src 'self'")
    )
  })

  test('the Boom response nonce is still fresh per request', async () => {
    const res1 = await server.inject({ method: 'GET', url: '/boom' })
    const res2 = await server.inject({ method: 'GET', url: '/boom' })

    const nonce1 = getNonceFromHeader(res1.headers['content-security-policy'])
    const nonce2 = getNonceFromHeader(res2.headers['content-security-policy'])

    expect(nonce1).toBeTruthy()
    expect(nonce1).not.toBe(nonce2)
  })
})
