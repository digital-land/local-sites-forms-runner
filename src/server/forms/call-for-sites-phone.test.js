import definition from '~/src/server/forms/call-for-sites.json' with { type: 'json' }

function allComponents() {
  return (definition.pages ?? []).flatMap((page) => page.components ?? [])
}

const PHONE_FIELD_NAMES = ['theirPhone', 'phoneNumber']

// Each phone field has its own wording, so keep the expected messages per field
const EXPECTED_MESSAGES = {
  theirPhone: {
    required: 'Enter their phone number',
    pattern:
      'Enter a phone number, like 01623 960 001, 07700 900 982 or +44 808 157 0192'
  },
  phoneNumber: {
    required: 'Enter a phone number',
    pattern:
      'Enter a phone number in the correct format, like 07123 456789 or +44 7123 456789'
  }
}

const PHONE_PATTERN = /^\+?[\s()-]{0,4}\d(?:[\s()-]{0,4}\d){9,14}[\s()-]{0,4}$/

const phoneFields = allComponents().filter((c) =>
  PHONE_FIELD_NAMES.includes(c.name)
)

describe('call-for-sites phone number fields', () => {
  test('both phone fields exist', () => {
    expect(phoneFields.map((f) => f.name).sort()).toEqual(
      [...PHONE_FIELD_NAMES].sort()
    )
  })

  test.each(phoneFields.map((f) => [f.name, f]))(
    '%s is a TextField with a regex, tel autocomplete and custom messages',
    (name, field) => {
      const expected = EXPECTED_MESSAGES[name]

      expect(field.type).toBe('TextField')
      expect(field.schema.regex).toBeTruthy()
      expect(field.options.required).toBe(true)
      expect(field.options.autocomplete).toBe('tel')
      expect(field.options.customValidationMessages['string.empty']).toBe(
        expected.required
      )
      expect(field.options.customValidationMessages['any.required']).toBe(
        expected.required
      )
      expect(
        field.options.customValidationMessages['string.pattern.base']
      ).toBe(expected.pattern)
    }
  )

  test('every phone field uses exactly the expected pattern', () => {
    expect(phoneFields.map((f) => f.schema.regex)).toEqual(
      phoneFields.map(() => PHONE_PATTERN.source)
    )
  })

  describe('validation pattern', () => {
    const pattern = PHONE_PATTERN

    const valid = [
      '07123 456789',
      '020 7946 0000',
      '+44 7123 456789',
      '+44 (0)20 7946 0000',
      '01234567890',
      '(01234) 567890',
      '0113-496-0000'
    ]

    const invalid = [
      ['blank', ''],
      ['letters', '07123 45678a'],
      ['fully alphabetic', 'not a number'],
      ['too few digits (9)', '012345678'],
      ['too many digits (16)', '0123456789012345'],
      ['more than one plus', '++44 7123 456789'],
      ['plus not at the start', '44 +7123 456789'],
      ['unsupported symbol', '07123#456789']
    ]

    test.each(valid)('accepts %s', (value) => {
      expect(pattern.test(value)).toBe(true)
    })

    test.each(invalid)('rejects %s', (_label, value) => {
      expect(pattern.test(value)).toBe(false)
    })
  })
})
