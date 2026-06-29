import { getUserAnswers } from '~/src/server/common/helpers/mongo-client.js'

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
 * @type {import('@hapi/hapi').Plugin<undefined>}
 */
export const exportPlugin = {
  name: 'export-csv',
  register: async function (server) {
    server.route({
      method: 'GET',
      path: '/exports/{id}.csv',
      handler: async (request, h) => {
        const { id } = request.params

        const doc = await getUserAnswers(id)
        if (!doc) {
          return h.response('Not found').code(404)
        }

        const data = doc.usersAnswers || doc
        const flat = flatten(data)

        // Build CSV: header row
        const header = ['Heading', 'Value']
        const rows = [header.join(',')]

        for (const [pathKey, value] of Object.entries(flat)) {
          // escape quotes and commas
          const safeValue = String(value).replace(/"/g, '""')
          rows.push(`"${pathKey}","${safeValue}"`)
        }

        const csv = rows.join('\n')

        const filename = `${id}.csv`
        return h.response(csv)
          .type('text/csv')
          .header('content-disposition', `attachment; filename="${filename}"`)
      }
    })
  }
}

export default exportPlugin
