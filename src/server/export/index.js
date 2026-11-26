import { createHmac, timingSafeEqual } from 'node:crypto'

import { config } from '~/src/config/config.js'
import { getUserAnswers } from '~/src/server/common/helpers/mongo-client.js'
import { siteAreaHectares } from '~/src/server/common/helpers/site-area.js'

function getSignaturePayload(reference, expires) {
  return `${reference}.${expires}`
}

function signExport(reference, expires) {
  return createHmac('sha256', config.get('session.cookie.password'))
    .update(getSignaturePayload(reference, expires))
    .digest('base64url')
}

export function createSignedExportUrl(baseUrl, reference, now = Date.now()) {
  const expires = now + config.get('exportLinkLifetimeMs')
  const signature = signExport(reference, expires)
  return `${baseUrl}/exports/${encodeURIComponent(reference)}.csv?expires=${expires}&signature=${signature}`
}

function isValidSignature(reference, expires, signature) {
  if (!/^\d+$/.test(expires) || Number(expires) <= Date.now()) {
    return false
  }

  const expected = Buffer.from(signExport(reference, expires))
  const actual = Buffer.from(signature)
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}

const SITE_BOUNDARY_KEY = 'geoSpatialCoordinates'
const SITE_AREA_HEADING = 'siteAreaHectares'

/**
 * Flatten nested object into path => value map
 * @param {Record<string, any>} obj
 * @param {string} [prefix]
 * @param {Record<string,string>} [res]
 */
function flatten(obj, prefix = '', res = {}) {
  if (obj === null || obj === undefined) {
    res[prefix] = ''
    return res
  }

  if (typeof obj !== 'object' || Array.isArray(obj)) {
    res[prefix] = Array.isArray(obj) ? JSON.stringify(obj) : String(obj)
    return res
  }

  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k
    flatten(v, key, res)
  }

  return res
}

/**
 * @param {string} heading
 * @param {unknown} value
 */
function csvRow(heading, value) {
  const safeValue = String(value).replace(/"/g, '""')
  return `"${heading}","${safeValue}"`
}

/**
 * show site area after the site boundary row.
 * @param {Record<string, any>} data
 */
export function buildCsv(data) {
  const rows = ['Heading,Value']

  for (const [pathKey, value] of Object.entries(flatten(data))) {
    rows.push(csvRow(pathKey, value))

    if (pathKey === SITE_BOUNDARY_KEY) {
      const hectares = siteAreaHectares(data[SITE_BOUNDARY_KEY])
      if (hectares !== null) {
        rows.push(csvRow(SITE_AREA_HEADING, hectares.toFixed(2)))
      }
    }
  }

  return rows.join('\n')
}

/**
 * Build CSV string and return byte length for a given reference id
 * @param {string} reference
 * @returns {Promise<{csv:string,byteLength:number}>}
 */
export async function buildCsvForReference(reference) {
  const doc = await getUserAnswers(reference)
  if (!doc) {
    return { csv: '', byteLength: 0 }
  }

  const csv = buildCsv(doc.usersAnswers ?? doc)
  const byteLength = Buffer.byteLength(csv, 'utf8')
  return { csv, byteLength }
}

/**
 * @type {import('@hapi/hapi').Plugin<undefined>}
 */
export const exportPlugin = {
  name: 'export-csv',
  register: function (server) {
    server.route({
      method: 'GET',
      path: '/exports/{id}.csv',
      handler: async (request, h) => {
        const { id } = request.params
        const referenceId = typeof id === 'string' ? id : String(id)
        const { expires, signature } = request.query

        if (
          typeof expires !== 'string' ||
          typeof signature !== 'string' ||
          !isValidSignature(referenceId, expires, signature)
        ) {
          return h.response('Forbidden').code(403)
        }

        const doc = await getUserAnswers(referenceId)
        if (!doc) {
          return h.response('Not found').code(404)
        }

        const csv = buildCsv(doc.usersAnswers ?? doc)

        const filename = `${referenceId}.csv`
        return h
          .response(csv)
          .type('text/csv')
          .header('content-disposition', `attachment; filename="${filename}"`)
      }
    })
  }
}

export default exportPlugin
