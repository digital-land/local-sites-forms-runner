import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { load } from 'cheerio'
import nunjucks from 'nunjucks'

const dirname = path.dirname(fileURLToPath(import.meta.url))

const nunjucksEnvironment = nunjucks.configure(
  [
    'node_modules/govuk-frontend/dist/',
    path.resolve(dirname, '../templates'),
    path.resolve(dirname, '../components')
  ],
  {
    trimBlocks: true,
    lstripBlocks: true
  }
)

/**
 * Render a custom component macro (e.g. `appHeading`) and return a Cheerio API
 * over its HTML, so component templates can be asserted in isolation.
 * @param {string} componentName - folder/macro name, e.g. "heading"
 * @param {object} [params] - params passed to the macro
 * @param {string} [callBlock] - optional caller block content
 * @returns {import('cheerio').CheerioAPI}
 */
export function renderComponent(componentName, params, callBlock) {
  const macroName = `app${componentName.charAt(0).toUpperCase()}${componentName.slice(1)}`
  const macroPath = `${componentName}/macro.njk`
  const macroParams = JSON.stringify(params ?? {}, null, 2)

  let macroString = `{%- from "${macroPath}" import ${macroName} -%}`
  if (callBlock) {
    macroString += `{%- call ${macroName}(${macroParams}) -%}${callBlock}{%- endcall -%}`
  } else {
    macroString += `{{- ${macroName}(${macroParams}) -}}`
  }

  return load(nunjucksEnvironment.renderString(macroString, {}))
}
