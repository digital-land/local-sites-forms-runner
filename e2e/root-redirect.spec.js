import { test, expect } from './test-support/test.js'

test('site root redirects to the first question', async ({ page }) => {
  // The errors check is because Content Security Policy (CSP) violations
  // and script failures show up as console errors, which the Jest tests
  // cannot see.
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })

  await page.goto('/')

  // The root redirects to the first question
  await expect(page).toHaveURL('/call-for-sites/on-behalf-of-someone-else')
  await expect(
    page.getByRole('heading', {
      name: 'Are you submitting this site on behalf of someone else?'
    })
  ).toBeVisible()

  // Assert no errors were found
  expect(errors).toEqual([])
})
