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
  (/name="crumb"\s+value="([^"]+)"/.exec(String(body)) ?? [])[1]

export const titleOf = (body) =>
  (/<h1[^>]*>([^<]+)<\/h1>/.exec(String(body)) ?? [])[1]?.trim()

export const backLinkOf = (body) =>
  (/class="govuk-back-link"\s+href="([^"]+)"/.exec(String(body)) ??
    /href="([^"]+)"\s+class="govuk-back-link"/.exec(String(body)) ??
    [])[1]

/** GET a page then POST it with its crumb + fields. */
export async function submit(agent, path, fields) {
  const page = await agent.get(`${BASE}${path}`)
  return agent.post(`${BASE}${path}`, {
    crumb: crumbOf(page.payload),
    ...fields
  })
}

/** Answer on-behalf / describes-you / connection / contact, leaving the agent at the choice page. */
export async function walkToChoice(agent) {
  await agent.get(BASE)
  await submit(agent, '/on-behalf-of-someone-else', {
    behalfOfSomeoneElse: 'false'
  })
  await submit(agent, '/describes-you', { describesYou: 'Private individual' })
  await submit(agent, '/connection-to-site', {
    yourMainConnectionToTheSite: 'Land owner'
  })
  await submit(agent, '/your-contact-details', {
    title: 'Mr',
    firstName: 'John',
    lastName: 'Doe',
    organisation: 'Acme',
    phoneNumber: '01234567890',
    emailAddress: 'john@example.com'
  })
}

/** Walk through the choice page choosing "Enter a postcode" → /find-an-address. */
export async function walkToFindAnAddress(agent) {
  await walkToChoice(agent)
  await submit(agent, '/how-do-you-want-to-select-your-site-boundary', {
    boundarySelect: 'Enter a postcode'
  })
}

/**
 * A minimal valid GeospatialField (geoSpatialCoordinates) value: a single closed Polygon. Pass a
 * different set of coordinates (see `boundaryAt`) to simulate redrawing the site.
 */
export const SITE_BOUNDARY = [
  {
    id: 'site-1',
    type: 'Feature',
    properties: {
      description: 'Site',
      coordinateGridReference: 'TQ 00000 00000',
      centroidGridReference: 'TQ 00000 00000'
    },
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [-0.1, 51.5],
          [-0.1, 51.6],
          [-0.2, 51.6],
          [-0.2, 51.5],
          [-0.1, 51.5]
        ]
      ]
    }
  }
]

/** A distinct boundary (shifted by `d` degrees) — use it to redraw the site. */
export function boundaryAt(d) {
  return [
    {
      ...SITE_BOUNDARY[0],
      id: `site-${d}`,
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-0.1 + d, 51.5 + d],
            [-0.1 + d, 51.6 + d],
            [-0.2 + d, 51.6 + d],
            [-0.2 + d, 51.5 + d],
            [-0.1 + d, 51.5 + d]
          ]
        ]
      }
    }
  ]
}

/** POST a drawn boundary to /find-the-new-site (redraw or first draw). */
export function drawBoundary(agent, features) {
  return submit(agent, '/find-the-new-site', {
    geoSpatialCoordinates: JSON.stringify(features)
  })
}

/**
 * Walk to the constraints list: choice → "Find on a map" → draw a boundary,
 * leaving the agent on /which-constraints-apply.
 */
export async function walkToConstraints(agent, features = SITE_BOUNDARY) {
  await walkToChoice(agent)
  await submit(agent, '/how-do-you-want-to-select-your-site-boundary', {
    boundarySelect: 'Find on a map'
  })
  return drawBoundary(agent, features)
}

/**
 * Answer every page from site usage through additional comments (minimal
 * path), leaving the agent ready to GET /summary.
 */
export async function walkUsageToSummary(agent) {
  await submit(agent, '/what-is-site-currently-used-for', {
    currentSiteUsage: 'Open space'
  })
  await submit(agent, '/current-status-of-site', {
    siteCurrentStatus: 'In active use'
  })
  await submit(agent, '/existing-uses-of-site-with-lease', {
    existingUseOfSiteWithLease: 'No'
  })
  await submit(agent, '/what-could-site-be-used-for', {
    siteCouldBeUsedFor: 'Open space'
  })
  await submit(agent, '/landowner-supports-development', {
    landownerSupportsDevelopment: 'Yes'
  })
  await submit(agent, '/site-used-for-multiple-developments', {
    siteUsedForMultipleDevelopments: 'No'
  })
  await submit(agent, '/site-multiple-owners', { siteMultipleOwners: 'No' })
  await submit(agent, '/any-site-access-issues', {
    anySiteAccessIssues: 'false'
  })
  await submit(agent, '/existing-vehicle-access-to-site', {
    existingVehicleAccess: 'No'
  })
  await submit(agent, '/provide-new-vehicle-access-to-site', {
    provideNewVehicleAccess: 'Yes'
  })
  await submit(agent, '/explain-vehicle-access-to-public-highway', {
    provideVehicleAccessExplanation: 'A new driveway onto the main road'
  })
  await submit(agent, '/contamination-or-pollution-constraints', {
    contaminationOrPollutionConstraints: 'false'
  })
  await submit(agent, '/any-of-these-constraints-apply', {})
  await submit(agent, '/has-the-site-been-marketed', {
    hasTheSiteBeenMarketed: 'false'
  })
  // earliestMonthYear is rewritten to the current month at request time (see
  // resolveForCurrentMonth in forms-service.js), so these must stay relative
  // to today rather than a fixed date. Start at least 1 month out — the
  // engine's date comparison mixes a local-time parse against a UTC
  // earliestMonthYear boundary, so the exact current month can fail
  // validation by an hour depending on timezone/DST.
  const monthsFromNow = (n) => {
    const date = new Date()
    date.setMonth(date.getMonth() + n)
    return {
      month: String(date.getMonth() + 1),
      year: String(date.getFullYear())
    }
  }
  const monthYear = (name, n) => {
    const { month, year } = monthsFromNow(n)
    return {
      [`${name}__month`]: month,
      [`${name}__year`]: year
    }
  }
  await submit(
    agent,
    '/site-ready-for-development',
    monthYear('siteReadyForDevelopment', 1)
  )
  await submit(
    agent,
    '/first-units-ready-on-site',
    monthYear('firstUnitsReadyOnSite', 4)
  )
  await submit(
    agent,
    '/site-development-complete',
    monthYear('siteDevelopmentComplete', 7)
  )
  await submit(agent, '/additional-comments', { additionalComments: '' })
}
