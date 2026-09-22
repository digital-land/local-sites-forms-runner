import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'

import { config } from '~/src/config/config.js'
import {
  search,
  searchByPostcode,
  searchByUPRN
} from '~/src/server/common/services/ordnance-survey-service.js'

const VIEW = 'address-lookup/index'
const YAR_KEY = 'addressLookupJourney'
const COMPONENT = 'appliedSite'
const CHOICE_PATH = '/how-do-you-want-to-select-your-site-boundary'
const NEXT_PATH = '/find-the-new-site'
const SAVE_AND_EXIT = 'save-and-exit'

const UK_POSTCODE = /^[a-zA-Z]{1,2}\d[a-zA-Z\d]?\s?\d[a-zA-Z]{2}$/

const STEPS = {
  details: 'details',
  select: 'select',
  confirm: 'confirm',
  none: 'none',
  manual: 'manual'
}

/**
 * Native address-lookup journey (replaces the postcode-lookup plugin).
 */
export class AddressLookupController extends QuestionPageController {
  stepHref(step) {
    return `${this.getHref(this.path)}?step=${step}`
  }

  viewModel(step, journey, { errors, fieldErrors, payload } = {}) {
    const detailsHref = this.stepHref(STEPS.details)
    const manualHref = this.stepHref(STEPS.manual)
    const addresses = journey.addresses ?? []

    const base = {
      step,
      errors,
      fieldErrors: fieldErrors ?? {},
      payload: payload ?? {},
      detailsHref,
      manualHref,
      saveAndExit: SAVE_AND_EXIT,
      allowSaveAndExit: [STEPS.details, STEPS.manual].includes(step)
    }

    switch (step) {
      case STEPS.select:
        return {
          ...base,
          pageTitle: 'Select an address',
          backLink: { href: detailsHref },
          postcode: journey.postcode,
          addressCount: addresses.length,
          addresses,
          selectedUprn: journey.selectedUprn
        }
      case STEPS.confirm:
        return {
          ...base,
          pageTitle: 'Confirm address',
          backLink: { href: detailsHref },
          postcode: journey.postcode,
          building: journey.building,
          addressCount: addresses.length,
          address: addresses[0]
        }
      case STEPS.none:
        return {
          ...base,
          pageTitle: 'No address found',
          backLink: { href: detailsHref },
          postcode: journey.postcode,
          building: journey.building
        }
      case STEPS.manual:
        return {
          ...base,
          pageTitle: 'Enter the address',
          backLink: { href: detailsHref }
        }
      case STEPS.details:
      default:
        return {
          ...base,
          pageTitle: 'Find an address',
          backLink: { href: this.getHref(CHOICE_PATH) }
        }
    }
  }

  makeGetRouteHandler() {
    return (request, context, h) => {
      const step = request.query.step ?? STEPS.details
      const journey = request.yar.get(YAR_KEY) ?? {}
      const options = {}
      if (step === STEPS.manual) {
        options.payload = journey.manual ?? {
          addressLine1: context.state[`${COMPONENT}__addressLine1`],
          addressLine2: context.state[`${COMPONENT}__addressLine2`],
          town: context.state[`${COMPONENT}__town`],
          county: context.state[`${COMPONENT}__county`],
          postcode: context.state[`${COMPONENT}__postcode`]
        }
      }
      return h.view(VIEW, this.viewModel(step, journey, options))
    }
  }

  /**
   * Remember which sub-step the user finished on (and any data needed to
   * re-render it), so the map page's Back link can return there with data.
   */
  rememberStep(request, fields) {
    const journey = request.yar.get(YAR_KEY) ?? {}
    request.yar.set(YAR_KEY, { ...journey, ...fields })
  }

  makePostRouteHandler() {
    return async (request, context, h) => {
      const payload = request.payload ?? {}
      const step = request.query.step ?? payload.step ?? STEPS.details
      const journey = request.yar.get(YAR_KEY) ?? {}

      if (payload.action === SAVE_AND_EXIT) {
        await this.setState(request, context.state)
        return this.handleSaveAndExit(request, context, h)
      }

      switch (step) {
        case STEPS.details:
          return this.handleDetails(request, h, payload)
        case STEPS.select:
          return this.handleSelect(request, context, h, payload, journey)
        case STEPS.confirm:
          return this.handleConfirm(request, context, h, journey)
        case STEPS.manual:
          return this.handleManual(request, context, h, payload)
        case STEPS.none:
        default:
          return h.redirect(this.stepHref(STEPS.details))
      }
    }
  }

  async handleDetails(request, h, payload) {
    const postcode = (payload.postcode ?? '').trim()
    const building = (payload.building ?? '').trim()

    if (!postcode || !UK_POSTCODE.test(postcode)) {
      const message = !postcode ? 'Enter postcode' : 'Enter a full UK postcode'
      return h.view(
        VIEW,
        this.viewModel(
          STEPS.details,
          {},
          {
            errors: [{ text: message, href: '#postcode' }],
            fieldErrors: { postcode: { text: message } },
            payload
          }
        )
      )
    }

    const apiKey = config.get('ordnanceSurveyApiKey')
    const addresses = await search(postcode, building, apiKey)
    request.yar.set(YAR_KEY, { postcode, building, addresses })

    if (addresses.length === 0) {
      return h.redirect(this.stepHref(STEPS.none))
    }
    if (addresses.length === 1) {
      return h.redirect(this.stepHref(STEPS.confirm))
    }
    return h.redirect(this.stepHref(STEPS.select))
  }

  async handleSelect(request, context, h, payload, journey) {
    const uprn = (payload.uprn ?? '').trim()
    if (!uprn) {
      const message = 'Select an address from the list'
      return h.view(
        VIEW,
        this.viewModel(STEPS.select, journey, {
          errors: [{ text: message, href: '#uprn' }],
          fieldErrors: { uprn: { text: message } }
        })
      )
    }

    let address = (journey.addresses ?? []).find((a) => a.uprn === uprn)
    if (!address) {
      const apiKey = config.get('ordnanceSurveyApiKey')
      address = (await searchByUPRN(uprn, apiKey)).at(0)
    }
    if (!address) {
      return h.redirect(this.stepHref(STEPS.details))
    }

    await this.writeAddress(request, context, address)
    this.rememberStep(request, { lastStep: STEPS.select, selectedUprn: uprn })
    return this.proceed(request, h, NEXT_PATH)
  }

  async handleConfirm(request, context, h, journey) {
    const address = (journey.addresses ?? []).at(0)
    if (!address) {
      return h.redirect(this.stepHref(STEPS.details))
    }
    await this.writeAddress(request, context, address)
    this.rememberStep(request, { lastStep: STEPS.confirm })
    return this.proceed(request, h, NEXT_PATH)
  }

  async handleManual(request, context, h, payload) {
    const values = {
      addressLine1: (payload.addressLine1 ?? '').trim(),
      addressLine2: (payload.addressLine2 ?? '').trim(),
      town: (payload.town ?? '').trim(),
      county: (payload.county ?? '').trim(),
      postcode: (payload.postcode ?? '').trim()
    }

    const fieldErrors = {}
    if (!values.addressLine1) {
      fieldErrors.addressLine1 = {
        text: 'Enter address line 1, typically the building and street'
      }
    }
    if (!values.town) {
      fieldErrors.town = { text: 'Enter town or city' }
    }
    if (!values.postcode) {
      fieldErrors.postcode = { text: 'Enter postcode' }
    } else if (!UK_POSTCODE.test(values.postcode)) {
      fieldErrors.postcode = { text: 'Enter a full UK postcode' }
    }

    if (Object.keys(fieldErrors).length) {
      const errors = Object.entries(fieldErrors).map(([name, e]) => ({
        text: e.text,
        href: `#${name}`
      }))
      return h.view(
        VIEW,
        this.viewModel(
          STEPS.manual,
          {},
          { errors, fieldErrors, payload: values }
        )
      )
    }

    // Manual addresses carry no coordinate, so best-effort geocode the typed
    // postcode to centre the map on /find-the-new-site. Never blocks the flow.
    let coords = {}
    try {
      const apiKey = config.get('ordnanceSurveyApiKey')
      const [match] = await searchByPostcode(values.postcode, apiKey)
      if (match?.easting && match?.northing) {
        coords = { easting: match.easting, northing: match.northing }
      }
    } catch (err) {
      request.logger.warn(err, 'Failed to geocode manual address postcode')
    }

    await this.writeAddress(request, context, {
      ...values,
      ...coords,
      uprn: '',
      formatted: ''
    })
    this.rememberStep(request, { lastStep: STEPS.manual, manual: values })
    return this.proceed(request, h, NEXT_PATH)
  }

  /**
   * Persist the chosen address onto the UkAddressField component state.
   */
  async writeAddress(request, context, address) {
    await this.mergeState(request, context.state, {
      [`${COMPONENT}__addressLine1`]: address.addressLine1 ?? '',
      [`${COMPONENT}__addressLine2`]: address.addressLine2 ?? '',
      [`${COMPONENT}__town`]: address.town ?? '',
      [`${COMPONENT}__county`]: address.county ?? '',
      [`${COMPONENT}__postcode`]: address.postcode ?? '',
      [`${COMPONENT}__uprn`]: address.uprn ?? '',
      // Used by /find-the-new-site to centre the map on the chosen address.
      [`${COMPONENT}__easting`]: address.easting ?? '',
      [`${COMPONENT}__northing`]: address.northing ?? ''
    })
  }
}
