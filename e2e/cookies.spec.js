import { test, expect } from './test-support/test.js'

test('cookies page loads from the footer link', async ({ page }) => {
  // CSP violations and script failures show up as console errors
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })

  // Start on another page and use the footer link, to check the link works
  await page.goto('/privacy-notice')
  await page.getByRole('link', { name: 'Cookies policy' }).click()

  await expect(page).toHaveURL('/cookies')
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: 'Cookies on Submit a site for the local plan'
    })
  ).toBeVisible()

  // Check the essential cookies table lists both cookies
  const table = page.getByRole('table', { name: 'Essential cookies we use' })
  await expect(table).toBeVisible()
  await expect(table.getByRole('rowheader', { name: 'session' })).toBeVisible()
  await expect(table.getByRole('rowheader', { name: 'crumb' })).toBeVisible()

  // Assert no errors were found
  expect(errors).toEqual([])
})
