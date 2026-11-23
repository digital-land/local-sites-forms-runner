import { expect } from '@playwright/test'

const BASE = '/call-for-sites'
const onBehalfOfSomeoneElsePath = '/on-behalf-of-someone-else'
const describesYouPath = '/describes-you'
const connectionToSitePath = '/connection-to-site'
const yourContactDetailsPath = '/your-contact-details'
const howToFindSitePath = '/how-do-you-want-to-select-your-site-boundary'
const findAnAddressPath = '/find-an-address'
const findTheNewSitePath = '/find-the-new-site'

// Map clicks (in pixels) that draw a shape around the test site
const readingSitePoints = [
  { x: 256, y: 187 },
  { x: 202, y: 220 },
  { x: 187, y: 265 },
  { x: 291, y: 311 },
  { x: 357, y: 216 },
  { x: 348, y: 171 }
]

const next = (page) => page.getByRole('button', { name: 'Continue' }).click()

export async function onBehalfOfSomeoneElse(page, choice = 'No') {
  await expect(page).toHaveURL(`${BASE}${onBehalfOfSomeoneElsePath}`)
  await expect(
    page.getByRole('heading', {
      name: 'Are you submitting this site on behalf of someone else?'
    })
  ).toBeVisible()
  await page.getByRole('radio', { name: choice }).check()
  await next(page)
}

export async function describesYou(page, choice = 'Private individual') {
  await expect(page).toHaveURL(`${BASE}${describesYouPath}`)
  await expect(
    page.getByRole('heading', {
      name: 'Which best describes you or your organisation?'
    })
  ).toBeVisible()
  await page.getByRole('radio', { name: choice }).check()
  await next(page)
}

export async function connectionToSite(page, choice = 'Land owner') {
  await expect(page).toHaveURL(`${BASE}${connectionToSitePath}`)
  await expect(
    page.getByRole('heading', {
      name: 'What is your main connection to the site?'
    })
  ).toBeVisible()
  await page.getByRole('radio', { name: choice }).check()
  await next(page)
}

export async function yourContactDetails(page, contactDetails = {}) {
  await expect(page).toHaveURL(`${BASE}${yourContactDetailsPath}`)
  const {
    title = 'Mr',
    firstName = 'John',
    lastName = 'Doe',
    phoneNumber = '07500000000',
    emailAddress = 'john.doe@example.com'
  } = contactDetails

  await expect(
    page.getByRole('heading', {
      name: 'Enter your contact details'
    })
  ).toBeVisible()
  await page.getByLabel('Title (optional)').fill(title)
  await page.getByLabel('First name').fill(firstName)
  await page.getByLabel('Last name').fill(lastName)
  await page.getByLabel('Phone number').fill(phoneNumber)
  await page.getByLabel('Email address').fill(emailAddress)
  await next(page)
}

export async function howToFindSite(page, choice = 'Find on a map') {
  await expect(page).toHaveURL(`${BASE}${howToFindSitePath}`)
  await expect(
    page.getByRole('heading', {
      name: 'How do you want to find the site?'
    })
  ).toBeVisible()
  await page.getByRole('radio', { name: choice }).check()
  await page.getByRole('button', { name: 'Find address' }).click()
}

export async function findAddressByPostcode(page, address = {}) {
  // Values from the mock OS Places fixtures (e2e/mocks/fixtures/os-places)
  const { postcode = 'RG1 1AA', uprn = '100000000001' } = address

  await expect(page).toHaveURL(`${BASE}${findAnAddressPath}`)
  await expect(
    page.getByRole('heading', { name: 'Find an address' })
  ).toBeVisible()
  await page.getByLabel('Postcode').fill(postcode)
  await page.getByRole('button', { name: 'Find address' }).click()

  // The mock returns 2 addresses for any postcode, so we get a list to pick from
  await expect(page).toHaveURL(`${BASE}${findAnAddressPath}?step=select`)
  await expect(
    page.getByRole('heading', { name: 'Select an address' })
  ).toBeVisible()
  await page.getByLabel('Select an address').selectOption(uprn)
  await page.getByRole('button', { name: 'Use this address' }).click()
}

// The boundary is always drawn, as the user cannot continue without one.
export async function drawSiteBoundary(page, boundary = {}) {
  const {
    points = readingSitePoints,
    description = 'Reading site',
    centreOnReading = true,
    submit = true
  } = boundary

  await expect(page.getByText('Select the site boundary')).toBeVisible()
  if (centreOnReading) {
    await page.goto(
      `${BASE}${findTheNewSitePath}?geospatialmap_0:center=-0.9855423,51.454239&geospatialmap_0:zoom=12.3892546`
    )
  }
  await page.getByRole('button', { name: 'Close How to use this map' }).click()
  // The real map (on Dev) needs time to load before we can click to draw
  // a shape. There is also no sign in the page when it is ready, so we need
  // to wait until there are no network requests.
  //
  // Playwright advises against 'networkidle', so we need to replace this
  // if the map ever adds a ready marker.
  await page.waitForLoadState('networkidle')
  await page.getByRole('button', { name: 'Add shape' }).click()
  for (const position of points) {
    await page.locator('canvas').click({ position })
  }
  await page.getByRole('button', { name: 'Done' }).click()
  await page
    .getByRole('textbox', { name: 'Location 1 description' })
    .fill(description)
  if (submit) {
    await next(page)
  }
}

export async function stepsToSiteBoundaryPage(page, contactDetails = {}) {
  await page.goto(`${BASE}${onBehalfOfSomeoneElsePath}`)
  await onBehalfOfSomeoneElse(page)
  await describesYou(page)
  await connectionToSite(page)
  await yourContactDetails(page, contactDetails)
}
