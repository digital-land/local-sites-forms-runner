import { test, expect } from './test-support/test.js'
import { stepsToSiteBoundaryPage } from './test-support/cfs-steps.js'

const BASE = '/call-for-sites'
const howDoYouWantToSelectYourSiteBoundary = '/how-do-you-want-to-select-your-site-boundary'

test('select site boundary using the map', { tag: '@smoke' }, async ({ page }) => {
  await stepsToSiteBoundaryPage(page)
  await expect(page).toHaveURL(`${BASE}${howDoYouWantToSelectYourSiteBoundary}`)
  await expect(
    page.getByRole('heading', {
      name: 'How do you want to find the site?'
    })
  ).toBeVisible()
  await page.getByRole('radio', { name: 'Find on a map' }).check()
  await page.getByRole('button', { name: 'Find address' }).click()

  await expect(page.getByText('Select the site boundary')).toBeVisible()
  await page.goto(
    `${BASE}/find-the-new-site?geospatialmap_0:center=-0.9855423,51.454239&geospatialmap_0:zoom=12.3892546`
  )
  await page.getByRole('button', { name: 'Close How to use this map' }).click()
  await page.getByRole('button', { name: 'Add shape' }).click()
  await page.locator('canvas').click({
    position: {
      x: 256,
      y: 187
    }
  })
  await page.locator('canvas').click({
    position: {
      x: 202,
      y: 220
    }
  })
  await page.locator('canvas').click({
    position: {
      x: 187,
      y: 265
    }
  })
  await page.locator('canvas').click({
    position: {
      x: 291,
      y: 311
    }
  })
  await page.locator('canvas').click({
    position: {
      x: 357,
      y: 216
    }
  })
  await page.locator('canvas').click({
    position: {
      x: 348,
      y: 171
    }
  })
  await page.getByRole('button', { name: 'Done' }).click()
  await page.getByRole('textbox', { name: 'Location 1 description' }).fill('Reading site')
  await page.getByRole('button', { name: 'Continue' }).click()

  // Assert the next page renders correctly instead of returning an error
  await expect(page).toHaveURL(`${BASE}/which-constraints-apply`)
  await expect(
    page.getByRole('heading', {
      name: 'Potential site constraints'
    })
  ).toBeVisible()
})
