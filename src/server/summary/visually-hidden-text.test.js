import fs from 'node:fs'
import path from 'node:path'

import {
  CheckYourAnswersController,
  VISUALLY_HIDDEN_TEXT_OVERRIDES
} from '~/src/server/summary/controller.js'

/**
 * Calls the method directly against a plain object rather than a real
 * CheckYourAnswersController instance — it only touches the viewModel
 * argument, never `this`, so this keeps these as true unit tests without
 * needing to construct the engine's full page/model machinery.
 */
function applyOverrides(viewModel) {
  CheckYourAnswersController.prototype.applyVisuallyHiddenTextOverrides.call(
    {},
    viewModel
  )
}

/** A minimal viewModel with one section holding a single named row. */
function viewModelWithRow(
  name,
  visuallyHiddenText,
  { withActions = true } = {}
) {
  return {
    details: [{ items: [{ name }] }],
    checkAnswers: [
      {
        summaryList: {
          rows: [
            withActions
              ? { actions: { items: [{ visuallyHiddenText }] } }
              : { actions: { items: [] } }
          ]
        }
      }
    ]
  }
}

describe('#applyVisuallyHiddenTextOverrides', () => {
  test('overrides visually hidden text for a row whose component name is mapped', () => {
    const viewModel = viewModelWithRow(
      'behalfOfSomeoneElse',
      'Are you submitting this site on behalf of someone else?'
    )

    applyOverrides(viewModel)

    expect(
      viewModel.checkAnswers[0].summaryList.rows[0].actions.items[0]
        .visuallyHiddenText
    ).toBe('Submitted on behalf of someone else')
  })

  test('leaves a row untouched when its component name has no configured override', () => {
    const viewModel = viewModelWithRow(
      'someComponentNotInTheMap',
      'Some question?'
    )

    applyOverrides(viewModel)

    expect(
      viewModel.checkAnswers[0].summaryList.rows[0].actions.items[0]
        .visuallyHiddenText
    ).toBe('Some question?')
  })

  test('applies the override to every action on a row, not just the first', () => {
    const viewModel = {
      details: [{ items: [{ name: 'firstName' }] }],
      checkAnswers: [
        {
          summaryList: {
            rows: [
              {
                actions: {
                  items: [
                    { visuallyHiddenText: 'First name' },
                    { visuallyHiddenText: 'First name' }
                  ]
                }
              }
            ]
          }
        }
      ]
    }

    applyOverrides(viewModel)

    const { items } = viewModel.checkAnswers[0].summaryList.rows[0].actions
    expect(items[0].visuallyHiddenText).toBe('your first name')
    expect(items[1].visuallyHiddenText).toBe('your first name')
  })

  test('only overrides the matching row, leaving other rows in the same section alone', () => {
    const viewModel = {
      details: [
        { items: [{ name: 'firstName' }, { name: 'unmappedComponent' }] }
      ],
      checkAnswers: [
        {
          summaryList: {
            rows: [
              { actions: { items: [{ visuallyHiddenText: 'First name' }] } },
              {
                actions: { items: [{ visuallyHiddenText: 'Other question?' }] }
              }
            ]
          }
        }
      ]
    }

    applyOverrides(viewModel)

    const { rows } = viewModel.checkAnswers[0].summaryList
    expect(rows[0].actions.items[0].visuallyHiddenText).toBe('your first name')
    expect(rows[1].actions.items[0].visuallyHiddenText).toBe('Other question?')
  })

  test('does not throw when a mapped row has no actions (e.g. preview mode)', () => {
    const viewModel = viewModelWithRow('firstName', 'First name', {
      withActions: false
    })

    expect(() => applyOverrides(viewModel)).not.toThrow()
  })

  test('does not throw when details and checkAnswers are out of sync', () => {
    const viewModel = {
      details: [{ items: [{ name: 'firstName' }] }],
      checkAnswers: []
    }

    expect(() => applyOverrides(viewModel)).not.toThrow()
  })

  test('every configured override key matches a real component name in call-for-sites.json', () => {
    const formPath = path.resolve(
      import.meta.dirname,
      '../forms/call-for-sites.json'
    )
    const form = JSON.parse(fs.readFileSync(formPath, 'utf8'))

    const componentNames = new Set()
    for (const page of form.pages) {
      for (const component of page.components ?? []) {
        if (component.name) {
          componentNames.add(component.name)
        }
      }
    }

    const unknownKeys = Object.keys(VISUALLY_HIDDEN_TEXT_OVERRIDES).filter(
      (key) => !componentNames.has(key)
    )

    expect(unknownKeys).toEqual([])
  })
})
