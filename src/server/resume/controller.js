import { verify } from 'argon2'

import {
  getSaveAndExitRecord,
  updateSaveAndExitRecord
} from '~/src/server/common/helpers/mongo-client.js'
import { config } from '~/src/config/config.js'

const MAX_ATTEMPTS = config.get('saveAndExit.maxInvalidAttempts')
const SESSION_KEY = 'resumeAttempts'

const QUESTION_LABELS = {
  'memorable-place': 'What is a memorable place you have visited?',
  'favourite-character':
    'What is the name of your favourite character from a story or TV show?',
  'recommended-album': 'What album or song do you always recommend to others?'
}

function renderForm(
  h,
  { token, question, attempts, values = {}, errors = {}, errorList = [] }
) {
  const hasError = errorList.length > 0
  return h.view('resume/index', {
    pageTitle: hasError
      ? 'Error: Continue with your form'
      : 'Continue with your form',
    token,
    question,
    attempts,
    values,
    errors,
    errorList
  })
}

/**
 * GET /call-for-sites/resume?token=
 * @satisfies {Partial<ServerRoute>}
 */
export const resumeController = {
  async handler(request, h) {
    const token =
      typeof request.query.token === 'string'
        ? request.query.token
        : request.query.token?.[0]

    if (!token) {
      return h.view('resume/invalid', { pageTitle: 'Link invalid' })
    }

    let doc = null
    try {
      doc = await getSaveAndExitRecord(token)
    } catch (error) {
      request.logger.warn(error, 'Could not load save_and_exit record')
    }

    if (!doc) {
      return h.view('resume/invalid', { pageTitle: 'Link invalid' })
    }

    if (doc.expiresAt && new Date() > new Date(doc.expiresAt)) {
      return h.view('resume/invalid', { pageTitle: 'Link expired' })
    }

    if (doc.lockedAt) {
      return h.view('resume/locked', { pageTitle: 'Account locked' })
    }

    if (doc.resumedAt) {
      return h.view('resume/invalid', { pageTitle: 'Link already used' })
    }

    const attemptsLeft = MAX_ATTEMPTS - (doc.invalidAttempts ?? 0)
    request.yar.set(SESSION_KEY, attemptsLeft)

    return renderForm(h, {
      token,
      question:
        QUESTION_LABELS[doc.securityQuestion] ??
        QUESTION_LABELS['favourite-character'],
      attempts: attemptsLeft
    })
  }
}

/**
 * POST /call-for-sites/resume?token=
 * @satisfies {Partial<ServerRoute>}
 */
export const resumeSubmitController = {
  async handler(request, h) {
    const token =
      typeof request.query.token === 'string'
        ? request.query.token
        : request.query.token?.[0]
    const payload = request.payload ?? {}
    const answer = (payload.answer ?? '').trim()

    if (!token) {
      return h.view('resume/invalid', { pageTitle: 'Link invalid' })
    }

    let doc = null
    try {
      doc = await getSaveAndExitRecord(token)
    } catch (error) {
      request.logger.warn(error, 'Could not load save_and_exit record')
    }

    if (!doc) {
      return h.view('resume/invalid', { pageTitle: 'Link invalid' })
    }

    if (doc.expiresAt && new Date() > new Date(doc.expiresAt)) {
      return h.view('resume/invalid', { pageTitle: 'Link expired' })
    }

    if (doc.lockedAt) {
      return h.view('resume/locked', { pageTitle: 'Account locked' })
    }

    if (doc.resumedAt) {
      return h.view('resume/invalid', { pageTitle: 'Link already used' })
    }

    const question =
      QUESTION_LABELS[doc.securityQuestion] ??
      QUESTION_LABELS['favourite-character']
    const attemptsLeft = MAX_ATTEMPTS - (doc.invalidAttempts ?? 0)

    if (!answer) {
      return renderForm(h, {
        token,
        question,
        attempts: attemptsLeft,
        values: { answer },
        errors: {
          answer: { text: 'Enter your answer to the security question' }
        },
        errorList: [
          {
            text: 'Enter your answer to the security question',
            href: '#answer'
          }
        ]
      })
    }

    const correct = await verify(doc.securityAnswerHash, answer)

    if (correct) {
      await updateSaveAndExitRecord(token, { resumedAt: new Date() })
      request.yar.clear(SESSION_KEY)
      request.yar.set('pendingFormState', doc.formState)
      request.yar.set('pendingReturnUrl', doc.returnUrl ?? '/call-for-sites')
      // The success page reads its state from the session (pendingReturnUrl),
      // not the query, so redirect to a constant path — no user input reaches
      // the redirect target.
      return h.redirect('/call-for-sites/resume/success')
    }

    const newInvalidAttempts = (doc.invalidAttempts ?? 0) + 1
    const remaining = MAX_ATTEMPTS - newInvalidAttempts
    const locked = newInvalidAttempts >= MAX_ATTEMPTS

    await updateSaveAndExitRecord(token, {
      invalidAttempts: newInvalidAttempts,
      ...(locked ? { lockedAt: new Date() } : {})
    })

    if (locked) {
      return h.view('resume/locked', { pageTitle: 'Account locked' })
    }

    const errorText = `Your answer is incorrect. You have ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`

    return renderForm(h, {
      token,
      question,
      attempts: remaining,
      values: { answer },
      errors: { answer: { text: errorText } },
      errorList: [{ text: errorText, href: '#answer' }]
    })
  }
}

/**
 * GET /call-for-sites/resume/success
 * @satisfies {Partial<ServerRoute>}
 */
export const welcomeBackController = {
  handler(request, h) {
    const resumeUrl = request.yar.get('pendingReturnUrl') ?? '/call-for-sites'
    return h.view('resume/welcome-back', {
      pageTitle: 'Welcome back to your form',
      resumeUrl
    })
  }
}

/**
 * @import { ServerRoute } from '@hapi/hapi'
 */
