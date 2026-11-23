import { saveUserAnswers } from '~/src/server/common/helpers/mongo-client.js'
import { config } from '~/src/config/config.js'

const referenceNumberKey = '$$__referenceNumber'
const expiryDays = config.get('saveProgress.expiryDays')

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
 * GET /save-progress
 * Renders the "Save your progress for later" page.
 * @satisfies {Partial<ServerRoute>}
 */
export const saveProgressController = {
  handler(request, h) {
    const saveProgress = request.yar.get('saveProgress')

    if (!saveProgress) {
      return h.redirect('/')
    }

    return h.view('save-progress/index', {
      pageTitle: 'Save your progress for later',
      securityQuestions,
      returnUrl: saveProgress.returnUrl,
      expiryDays
    })
  }
}

/**
 * POST /save-progress
 * Validates the form and, on success, persists the stashed form answers and
 * shows the confirmation page.
 * @satisfies {Partial<ServerRoute>}
 */
export const saveProgressSubmitController = {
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

      return h.view('save-progress/index', {
        pageTitle: 'Save your progress for later',
        securityQuestions,
        returnUrl: saveProgress.returnUrl,
        errors,
        errorList,
        values: { email, confirmEmail, securityQuestion, securityAnswer },
        expiryDays
      })
    }

    const usersAnswers = saveProgress.state ?? {}
    const referenceNumber = usersAnswers[referenceNumberKey]

    if (!referenceNumber) {
      request.logger.error(
        'Unable to save usersAnswers: $$__referenceNumber not found in stashed state'
      )
      return showDbServiceError(h)
    }

    try {
      await saveUserAnswers(
        referenceNumber,
        usersAnswers,
        request.app.tenant.lpa.name
      )
      request.logger.info(
        `Saved usersAnswers with document _id=${referenceNumber}`
      )
    } catch (error) {
      request.logger.error(error, 'Failed to save usersAnswers to database')
      return showDbServiceError(h)
    }

    request.yar.clear('saveProgress')

    return h.view('save-progress/confirmation', {
      pageTitle: 'Your progress has been saved',
      email,
      expiryDays
    })
  }
}

function showDbServiceError(h) {
  return h
    .view('save-progress/error', {
      pageTitle: 'Sorry, there is a problem with the service'
    })
    .code(500)
}

/**
 * @import { ServerRoute } from '@hapi/hapi'
 */
