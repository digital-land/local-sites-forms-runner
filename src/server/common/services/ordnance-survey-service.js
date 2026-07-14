import Wreck from '@hapi/wreck'

import { config } from '~/src/config/config.js'
import { createLogger } from '~/src/server/common/helpers/logging/logger.js'

const logger = createLogger()

const OS_PLACES_BASE_URL = config.get('ordnanceSurveyApiUrl')

/**
 * Title case a string (per word).
 * @param {string} value
 */
function titleCase(value) {
  return value
    .split(' ')
    .map((item) => item.charAt(0).toUpperCase() + item.slice(1).toLowerCase())
    .join(' ')
}

/**
 * @param {DeliveryPointAddress} dpa
 */
function formatAddressLine1(dpa) {
  const parts =
    (dpa.ORGANISATION_NAME ??
    dpa.SUB_BUILDING_NAME ??
    dpa.BUILDING_NAME ??
    dpa.BUILDING_NUMBER)
      ? [
          dpa.ORGANISATION_NAME ?? '',
          dpa.SUB_BUILDING_NAME ?? '',
          dpa.BUILDING_NAME ?? '',
          dpa.BUILDING_NUMBER ?? ''
        ]
          .filter((item) => !!item)
          .join(' ')
      : ''
  return titleCase(parts)
}

/**
 * @param {DeliveryPointAddress} dpa
 */
function formatAddressLine2(dpa) {
  const parts =
    (dpa.THOROUGHFARE_NAME ?? dpa.DEPENDENT_LOCALITY)
      ? [dpa.THOROUGHFARE_NAME ?? '', dpa.DEPENDENT_LOCALITY ?? '']
          .filter((item) => !!item)
          .join(', ')
      : ''
  return titleCase(parts)
}

/**
 * Convert an OS delivery point address (DPA) into our address shape.
 * @param {DeliveryPointAddress} dpa
 * @returns {Address}
 */
function formatAddress(dpa) {
  const addressLine1 = formatAddressLine1(dpa)
  const addressLine2 = formatAddressLine2(dpa)
  const town = titleCase(dpa.POST_TOWN ?? '')
  const postcode = dpa.POSTCODE ?? ''
  const lines = [addressLine1, addressLine2, town]
  const formatted = `${lines.filter((i) => !!i).join(', ')}, ${postcode}`

  const easting = Number(dpa.X_COORDINATE)
  const northing = Number(dpa.Y_COORDINATE)

  return {
    uprn: dpa.UPRN,
    address: dpa.ADDRESS,
    addressLine1,
    addressLine2,
    town,
    county: '',
    postcode,
    formatted,
    easting: Number.isFinite(easting) ? easting : undefined,
    northing: Number.isFinite(northing) ? northing : undefined
  }
}

/**
 * Fetch and format addresses from an OS Places endpoint.
 * Returns an empty array on any error so callers can branch on count.
 * @param {string} url
 * @param {string} endpoint - for logging
 * @returns {Promise<Address[]>}
 */
async function getAddressData(url, endpoint) {
  try {
    const { payload } = await Wreck.get(url, { json: true })
    const results = payload?.results
    if (!Array.isArray(results)) {
      return []
    }
    return results
      .filter((result) => result.DPA)
      .map((result) => formatAddress(result.DPA))
  } catch (err) {
    logger.error(err, `Error calling OS Places ${endpoint}`)
    return []
  }
}

/**
 * Search OS Places by postcode.
 * @param {string} postcode
 * @param {string} apiKey
 * @returns {Promise<Address[]>}
 */
export function searchByPostcode(postcode, apiKey) {
  const url = `${OS_PLACES_BASE_URL}/postcode?postcode=${encodeURIComponent(
    postcode.replaceAll(/\s/g, '')
  )}&key=${apiKey}`
  return getAddressData(url, 'postcode')
}

/**
 * Search OS Places by UPRN.
 * @param {string} uprn
 * @param {string} apiKey
 * @returns {Promise<Address[]>}
 */
export function searchByUPRN(uprn, apiKey) {
  const url = `${OS_PLACES_BASE_URL}/uprn?uprn=${encodeURIComponent(uprn)}&key=${apiKey}`
  return getAddressData(url, 'uprn')
}

/**
 * Search by postcode, optionally narrowing by a building name/number.
 * @param {string} postcodeQuery
 * @param {string} buildingNameQuery
 * @param {string} apiKey
 * @returns {Promise<Address[]>}
 */
export async function search(postcodeQuery, buildingNameQuery, apiKey) {
  let addresses = await searchByPostcode(postcodeQuery, apiKey)
  if (buildingNameQuery) {
    const needle = buildingNameQuery.toUpperCase()
    addresses = addresses.filter((item) => item.address.includes(needle))
  }
  return addresses
}

/**
 * @typedef {object} Address
 * @property {string} uprn
 * @property {string} address
 * @property {string} addressLine1
 * @property {string} addressLine2
 * @property {string} town
 * @property {string} county
 * @property {string} postcode
 * @property {string} formatted
 * @property {number} [easting]
 * @property {number} [northing]
 */

/**
 * @typedef {object} DeliveryPointAddress
 * @property {string} UPRN
 * @property {string} ADDRESS
 * @property {string} [ORGANISATION_NAME]
 * @property {string} [SUB_BUILDING_NAME]
 * @property {string} [BUILDING_NAME]
 * @property {string} [BUILDING_NUMBER]
 * @property {string} [THOROUGHFARE_NAME]
 * @property {string} [DEPENDENT_LOCALITY]
 * @property {string} [POST_TOWN]
 * @property {string} [POSTCODE]
 * @property {number|string} [X_COORDINATE]
 * @property {number|string} [Y_COORDINATE]
 */
