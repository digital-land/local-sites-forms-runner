import { test, expect } from './test-support/test.js'

test('homepage loads and starts the call for sites journey', async ({ page }) => {
  // The errors check is because Content Security Policy (CSP) violations
  // and script failures show up as console errors, which the Jest tests
  // cannot see.
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })

  await page.goto('/')

  // Assert heading matches
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: 'Submit a site for the local plan'
    })
  ).toBeVisible()
  await page.getByRole('button', { name: 'Start now' }).click()

  // Assert url has changed given the new page and heading matches
  await expect(page).toHaveURL('/call-for-sites/on-behalf-of-someone-else')
  await expect(
    page.getByRole('heading', {
      name: 'Are you submitting this site on behalf of someone else?'
    })
  ).toBeVisible()

  // Assert no errors were found
  expect(errors).toEqual([])
})
