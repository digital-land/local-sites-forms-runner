export const MOCK_SERVER_PORT = 4010
export const MOCK_SERVER_URL = `http://localhost:${MOCK_SERVER_PORT}`

// Fake GOV.UK Notify API key, uses the same shape as the
// real one since the Notify API client needs it that way.
export const NOTIFY_API_KEY =
  'e2e-00000000-0000-0000-0000-000000000000-00000000-0000-0000-0000-000000000000'

// Fake template IDs to helps check which email was sent
export const NOTIFY_TEMPLATES = {
  applicationReceived: 'e2e-application-received',
  applicationReceivedLpa: 'e2e-application-received-lpa',
  saveAndExit: 'e2e-save-and-exit'
}
