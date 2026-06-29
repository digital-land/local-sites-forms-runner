/**
 * Test helpers to drive the Call for Sites journey through server.inject,
 * keeping cookies (session + crumb) across requests so CSRF-protected POSTs work.
 */

const BASE = '/call-for-sites'

export function makeAgent(server) {
  const cookies = {}
  const cookieHeader = () =>
    Object.entries(cookies)
      .map(([k, v]) => `${k}=${v}`)
      .join('; ')

  const store = (res) => {
    const setCookie = res.headers['set-cookie']
    if (!setCookie) return
    for (const cookie of [].concat(setCookie)) {
      const [pair] = cookie.split(';')
      const idx = pair.indexOf('=')
      cookies[pair.slice(0, idx)] = pair.slice(idx + 1)
    }
  }

  const get = async (url) => {
    const res = await server.inject({
      method: 'GET',
      url,
      headers: { cookie: cookieHeader() }
    })
    store(res)
    return res
  }

  const post = async (url, fields) => {
    const res = await server.inject({
      method: 'POST',
      url,
      headers: {
        cookie: cookieHeader(),
        'content-type': 'application/x-www-form-urlencoded'
      },
      payload: new URLSearchParams(fields).toString()
    })
    store(res)
    return res
  }

  return { get, post }
}

export const crumbOf = (body) =>
  (String(body).match(/name="crumb"\s+value="([^"]+)"/) || [])[1]

export const titleOf = (body) =>
  (String(body).match(/<h1[^>]*>([^<]+)<\/h1>/) || [])[1]?.trim()

export const backLinkOf = (body) =>
  (String(body).match(/class="govuk-back-link"\s+href="([^"]+)"/) ||
    String(body).match(/href="([^"]+)"\s+class="govuk-back-link"/) ||
    [])[1]

/** GET a page then POST it with its crumb + fields. */
export async function submit(agent, path, fields) {
  const page = await agent.get(`${BASE}${path}`)
  return agent.post(`${BASE}${path}`, { crumb: crumbOf(page.payload), ...fields })
}

/** Answer contact / on-behalf / connection, leaving the agent at the choice page. */
export async function walkToChoice(agent) {
  await agent.get(BASE)
  await submit(agent, '/your-contact-details', {
    DxfjAF: 'Mr',
    DxfjAG: 'John',
    DxfjAA: 'Doe',
    DxeaAA: 'Acme',
    DxfaAI: '01234567890',
    DxfjAH: 'john@example.com'
  })
  await submit(agent, '/on-behalf-of-someone-else', {
    behalfOfSomeoneElse: 'false'
  })
  await submit(agent, '/connection-to-site', { DyfjCS: 'Land owner' })
}

/** Walk through the choice page choosing "Find an address" → /find-an-address. */
export async function walkToFindAnAddress(agent) {
  await walkToChoice(agent)
  await submit(agent, '/how-do-you-want-to-select-your-site-boundary', {
    boundarySelect: 'Find an address'
  })
}
