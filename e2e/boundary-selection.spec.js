import { NOTIFY_TEMPLATES } from './mocks/settings.js'
import { test, expect } from './test-support/test.js'
import {
  drawSiteBoundary,
  findAddressByPostcode,
  howToFindSite,
  stepsToSiteBoundaryPage
} from './test-support/cfs-steps.js'
import { findSubmission } from './test-support/database.js'
import { getSentEmails, uniqueEmail } from './test-support/emails.js'
import { LOCAL_ONLY, isRemote } from './test-support/target.js'

const BASE = '/call-for-sites'
const continueButton = (page) => page.getByRole('button', { name: 'Continue' })

test('select site boundary using the map', { tag: '@smoke' }, async ({ page }) => {
  // The real Planning Data finds no constraints at this boundary, so the
  // 'Potential site constraints' page is skipped, we need to come back to this
  // test and update with existing boundaries so that we can run the test
  // successfully both locally and on Dev environment
  test.skip(isRemote, LOCAL_ONLY)

  await stepsToSiteBoundaryPage(page)
  await howToFindSite(page)
  await drawSiteBoundary(page)

  // Assert the next page renders correctly instead of returning an error
  await expect(page).toHaveURL(`${BASE}/which-constraints-apply`)
  await expect(
    page.getByRole('heading', {
      name: 'Potential site constraints'
    })
  ).toBeVisible()
})

test('shows the site size for the drawn boundary', async ({ page }) => {
  test.skip(isRemote, LOCAL_ONLY)

  await stepsToSiteBoundaryPage(page)
  await howToFindSite(page)

  const siteSize = page.locator('#site-area')
  await expect(siteSize).toBeHidden()

  await drawSiteBoundary(page, { submit: false })
  await expect(siteSize).toBeVisible()
  await expect(siteSize).toHaveText(/^\s*Site size: (less than 0\.01|[\d,]+(\.\d{1,2})?) ha\s*$/)

  // Removing the boundary clears the size
  await page.getByRole('link', { name: 'Delete location' }).click()
  await expect(siteSize).toBeHidden()
})

test('select site boundary using a postcode', { tag: '@smoke' }, async ({ page }) => {
  // Uses fake addresses from the mock OS Places fixtures so we skip it
  // on Dev environment
  test.skip(isRemote, LOCAL_ONLY)

  await stepsToSiteBoundaryPage(page)
  await howToFindSite(page, 'Enter a postcode')
  await findAddressByPostcode(page)

  // The map page's Back link goes to the address list, which shows the app
  // knows we came from the postcode search
  await expect(page.getByRole('link', { name: 'Back', exact: true })).toHaveAttribute(
    'href',
    `${BASE}/find-an-address?step=select`
  )

  // The map is centred on the address, but a boundary must still be drawn
  await drawSiteBoundary(page, { centreOnReading: false })

  // Assert the next page renders correctly instead of returning an error
  await expect(page).toHaveURL(`${BASE}/which-constraints-apply`)
  await expect(
    page.getByRole('heading', {
      name: 'Potential site constraints'
    })
  ).toBeVisible()
})

test(
  'select site boundary using the map and submit',
  { tag: '@smoke' },
  async ({ page, request }) => {
    // Uses the fake SSSI constraint, the Notify mock and the test database,
    // and would create a real submission on a deployed site so we skip it
    // on Dev environment
    test.skip(isRemote, LOCAL_ONLY)

    // Own email address, so this test only sees its own emails
    const emailAddress = uniqueEmail()

    await stepsToSiteBoundaryPage(page, { emailAddress })
    await howToFindSite(page)
    await drawSiteBoundary(page)

    // 'Potential site constraints' page/step
    await expect(page).toHaveURL(`${BASE}/which-constraints-apply`)
    await expect(
      page.getByRole('heading', {
        name: 'Potential site constraints'
      })
    ).toBeVisible()
    await page.getByRole('link', { name: 'SSSI-E2E-001: Test Meadows' }).click()

    // 'A site of special scientific interest constraint may apply' page/step
    await expect(page).toHaveURL(/\/call-for-sites\/constraint-question\?entity=/)
    await expect(
      page.getByRole('heading', {
        name: 'A site of special scientific interest constraint may apply to your site'
      })
    ).toBeVisible()
    await page.getByRole('radio', { name: 'Yes', exact: true }).check()
    await continueButton(page).click()

    // 'How will you mitigate the constraint?' page/step
    await expect(page).toHaveURL(/\/call-for-sites\/constraint-mitigation\?entity=/)
    await expect(
      page.getByRole('heading', {
        name: 'How will you mitigate the site of special scientific interest constraint?'
      })
    ).toBeVisible()
    await page
      .getByRole('textbox', { name: 'How will you mitigate the' })
      .fill('This constraint will be mitigated')
    await continueButton(page).click()

    // Back on 'Potential site constraints' page/step
    await expect(page).toHaveURL(`${BASE}/which-constraints-apply`)
    await expect(
      page.getByRole('heading', {
        name: 'Potential site constraints'
      })
    ).toBeVisible()
    await continueButton(page).click()

    // 'Are you aware of any other constraints?' page/step
    await expect(page).toHaveURL(`${BASE}/aware-of-any-other-constraints`)
    await expect(
      page.getByRole('heading', {
        name: 'Are you aware of any other constraints?'
      })
    ).toBeVisible()
    await page.getByRole('radio', { name: 'No', exact: true }).check()
    await continueButton(page).click()

    // 'What is the site currently used for?' page/step
    await expect(page).toHaveURL(`${BASE}/what-is-site-currently-used-for`)
    await expect(
      page.getByRole('heading', {
        name: 'What is the site currently used for?'
      })
    ).toBeVisible()
    await page.getByRole('checkbox', { name: 'Office', exact: true }).check()
    await continueButton(page).click()

    // 'What is the current status of the site?' page/step
    await expect(page).toHaveURL(`${BASE}/current-status-of-site`)
    await expect(
      page.getByRole('heading', {
        name: 'What is the current status of the site?'
      })
    ).toBeVisible()
    await page.getByRole('radio', { name: 'In active use', exact: true }).check()
    await continueButton(page).click()

    // 'Are there existing uses on this site with a lease?' page/step
    await expect(page).toHaveURL(`${BASE}/existing-uses-of-site-with-lease`)
    await expect(
      page.getByRole('heading', {
        name: 'Are there existing uses on this site with a lease?'
      })
    ).toBeVisible()
    await page.getByRole('radio', { name: 'Yes', exact: true }).check()
    await continueButton(page).click()

    // 'When do the current leases expire?' page/step
    await expect(page).toHaveURL(`${BASE}/when-do-current-leases-expire`)
    await expect(
      page.getByRole('heading', {
        name: 'When do the current leases expire?'
      })
    ).toBeVisible()
    await page.getByRole('textbox', { name: 'Month' }).fill('06')
    await page.getByRole('textbox', { name: 'Year' }).fill('2058')
    await continueButton(page).click()

    // 'When are tenants expected to move out of the site?' page/step
    await expect(page).toHaveURL(`${BASE}/when-will-tenants-move-out`)
    await expect(
      page.getByRole('heading', {
        name: 'When are tenants expected to move out of the site?'
      })
    ).toBeVisible()
    await page.getByRole('textbox', { name: 'Month' }).fill('06')
    await page.getByRole('textbox', { name: 'Year' }).fill('2029')
    await continueButton(page).click()

    // 'What could the site be used for?' page/step
    await expect(page).toHaveURL(`${BASE}/what-could-site-be-used-for`)
    await expect(
      page.getByRole('heading', {
        name: 'What could the site be used for?'
      })
    ).toBeVisible()
    await page.getByRole('checkbox', { name: 'Office', exact: true }).check()
    await continueButton(page).click()

    // 'How much non-residential floorspace are you proposing?' page/step
    await expect(page).toHaveURL(`${BASE}/non-residential-floorspace`)
    await expect(
      page.getByRole('heading', {
        name: 'How much non-residential floorspace are you proposing?'
      })
    ).toBeVisible()
    await page.getByRole('textbox', { name: 'How much non-residential' }).fill('1340')
    await continueButton(page).click()

    // 'Does the landowner support the development of this land?' page/step
    await expect(page).toHaveURL(`${BASE}/landowner-supports-development`)
    await expect(
      page.getByRole('heading', {
        name: 'Does the landowner support the development of this land?'
      })
    ).toBeVisible()
    await page.getByRole('radio', { name: 'I do not know', exact: true }).check()
    await continueButton(page).click()

    // 'Are you willing for this site to be joined with adjacent sites or used for multiple developments?' page/step
    await expect(page).toHaveURL(`${BASE}/site-used-for-multiple-developments`)
    await expect(
      page.getByRole('heading', {
        name: 'Are you willing for this site to be joined with adjacent sites or used for multiple developments?'
      })
    ).toBeVisible()
    await page.getByRole('radio', { name: 'Yes', exact: true }).check()
    await continueButton(page).click()

    // 'Does the site have multiple land owners?' page/step
    await expect(page).toHaveURL(`${BASE}/site-multiple-owners`)
    await expect(
      page.getByRole('heading', {
        name: 'Does the site have multiple land owners?'
      })
    ).toBeVisible()
    await page.getByRole('radio', { name: 'I do not know', exact: true }).check()
    await continueButton(page).click()

    // 'Are there any access issues with the site?' page/step
    await expect(page).toHaveURL(`${BASE}/any-site-access-issues`)
    await expect(
      page.getByRole('heading', {
        name: 'Are there any access issues with the site?'
      })
    ).toBeVisible()
    await page.getByRole('radio', { name: 'No', exact: true }).check()
    await continueButton(page).click()

    // 'Is there existing vehicle access to and from the public highway?' page/step
    await expect(page).toHaveURL(`${BASE}/existing-vehicle-access-to-site`)
    await expect(
      page.getByRole('heading', {
        name: 'Is there existing vehicle access to and from the public highway?'
      })
    ).toBeVisible()
    await page.getByRole('radio', { name: 'Yes', exact: true }).check()
    await continueButton(page).click()

    // 'Does the site have any contamination or pollution constraints?' page/step
    await expect(page).toHaveURL(`${BASE}/contamination-or-pollution-constraints`)
    await expect(
      page.getByRole('heading', {
        name: 'Does the site have any contamination or pollution constraints?'
      })
    ).toBeVisible()
    await page.getByRole('radio', { name: 'No', exact: true }).check()
    await continueButton(page).click()

    // 'Does the site have any of these constraints?' page/step
    await expect(page).toHaveURL(`${BASE}/any-of-these-constraints-apply`)
    await expect(
      page.getByRole('heading', {
        name: 'Does the site have any of these constraints?'
      })
    ).toBeVisible()
    // Skipping optional answer
    await continueButton(page).click()

    // 'Has the site been marketed?' page/step
    await expect(page).toHaveURL(`${BASE}/has-the-site-been-marketed`)
    await expect(
      page.getByRole('heading', {
        name: 'Has the site been marketed?'
      })
    ).toBeVisible()
    await page.getByRole('radio', { name: 'No', exact: true }).check()
    await continueButton(page).click()

    // 'When do you expect the site to be ready for development?' page/step
    await expect(page).toHaveURL(`${BASE}/site-ready-for-development`)
    await expect(
      page.getByRole('heading', {
        name: 'When do you expect the site to be ready for development?'
      })
    ).toBeVisible()
    await page.getByRole('textbox', { name: 'Month' }).fill('08')
    await page.getByRole('textbox', { name: 'Year' }).fill('2030')
    await continueButton(page).click()

    // 'When do you expect the first units to be ready on site?' page/step
    await expect(page).toHaveURL(`${BASE}/first-units-ready-on-site`)
    await expect(
      page.getByRole('heading', {
        name: 'When do you expect the first units to be ready on site?'
      })
    ).toBeVisible()
    await page.getByRole('textbox', { name: 'Month' }).fill('11')
    await page.getByRole('textbox', { name: 'Year' }).fill('2030')
    await continueButton(page).click()

    // 'When do you expect the development to be complete?' page/step
    await expect(page).toHaveURL(`${BASE}/site-development-complete`)
    await expect(
      page.getByRole('heading', {
        name: 'When do you expect the development to be complete?'
      })
    ).toBeVisible()
    await page.getByRole('textbox', { name: 'Month' }).fill('02')
    await page.getByRole('textbox', { name: 'Year' }).fill('2031')
    await continueButton(page).click()

    // 'Add any other comments about the site' page/step
    await expect(page).toHaveURL(`${BASE}/additional-comments`)
    await expect(
      page.getByRole('heading', {
        name: 'Add any other comments about the site'
      })
    ).toBeVisible()
    // Skipping additional comments
    await continueButton(page).click()

    // 'Check your answers before submitting your site' page/step
    await expect(page).toHaveURL(`${BASE}/summary`)
    await expect(
      page.getByRole('heading', {
        name: 'Check your answers before submitting your site'
      })
    ).toBeVisible()
    await page.getByRole('button', { name: 'Submit' }).click()

    // Site submitted successfully
    await expect(page).toHaveURL(`${BASE}/status`)
    await expect(
      page.getByRole('heading', {
        name: 'Site submitted'
      })
    ).toBeVisible()
    await expect(page.getByText('Your reference number')).toBeVisible()

    // The reference number is the bold text in the green panel
    const referenceNumber = (await page.locator('.govuk-panel__body strong').textContent()).trim()
    expect(referenceNumber).not.toBe('')

    // Check the confirmation email was sent to the applicant
    const sentEmails = await getSentEmails(request, emailAddress)
    expect(sentEmails).toHaveLength(1)
    expect(sentEmails[0].templateId).toBe(NOTIFY_TEMPLATES.applicationReceived)
    expect(sentEmails[0].personalisation).toMatchObject({
      reference_number: referenceNumber,
      first_name: 'John',
      last_name: 'Doe'
    })

    // Check the answers were saved to the test database
    const submission = await findSubmission(referenceNumber)
    expect(submission, 'No submission saved for this reference').not.toBeNull()
    expect(submission.usersAnswers).toMatchObject({
      emailAddress,
      nonResidentialFloorspace: '1340'
    })
    expect(submission.usersAnswers.constraintsFound).not.toHaveLength(0)
  }
)
