import Boom from '@hapi/boom'

import callForSitesDefinition from './forms/call-for-sites.json' with { type: 'json' }

/**
 * @import { FormStatus } from '@defra/forms-engine-plugin/types'
 */

// Form metadata
const now = new Date()
const user = { id: 'example-user', displayName: 'Example user' }

const author = {
  createdAt: now,
  createdBy: user,
  updatedAt: now,
  updatedBy: user
}

// Call for Sites form
const callForSitesMetadata = {
  id: '48158770-647d-4fde-a3c5-1fc1e28f780d',
  slug: 'call-for-sites',
  title: 'Call for Sites',
  organisation: 'Defra',
  teamName: 'Example team',
  teamEmail: 'lpa-admin@manchester.gov.uk',
  submissionGuidance: "Thanks for your submission, we'll be in touch",
  notificationEmail: 'call-for-sites@manchester.gov.uk',
  ...author,
  live: author
}

const formsService = {
  getFormMetadata: function (slug) {
    console.log('Getting form metadata for slug:', slug)
    switch (slug) {
      case callForSitesMetadata.slug:
        return Promise.resolve(callForSitesMetadata)
      default:
        return Promise.reject(Boom.notFound())
    }
  },
  getFormMetadataById: function (id) {
    console.log('Getting form metadata for id:', id)
    switch (id) {
      case callForSitesMetadata.id:
        return Promise.resolve(callForSitesMetadata)
      default:
        return Promise.reject(Boom.notFound())
    }
  },
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  getFormDefinition: function (id, /** @type {FormStatus} */ _state) {
    switch (id) {
      case callForSitesMetadata.id:
        return Promise.resolve(callForSitesDefinition)
      default:
        return Promise.reject(Boom.notFound())
    }
  },
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  getFormSecret: function (_formId, _secretName) {
    return Promise.reject(Boom.notFound())
  }
}

const formSubmissionService = {
  persistFiles: () => Promise.resolve({}),
  submit: () =>
    Promise.resolve({
      message: 'OK',
      result: { files: { main: '', repeaters: {} } }
    })
}

const outputService = {
  submit: () => Promise.resolve()
}

export default { formsService, formSubmissionService, outputService }
