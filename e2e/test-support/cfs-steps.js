import { expect } from '@playwright/test'

const BASE = '/call-for-sites'
const onBehalfOfSomeoneElsePath = '/on-behalf-of-someone-else'
const describesYouPath = '/describes-you'
const connectionToSitePath = '/connection-to-site'
const yourContactDetailsPath = '/your-contact-details'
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

export async function stepsToSiteBoundaryPage(page) {
  await page.goto(`${BASE}${onBehalfOfSomeoneElsePath}`)
  await onBehalfOfSomeoneElse(page)
  await describesYou(page)
  await connectionToSite(page)
  await yourContactDetails(page)
}
