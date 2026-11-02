import { MongoClient } from 'mongodb'

// Database details used by the e2e tests, so it's separate from dev data.
//
// playwright.config.js tells the app to save submissions here, and
// findSubmission() below reads them back from the same place.
export const MONGO_URI = 'mongodb://127.0.0.1:27017'
export const MONGO_DB = 'local-sites-e2e'
export const MONGO_COLLECTION = 'sites'

/**
 * Get the submission the app saved for a reference number.
 * @param {string} referenceNumber - shown on the "Site submitted" page
 * @returns {Promise<Submission | null>}
 */
export async function findSubmission(referenceNumber) {
  const client = new MongoClient(MONGO_URI)
  try {
    await client.connect()
    return await client
      .db(MONGO_DB)
      .collection(MONGO_COLLECTION)
      .findOne({ _id: referenceNumber })
  } finally {
    await client.close()
  }
}

/**
 * @typedef {object} Submission
 * @property {string} _id - the reference number
 * @property {Record<string, any>} usersAnswers
 * @property {string} created_at
 * @property {string} key - the council (LPA) name
 */
