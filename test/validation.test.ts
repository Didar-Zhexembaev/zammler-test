import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { MessageKey } from '../src/i18n.ts'
import { rules as r, type Rule } from '../src/validation.ts'

const good = <T>(rule: Rule<T>, ...values: T[]) =>
  values.forEach((v) => assert.equal(rule(v), null, `should accept ${v}`))
const bad = <T>(rule: Rule<T>, key: MessageKey, ...values: T[]) =>
  values.forEach((v) => assert.equal(rule(v), key, `should reject ${v}`))

test('phone', () => {
  good(r.phone, '+7 701 123 45 67', '87011234567', '+7 (701) 123-45-67')
  bad(r.phone, 'v.phone', '123', '+1 701 123 45 67', '+7 701 123 45 6', '+7 701 123 45 67 8', 'abc')
  bad(r.phone, 'v.required', '')
})
test('text, email, password', () => {
  good(r.address, 'Абая 10')
  bad(r.address, 'v.address', 'Абая')
  bad(r.address, 'v.required', '    ')
  bad(r.address, 'v.tooLong', 'а'.repeat(301))
  good(r.email, 'a@b.kz')
  bad(r.email, 'v.email', 'a@b', 'a b@c.kz', '@c.kz')
  good(r.password, '12345678')
  bad(r.password, 'v.password', '1234567')
})
test('weight, date, code', () => {
  good(r.weight, 0.01, 1000, '2.5')
  bad(r.weight, 'v.weight', 0, -1, 1000.01)
  bad(r.weight, 'v.required', '')
  const date = r.dateFrom(() => '2026-12-30')
  good(date, '2026-12-30', '2027-01-01')
  bad(date, 'v.datePast', '2026-12-29')
  bad(date, 'v.required', '')
  good(r.code, '0042')
  bad(r.code, 'v.code', '', '123', '12a4')
})
