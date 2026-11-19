import { test as setup, expect } from '@playwright/test'

import { DEV_AUTH_STATE } from './test-support/target.js'

// Login to the password-protected environment (Dev/Staging) once,
// and save the session so that every test starts already logged in.
setup('log in to the Dev site', async ({ page }) => {
  const password = process.env.E2E_ENV_PASSWORD
  if (!password) {
    throw new Error(
      'Set E2E_ENV_PASSWORD to run the e2e tests on a deployed site'
    )
  }

  await page.goto('/dev-auth/login')

  // Check we were not sent to another page first (e.g. a wrong base URL
  // or a firewall page), so the error shows where we actually landed
  await expect(page).toHaveURL(/\/dev-auth\/login/)
  await expect(
    page.getByRole('heading', { name: 'Development environment' })
  ).toBeVisible()
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Continue' }).click()

  // A wrong password stays on the login page
  await expect(page).not.toHaveURL(/\/dev-auth\/login/)

  await page.context().storageState({ path: DEV_AUTH_STATE })
})
