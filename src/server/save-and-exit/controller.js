import { hash } from 'argon2'
import { v4 as uuidv4 } from 'uuid'

import { createSaveAndExitRecord } from '~/src/server/common/helpers/mongo-client.js'
import { sendNotifyEmail } from '~/src/server/common/helpers/notify-client.js'
import { getRequestBaseUrl } from '~/src/server/common/helpers/request-url.js'
import { config } from '~/src/config/config.js'

const expiryDays = config.get('saveAndExit.expiryDays')

const securityQuestions = [
  {
    value: 'memorable-place',
    text: 'What is a memorable place you have visited?'
  },
  {
    value: 'favourite-character',
    text: 'What is the name of your favourite character from a story or TV show?'
  },
  {
    value: 'recommended-album',
    text: 'What album or song do you always recommend to others?'
  }
]

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * GET /call-for-sites/save-and-exit
 * @satisfies {Partial<ServerRoute>}
 */
export const saveAndExitController = {
  handler(request, h) {
    const saveProgress = request.yar.get('saveProgress')

    if (!saveProgress) {
      return h.redirect('/')
    }

    return h.view('save-and-exit/index', {
      pageTitle: 'Save your progress for later',
      securityQuestions,
      returnUrl: saveProgress.returnUrl,
      expiryDays
    })
  }
}

/**
 * POST /call-for-sites/save-and-exit
 * @satisfies {Partial<ServerRoute>}
 */
export const saveAndExitSubmitController = {
  async handler(request, h) {
    const saveProgress = request.yar.get('saveProgress')

    if (!saveProgress) {
      return h.redirect('/')
    }

    const payload = request.payload ?? {}
    const email = (payload.email ?? '').trim()
    const confirmEmail = (payload.confirmEmail ?? '').trim()
    const securityQuestion = payload.securityQuestion ?? ''
    const securityAnswer = (payload.securityAnswer ?? '').trim()

    const errors = {}

    if (!email) {
      errors.email = { text: 'Enter your email address' }
    } else if (!emailPattern.test(email)) {
      errors.email = {
        text: 'Enter an email address in the correct format, like name@example.com'
      }
    }

    if (!confirmEmail) {
      errors.confirmEmail = { text: 'Confirm your email address' }
    } else if (email && confirmEmail !== email) {
      errors.confirmEmail = { text: 'Email addresses must match' }
    }

    if (!securityQuestion) {
      errors.securityQuestion = { text: 'Select a security question to answer' }
    }

    if (!securityAnswer) {
      errors.securityAnswer = {
        text: 'Enter your answer to the security question'
      }
    }

    if (Object.keys(errors).length > 0) {
      const errorList = [
        { key: 'email', href: '#email' },
        { key: 'confirmEmail', href: '#confirmEmail' },
        { key: 'securityQuestion', href: '#securityQuestion' },
        { key: 'securityAnswer', href: '#securityAnswer' }
      ]
        .filter(({ key }) => errors[key])
        .map(({ key, href }) => ({ text: errors[key].text, href }))

      return h.view('save-and-exit/index', {
        pageTitle: 'Save your progress for later',
        securityQuestions,
        returnUrl: saveProgress.returnUrl,
        errors,
        errorList,
        values: { email, confirmEmail, securityQuestion, securityAnswer },
        expiryDays
      })
    }

    const token = uuidv4()
    const expiresAt = new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000)
    const securityAnswerHash = await hash(securityAnswer)

    try {
      await createSaveAndExitRecord({
        _id: token,
        email,
        securityQuestion,
        securityAnswerHash,
        formState: saveProgress.state ?? {},
        returnUrl: saveProgress.returnUrl ?? '/call-for-sites',
        expiresAt,
        invalidAttempts: 0,
        lockedAt: null,
        resumedAt: null,
        createdAt: new Date()
      })
    } catch (error) {
      request.logger.error(error, 'Failed to create save_and_exit record')
      return h
        .view('save-progress/error', {
          pageTitle: 'Sorry, there is a problem with the service'
        })
        .code(500)
    }

    const baseUrl = getRequestBaseUrl(request)
    const magicLinkUrl = `${baseUrl}/call-for-sites/resume?token=${token}`

    request.logger.info(`[DEV] Magic link for ${email}: ${magicLinkUrl}`)

    const tenant = request.app.tenant

    try {
      await sendNotifyEmail(
        email,
        {
          ref_number: saveProgress.refNumber ?? '',
          lpa_name: tenant.lpa.name,
          magic_link_url: magicLinkUrl,
          expiry_days: String(expiryDays),
          lpa_phone_number: tenant.lpa.phone,
          lpa_opening_hours: tenant.lpa.openingHours,
          lpa_call_charges: tenant.lpa.callCharges
        },
        tenant.notify.saveAndExitTemplateId,
        tenant.notify.apiKey
      )
    } catch (error) {
      request.logger.error(
        error,
        'Failed to send save-and-exit email via Notify'
      )
    }

    request.yar.clear('saveProgress')

    return h.view('save-and-exit/confirmation', {
      pageTitle: 'Your progress has been saved',
      email,
      expiryDays
    })
  }
}

/**
 * @import { ServerRoute } from '@hapi/hapi'
 */
