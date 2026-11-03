import { config } from '~/src/config/config.js'
import { createAdminServer } from '~/src/admin/index.js'
import { safeNextPath } from '~/src/admin/auth/controller.js'

const ADMIN_EMAIL = 'admin@council.gov.uk'

/** @param {string} payload */
function crumbOf(payload) {
  return /name="adminCrumb" value="([^"]+)"/.exec(payload)?.[1]
}

/**
 * Cookie-carrying wrapper around server.inject, so a test can sign in and
 * then make requests as that session.
 * @param {import('@hapi/hapi').Server} server
 */
function makeAgent(server) {
  /** @type {Record<string, string>} */
  const jar = {}

  async function request(options) {
    const cookie = Object.entries(jar)
      .map(([name, value]) => `${name}=${value}`)
      .join('; ')
    const res = await server.inject({
      ...options,
      headers: { ...options.headers, ...(cookie && { cookie }) }
    })
    const setCookie = res.headers['set-cookie'] ?? []
    for (const header of [setCookie].flat()) {
      const [pair] = header.split(';')
      const [name, ...value] = pair.split('=')
      jar[name] = value.join('=')
    }
    return res
  }

  return {
    get: (url) => request({ method: 'GET', url }),
    post: (url, payload) => request({ method: 'POST', url, payload }),
    async signIn(email = ADMIN_EMAIL, next) {
      const page = await this.get('/login')
      return this.post('/login', {
        adminCrumb: crumbOf(page.payload),
        email,
        ...(next && { next })
      })
    }
  }
}

describe('admin server', () => {
  const originalEmail = config.get('admin.email')

  afterAll(() => {
    config.set('admin.email', originalEmail)
  })

  test('refuses to start without ADMIN_EMAIL', async () => {
    config.set('admin.email', '')
    await expect(createAdminServer()).rejects.toThrow('ADMIN_EMAIL')
  })

  describe('with an email configured', () => {
    /** @type {import('@hapi/hapi').Server} */
    let server

    beforeAll(async () => {
      config.set('admin.email', ADMIN_EMAIL)
      server = await createAdminServer()
      await server.initialize()
    })

    afterAll(async () => {
      await server.stop({ timeout: 0 })
    })

    test('binds to ADMIN_PORT, not the public port', () => {
      expect(server.settings.port).toBe(config.get('admin.port'))
      expect(server.settings.port).not.toBe(config.get('port'))
    })

    test('/health is reachable without signing in', async () => {
      const res = await server.inject({ method: 'GET', url: '/health' })
      expect(res.statusCode).toBe(200)
    })

    test.each([
      '/',
      '/create-form',
      '/manage-access',
      '/manage-access?tab=users'
    ])('%s redirects to sign in when signed out', async (url) => {
      const res = await server.inject({ method: 'GET', url })
      expect(res.statusCode).toBe(302)
      expect(res.headers.location).toBe(
        `/login?next=${encodeURIComponent(url)}`
      )
    })

    test('an unknown page returns 404 when signed out', async () => {
      const res = await server.inject({ method: 'GET', url: '/does-not-exist' })
      expect(res.statusCode).toBe(404)
      expect(res.payload).toContain('Page not found')
    })

    describe('sign-in page', () => {
      test('renders an email field and a crumb', async () => {
        const res = await server.inject({ method: 'GET', url: '/login' })
        expect(res.statusCode).toBe(200)
        expect(res.payload).toContain('Sign in')
        expect(res.payload).toContain('name="email"')
        expect(res.payload).toContain('type="email"')
        expect(crumbOf(res.payload)).toBeTruthy()
      })

      test('carries the requested page through to the form', async () => {
        const res = await server.inject({
          method: 'GET',
          url: `/login?next=${encodeURIComponent('/manage-access')}`
        })
        expect(res.payload).toContain('name="next" value="/manage-access"')
      })

      test('does not show the navigation or sign out when signed out', async () => {
        const res = await server.inject({ method: 'GET', url: '/login' })
        expect(res.payload).not.toContain('href="/manage-access"')
        expect(res.payload).not.toContain('Sign out')
      })

      test('redirects straight on when already signed in', async () => {
        const agent = makeAgent(server)
        await agent.signIn()

        const res = await agent.get(
          `/login?next=${encodeURIComponent('/manage-access')}`
        )
        expect(res.statusCode).toBe(302)
        expect(res.headers.location).toBe('/manage-access')
      })
    })

    describe('signing in', () => {
      test('is rejected without a crumb', async () => {
        const res = await server.inject({
          method: 'POST',
          url: '/login',
          payload: { email: ADMIN_EMAIL }
        })
        expect(res.statusCode).toBe(403)
      })

      test.each([
        ['a different email', 'someone@example.com'],
        ['an empty email', '']
      ])('with %s shows an error and does not sign in', async (_, email) => {
        const agent = makeAgent(server)
        const res = await agent.signIn(email)
        expect(res.statusCode).toBe(401)
        expect(res.payload).toContain('Incorrect email. Try again.')
        expect(res.payload).toContain('href="#email"')

        const home = await agent.get('/')
        expect(home.statusCode).toBe(302)
      })

      test('with the admin email signs in and goes to the dashboard', async () => {
        const agent = makeAgent(server)
        const res = await agent.signIn()
        expect(res.statusCode).toBe(302)
        expect(res.headers.location).toBe('/')

        const home = await agent.get('/')
        expect(home.statusCode).toBe(200)
      })

      test('returns to the page that was originally requested', async () => {
        const agent = makeAgent(server)
        const res = await agent.signIn(ADMIN_EMAIL, '/manage-access')
        expect(res.headers.location).toBe('/manage-access')
      })

      test('ignores a requested page on another site', async () => {
        const agent = makeAgent(server)
        const res = await agent.signIn(ADMIN_EMAIL, '//external.example')
        expect(res.headers.location).toBe('/')
      })
    })

    describe('when signed in', () => {
      /** @type {ReturnType<typeof makeAgent>} */
      let agent

      beforeEach(async () => {
        agent = makeAgent(server)
        await agent.signIn()
      })

      test('/ shows the dashboard with a card for each screen', async () => {
        const res = await agent.get('/')
        expect(res.statusCode).toBe(200)
        expect(res.payload).toContain(
          '<h1 class="govuk-heading-xl">Dashboard</h1>'
        )
        expect(res.payload).toContain(
          'Dashboard — Create a call for sites form'
        )

        const cardLinks = [
          ...res.payload.matchAll(
            /class="[^"]*admin-card__link" href="([^"]+)">([^<]+)</g
          )
        ].map(([, href, text]) => [href, text])
        expect(cardLinks).toEqual([
          ['/create-form', 'Create form'],
          ['/manage-access', 'Manage Access']
        ])
      })

      test('/create-form shows the Create form page', async () => {
        const res = await agent.get('/create-form')
        expect(res.statusCode).toBe(200)
        expect(res.payload).toContain(
          '<h1 class="govuk-heading-l">Create form</h1>'
        )
        expect(res.payload).toContain(
          'Create Form — Create a call for sites form'
        )
      })

      test('/manage-access shows the Manage Access page', async () => {
        const res = await agent.get('/manage-access')
        expect(res.statusCode).toBe(200)
        expect(res.payload).toContain(
          '<h1 class="govuk-heading-l">Manage Access</h1>'
        )
        expect(res.payload).toContain(
          'Manage Access — Create a call for sites form'
        )
      })

      test('shows the service name and council in the header', async () => {
        const res = await agent.get('/')
        expect(res.payload).toMatch(
          /<a href="\/" class="admin-header__service-name">Create a call for sites form<\/a>/
        )
        expect(res.payload).toContain(
          '<p class="admin-header__council">Planhamshire District Council</p>'
        )
      })

      test('marks the current section in the navigation', async () => {
        const res = await agent.get('/manage-access')
        expect(res.payload).toContain(
          'href="/manage-access" aria-current="page">Manage access</a>'
        )
        expect(res.payload).not.toContain(
          'href="/create-form" aria-current="page"'
        )
      })

      test('shows the navigation and a sign out button', async () => {
        const res = await agent.get('/')
        expect(res.payload).toContain('href="/"')
        expect(res.payload).toContain('href="/create-form"')
        expect(res.payload).toContain('href="/manage-access"')
        expect(res.payload).toContain('action="/logout"')
        expect(crumbOf(res.payload)).toBeTruthy()
      })

      test('is not indexed by search engines', async () => {
        const res = await agent.get('/')
        expect(res.payload).toContain(
          '<meta name="robots" content="noindex, nofollow">'
        )
      })

      test('an unknown page returns 404', async () => {
        const res = await agent.get('/does-not-exist')
        expect(res.statusCode).toBe(404)
        expect(res.payload).toContain('Page not found')
      })

      test('signing out ends the session', async () => {
        const page = await agent.get('/')

        const res = await agent.post('/logout', {
          adminCrumb: crumbOf(page.payload)
        })
        expect(res.headers.location).toBe('/login')

        const after = await agent.get('/')
        expect(after.statusCode).toBe(302)
      })
    })
  })
})

describe('safeNextPath', () => {
  test.each([
    ['/', '/'],
    ['/create-form', '/create-form'],
    ['/manage-access', '/manage-access'],
    ['/manage-access?tab=users', '/'],
    ['/not-an-admin-page', '/'],
    ['//external.example', '/'],
    ['/\\external.example', '/'],
    ['/\t/external.example', '/'],
    ['/\n/external.example', '/'],
    ['\\\\external.example', '/'],
    ['https://external.example', '/'],
    ['manage-access', '/'],
    [undefined, '/']
  ])('%s → %s', (next, expected) => {
    expect(safeNextPath(next)).toBe(expected)
  })
})
