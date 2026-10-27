import Boom from '@hapi/boom'
import callForSitesDefinition from './forms/call-for-sites.json' with { type: 'json' }
import { createLogger } from '~/src/server/common/helpers/logging/logger.js'
import { config } from '~/src/config/config.js'
import { sendNotifyEmail } from '~/src/server/common/helpers/notify-client.js'
import { getRequestBaseUrl } from '~/src/server/common/helpers/request-url.js'
import { saveUserAnswers } from './common/helpers/mongo-client.js'
import { buildCsvForReference, createSignedExportUrl } from './export/index.js'

const logger = createLogger()
/**
 * @import { FormStatus } from '@defra/forms-engine-plugin/types'
 */

let monthYearDefinitionCache = null

function resolveForCurrentMonth() {
  const now = new Date()
  const year = now.getFullYear()
  const monthIndex = now.getMonth()
  const month = String(monthIndex + 1).padStart(2, '0')
  const monthYear = `${year}-${month}`

  if (monthYearDefinitionCache?.monthYear !== monthYear) {
    const definition = structuredClone(callForSitesDefinition)

    for (const page of definition.pages) {
      for (const component of page.components ?? []) {
        if (component.options?.earliestMonthYear !== undefined) {
          component.options.earliestMonthYear = monthYear
        }
      }
    }

    monthYearDefinitionCache = {
      monthYear,
      definition,
      updatedAt: new Date(year, monthIndex, 1)
    }
  }

  return monthYearDefinitionCache
}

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

function currentCallForSitesMetadata() {
  const { updatedAt } = resolveForCurrentMonth()
  return {
    ...callForSitesMetadata,
    live: { ...author, updatedAt }
  }
}

const formsService = {
  getFormMetadata: function (slug) {
    switch (slug) {
      case callForSitesMetadata.slug:
        return Promise.resolve(currentCallForSitesMetadata())
      default:
        return Promise.reject(Boom.notFound())
    }
  },
  getFormMetadataById: function (id) {
    switch (id) {
      case callForSitesMetadata.id:
        return Promise.resolve(currentCallForSitesMetadata())
      default:
        return Promise.reject(Boom.notFound())
    }
  },
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  getFormDefinition: function (id, /** @type {FormStatus} */ _state) {
    switch (id) {
      case callForSitesMetadata.id:
        return Promise.resolve(resolveForCurrentMonth().definition)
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
  submit: async (context, request, model) => {
    const { state, relevantState } = context
    const firstNameComponent = model.componentMap.get('firstName')
    const userFirstNameAnswer = firstNameComponent.getFormValueFromState(state)
    const lastNameComponent = model.componentMap.get('lastName')
    const userLastNameAnswer = lastNameComponent.getFormValueFromState(state)
    const emailComponent = model.componentMap.get('emailAddress')
    const emailAddress = emailComponent.getFormValueFromState(state)
    logger.info(`Submitting form data for reference ${context.referenceNumber}`)

    const tenant = request.app.tenant

    if (!context.referenceNumber) {
      logger.error(
        `Unable to save usersAnswers: referenceNumber not found in context.state`
      )
    } else {
      try {
        // Persist only answers from relevant pages so values orphaned by
        // abandoned conditional branches are excluded from the final output.
        // The constraints sub-flow stores its answers in custom state keys
        // rather than components, so relevantState never picks them up — merge
        // them in explicitly while that branch is live.
        const constraintState = state.constraintsPresent
          ? {
              constraintsFound: state.constraintsFound ?? [],
              constraintMitigation: state.constraintMitigation ?? {}
            }
          : {}
        await saveUserAnswers(
          context.referenceNumber,
          {
            ...relevantState,
            ...constraintState
          },
          tenant.lpa.name
        )
        logger.info(
          `Saved usersAnswers to MongoDB document _id=${context.referenceNumber}`
        )
      } catch (error) {
        logger.error(error)
        logger.error('Failed to save usersAnswers to MongoDB', error)
      }
    }
    // send email to site applicant
    try {
      await sendNotifyEmail(
        emailAddress,
        {
          reference_number: context.referenceNumber,
          first_name: userFirstNameAnswer,
          last_name: userLastNameAnswer,
          date_submitted: new Date().toLocaleDateString(),
          lpa_name: tenant.lpa.name,
          lpa_phone_number: tenant.lpa.phone,
          lpa_opening_hours: tenant.lpa.openingHours,
          lpa_call_charges: tenant.lpa.callCharges
        },
        tenant.notify.applicationReceivedTemplateId,
        tenant.notify.apiKey
      )
    } catch (error) {
      request.logger.error(
        error,
        'Failed to send application submission email for Site Applicant via Notify'
      )
    }
    // send email to LPA
    try {
      const baseUrl = getRequestBaseUrl(request)
      const csvLink = createSignedExportUrl(baseUrl, context.referenceNumber)

      let fileSizeLabel = 'N/A'
      try {
        const { byteLength } = await buildCsvForReference(
          context.referenceNumber
        )
        // human readable size
        const units = ['B', 'KB', 'MB', 'GB']
        let size = byteLength
        let unit = units.shift()
        while (size >= 1024 && units.length) {
          size = size / 1024
          unit = units.shift()
        }
        fileSizeLabel = `${Math.round(size * 10) / 10} ${unit}`
      } catch (err) {
        logger.warn('Unable to compute CSV file size', err)
      }
      const csvLinkExpiresAt = new Date(
        Date.now() + config.get('exportLinkLifetimeMs')
      )
      const csvLinkExpiryDate = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/London',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }).format(csvLinkExpiresAt)

      const csvLinkExpiryTime = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/London',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      })
        .format(csvLinkExpiresAt)
        .replace(' ', '')

      await sendNotifyEmail(
        tenant.lpa.email,
        {
          reference_number: context.referenceNumber,
          lpa_name: tenant.lpa.name,
          download_link: csvLink,
          file_type: 'CSV',
          file_size: fileSizeLabel,
          csv_link_expiry_date: csvLinkExpiryDate,
          csv_link_expiry_time: csvLinkExpiryTime
        },
        tenant.notify.applicationReceivedLpaTemplateId,
        tenant.notify.apiKey
      )
    } catch (error) {
      request.logger.error(
        error,
        'Failed to send application submission email for LPA via Notify'
      )
    }
  }
}

export default { formsService, formSubmissionService, outputService }
