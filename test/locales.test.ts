import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import ru from '../src/locales/ru.ts'
import kk from '../src/locales/kk.ts'

test('both languages have the same non-empty keys', () => {
  assert.deepEqual(Object.keys(kk).sort(), Object.keys(ru).sort())
  for (const [k, v] of [...Object.entries(ru), ...Object.entries(kk)]) assert.ok(v.trim(), k)
})

test('every key used in the source exists', () => {
  const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter(
    (f) => /\.(vue|ts)$/.test(f) && !f.includes('locales'),
  )
  for (const f of files) {
    for (const [, key] of readFileSync(`src/${f}`, 'utf8').matchAll(/\bt\('([^']+)'/g))
      assert.ok(key! in ru, `${f}: ${key}`)
    for (const [, key] of readFileSync(`src/${f}`, 'utf8').matchAll(/'(v\.\w+)'/g))
      assert.ok(key! in ru, `${f}: ${key}`)
  }
})
