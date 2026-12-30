import { test } from 'node:test'
import assert from 'node:assert/strict'
import { formatPhone, PHONE_MASK } from '../src/phone.ts'

const FULL = '+7 701 123 45 67'
test('typing', () => {
  const type = (keys: string) => [...keys].reduce((v, k) => formatPhone(v + k), '+7 ')
  assert.equal(type('701'), '+7 701')
  assert.equal(type('7011'), '+7 701 1')
  assert.equal(type('7011234567'), FULL)
  assert.equal(type('87011234567'), FULL, 'habitual leading 8')
  assert.equal(type('70112345678'), FULL, 'extra digit is ignored')
  assert.equal(type('7a0-1'), '+7 701')
  assert.equal(FULL.length, PHONE_MASK.length)
})
test('pasting and autofill', () => {
  for (const v of ['+77011234567', '87011234567', '77011234567', '7011234567', '8 (701) 123-45-67', FULL]) {
    assert.equal(formatPhone(v), FULL, v)
    assert.equal(formatPhone(`+7 ${v}`, true), FULL, `pasted after prefix: ${v}`)
  }
})
test('deleting', () => {
  assert.equal(formatPhone(''), '')
  assert.equal(formatPhone('+7'), '+7 ')
  assert.equal(formatPhone('+'), '+7 ')
  assert.equal(formatPhone('7 701 12'), '+7 701 12')
})
