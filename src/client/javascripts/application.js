import {
  createAll,
  Button,
  Checkboxes,
  ErrorSummary,
  Radios,
  ServiceNavigation,
  SkipLink
} from 'govuk-frontend'

import { initAll } from '@defra/forms-engine-plugin/shared.js'

createAll(Button)
createAll(Checkboxes)
createAll(ErrorSummary)
createAll(Radios)
createAll(ServiceNavigation)
createAll(SkipLink)

initAll()

// Printing requires JS, so the button ships hidden and is enabled here.
for (const button of document.querySelectorAll('[data-print-page]')) {
  button.removeAttribute('hidden')
  button.addEventListener('click', () => window.print())
}
