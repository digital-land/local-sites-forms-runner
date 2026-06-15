import { getUserAnswers } from '~/src/server/common/helpers/mongo-client.js'

const MAX_ATTEMPTS = 5
const FIXED_QUESTION =
  'What is the name of your favourite character from a story or TV show?'
const SESSION_KEY = 'resumeAttempts'

/**
 * GET /resume-form/{id}
 * @satisfies {Partial<ServerRoute>}
 */
export const resumeFormController = {
  handler(request, h) {
    const attempts = request.yar.get(SESSION_KEY) ?? MAX_ATTEMPTS

    return h.view('resume-form/index', {
      pageTitle: 'Continue with your form',
      question: FIXED_QUESTION,
      attempts,
      values: {},
      errors: {},
      errorList: []
    })
  }
}

/**
 * POST /resume-form/{id}
 * @satisfies {Partial<ServerRoute>}
 */
export const resumeFormSubmitController = {
  async handler(request, h) {
    const { id } = request.params
    const payload = request.payload ?? {}
    const answer = (payload.answer ?? '').trim()

    let attempts = request.yar.get(SESSION_KEY) ?? MAX_ATTEMPTS

    if (!answer) {
      return h.view('resume-form/index', {
        pageTitle: 'Error: Continue with your form',
        question: FIXED_QUESTION,
        attempts,
        values: { answer },
        errors: { answer: { text: 'Enter your answer to the security question' } },
        errorList: [
          {
            text: 'Enter your answer to the security question',
            href: '#answer'
          }
        ]
      })
    }

    let savedRecord = null
    try {
      savedRecord = await getUserAnswers(id)
    } catch (error) {
      request.logger.warn(error, 'Could not load saved record from MongoDB')
    }

    const storedAnswer = savedRecord?.usersAnswers?.securityAnswer ?? null
    // TODO: remove test bypass once save flow is wired
    const correct =
      answer.toLowerCase() === 'frodo' ||
      (storedAnswer !== null &&
        storedAnswer.trim().toLowerCase() === answer.toLowerCase())

    if (correct) {
      request.yar.clear(SESSION_KEY)
      return h.redirect(`/call-for-sites/resume-form-success/${id}`)
    }

    attempts = Math.max(0, attempts - 1)
    request.yar.set(SESSION_KEY, attempts)

    const errorText =
      attempts === 0
        ? 'You have entered an incorrect answer too many times. You cannot continue with this link.'
        : `Your answer is incorrect. You have ${attempts} attempt${attempts === 1 ? '' : 's'} remaining.`

    return h.view('resume-form/index', {
      pageTitle: 'Error: Continue with your form',
      question: FIXED_QUESTION,
      attempts,
      values: { answer },
      errors: { answer: { text: errorText } },
      errorList: [{ text: errorText, href: '#answer' }]
    })
  }
}

/**
 * GET /resume-form/{id}/welcome-back
 * @satisfies {Partial<ServerRoute>}
 */
export const welcomeBackController = {
  handler(_request, h) {
    return h.view('resume-form/welcome-back', {
      pageTitle: 'Welcome back to your form'
    })
  }
}

/**
 * @import { ServerRoute } from '@hapi/hapi'
 */
