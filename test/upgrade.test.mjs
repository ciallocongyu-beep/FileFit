import test from 'node:test'
import assert from 'node:assert/strict'
import { parse, normalize, sizes, encodeTemplate, decodeTemplate, fileName } from '../src/rules.mjs'

test('constrained dimensions preserve aspect ratios across five languages', () => {
  for (const line of [
    '宽度不超过 800 像素，高度不超过 600 像素',
    '寬度不超過800像素，高度不超過600像素',
    '横800px以下、縦600px以下',
    '가로 800px 이하, 세로 600px 이하',
    'maximum width 800 px, maximum height 600 px',
  ]) {
    const { fields } = parse(line)
    assert.deepEqual([fields.bounds, fields.width, fields.height], ['atMost', 800, 600], line)
  }
  assert.deepEqual(sizes(1440, 1050, 800, 600, 'atMost'), [800, 583])
  assert.deepEqual(sizes(420, 280, 800, 600, 'atMost'), [420, 280])
  assert.deepEqual(sizes(240, 300, 600, 600, 'atLeast'), [600, 750])
  assert.equal(parse('no larger than 800 × 600 px').fields.bounds, 'atMost')
  assert.equal(parse('JPG 800x600, max 500 KB').fields.bounds, undefined)
})
test('prohibition on cropping, background review and ID-first filenames', () => {
  const result = parse('JPG，至少 600 × 600 像素，不能裁剪，白底，学号+姓名，200 KB 以内')
  assert.equal(result.fields.bounds, 'atLeast')
  assert.equal(result.fields.fit, 'contain')
  assert.equal(result.fields.naming, 'reverse')
  assert.ok(result.review)
  assert.equal(
    fileName('a.png', 'jpg', { ...result.fields, person: '小林', number: '123' }, new Set()),
    '123_小林.jpg',
  )
  for (const phrase of ['請勿裁切', 'トリミング禁止', '자르기 금지', 'do not crop'])
    assert.equal(parse(phrase).fields.fit, 'contain')
})
test('independent per-file and total limits, strict comparisons, template roundtrip', () => {
  const examples = [
    '每张小于 100 KB，所有文件合计不超过 1 MB',
    '每張小於 100 KB，總共 1 MB',
    '1枚あたり100KB未満、合計1MB以内',
    '장당 100KB 미만, 총 1MB 이하',
    'under 100 KB each, 1 MB total',
    'total 1MB, each under 100KB',
  ]
  for (const line of examples) {
    const { fields, ambiguous } = parse(line)
    assert.deepEqual([ambiguous, fields.scope, fields.max, fields.total], [false, 'both', 99999, 1e6], line)
    const c = normalize('image', { ...fields, person: 'secret' })
    assert.deepEqual(decodeTemplate(encodeTemplate(c)), c)
  }
  assert.ok(parse('1MB or 2MB').ambiguous)
  assert.ok(parse('PNG or JPG, 100 KB').ambiguous)
  assert.throws(() => normalize('image', { scope: 'both', max: 8000, total: 0 }))
})
test('template links carry slot rules without paths, free text or private input', () => {
  const kit = normalize('kit')
  assert.ok(kit.slots.length >= 3)
  const link = encodeTemplate({
    ...kit,
    person: 'secret',
    slots: kit.slots.map((v) => ({ ...v, file: 'hidden', text: 'secret' })),
  })
  assert.doesNotMatch(link, /secret|hidden/)
  assert.deepEqual(decodeTemplate(link), kit)
  assert.throws(() => normalize('kit', { slots: [] }))
  assert.throws(() => normalize('kit', { slots: [{ type: '<div>', format: 'jpg', max: 30 }] }))
  assert.throws(() => decodeTemplate('mode=kit&slots=invalid'))
  assert.equal(decodeTemplate('mode=image&width=413&height=579&format=jpg&min=20000&max=200000').min, 20000)
})
test('combined budgets reserve space for small files without degrading an already fitting pair', async () => {
  const { batchLimit } = await import('../src/rules.mjs')
  assert.equal(batchLimit(100000, [90000, 10000], 100000), 90000)
  assert.equal(batchLimit(100000, [90000, 10000], 65000), 65000)
  assert.equal(batchLimit(90000, [100000, 300000, 300000], 100000), 30000)
  assert.equal(batchLimit(100000, [90000, 1], 100000, 10000), 90000)
  assert.equal(parse('每张最多 100KB，总计最多 1MB').fields.total, 1000000)
  assert.equal(parse('照片宽度不超过800像素，高度不低于600像素').ambiguous, true)
})
