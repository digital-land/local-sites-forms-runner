import { test, expect } from './test-support/test.js'

// Tagged @smoke so it runs in the build (test.yml) as well as on Dev
// (e2e-remote.yml runs every test)
test('privacy notice page loads from the footer link', { tag: '@smoke' }, async ({ page }) => {
  // CSP violations and script failures show up as console errors
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })

  // Start on home page and use the footer link, to check the link works
  // and the page displays correctly
  await page.goto('/')
  await page.getByRole('link', { name: 'Privacy policy' }).click()

  await expect(page).toHaveURL('/privacy-notice')
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: 'Privacy policy for Submit a Site'
    })
  ).toBeVisible()

  // Check a section of the page content is shown
  await expect(page.getByRole('heading', { level: 2, name: 'Who we are' })).toBeVisible()

  // Assert no errors were found
  expect(errors).toEqual([])
})
