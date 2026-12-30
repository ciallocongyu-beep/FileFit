import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const languages = ['en', 'zh-CN', 'zh-TW', 'ja', 'ko']
const dictionaries = languages.map((key) => JSON.parse(readFileSync('src/lang/' + key + '.json', 'utf8')))

test('every locale has every message and no empty strings', () => {
  const reference = Object.keys(dictionaries[0]).sort()
  assert.ok(reference.length >= 130)
  for (const dictionary of dictionaries) {
    assert.deepEqual(Object.keys(dictionary).sort(), reference)
    assert.ok(Object.values(dictionary).every((text) => typeof text === 'string' && text.trim().length))
  }
})

test('all five localized example sentences plug into the same parser', async () => {
  const { parse } = await import('../src/rules.mjs')
  for (const dictionary of dictionaries) {
    const r = parse(dictionary.sampleText)
    assert.equal(r.ambiguous, false)
    assert.deepEqual(r.fields, { format: 'jpg', width: 413, height: 579, min: 20000, max: 200000 })
  }
})
