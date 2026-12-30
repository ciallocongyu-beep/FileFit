import test from 'node:test'
import assert from 'node:assert/strict'
import {
  parse,
  encodeTemplate,
  decodeTemplate,
  normalize,
  fileName,
  sizes,
  pageGroups,
  box,
  allocation,
} from '../src/rules.mjs'

test('five language variants normalize to the same image constraints', () => {
  for (const s of [
    'JPG 格式，宽 413 像素，高 579 像素，文件大小在 20KB 至 200KB 之间，文件名为姓名＋编号。',
    'JPEG，413 × 579 像素，20 至 200 KB，檔名：姓名＋編號',
    'JPEG、４１３×５７９ピクセル、20KB～200KB、ファイル名：氏名＋番号',
    'JPG 413 x 579 픽셀, 20~200 KB, 파일명: 이름+번호',
    'JPG, 413 by 579 px, between 20 KB and 200 KB. Filename: name + ID',
  ]) {
    let r = parse(s).fields
    assert.deepEqual(
      [r.format, r.width, r.height, r.min, r.max, r.naming],
      ['jpg', 413, 579, 20000, 200000, 'identity'],
      s,
    )
  }
})
test('total budget and strict constraints', () => {
  for (const s of ['照片合计不超过5MB', '全部合計 5 MB 以下', '合計5MB以内', '총 5MB 이하', '5 MB total']) {
    const r = parse(s).fields
    assert.equal(r.scope, 'total', s)
    assert.equal(r.max, 5000000)
  }
  assert.equal(parse('PNG width: 800px under 1.5 MB').fields.max, 1499999)
  assert.equal(parse('50KB以上').fields.min, 50000)
  assert.equal(parse('최대 500KB').fields.max, 500000)
  assert.equal(parse('100 KB to 1 MB').fields.min, 100000)
  assert.deepEqual(parse('Max 1MB per photo, 4 MB total').fields, {
    scope: 'both',
    max: 1000000,
    total: 4000000,
  })
  assert.equal(parse('PNG or JPG, 500kb').ambiguous, true)
  assert.equal(parse('JPG must be ≤200 KB').fields.max, 200000)
  assert.equal(parse('20KB以上、200KB以下').fields.min, 20000)
  assert.equal(parse('图片 100 KB 以内').fields.max, 100000)
  assert.equal(parse('動画を10MB未満に圧縮', 'video').fields.max, 9999999)
  assert.equal(parse('WebM, under 5 MB', 'video').fields.format, 'webm')
  assert.equal(parse('PDF 2 MB 이하', 'pdf').fields.max, 2000000)
  assert.equal(parse('200KB-50KB').ambiguous, true)
  assert.equal(parse('JPG max 200 KB, 413 × 579 mm').ambiguous, true)
  assert.equal(parse('JPG 200KB 以内，文件名：姓名_学号').fields.naming, 'identity')
  assert.deepEqual(parse('high quality').fields, {})
})
test('share templates whitelist settings only, drop all free text and reject bad numbers', () => {
  const a = {
    ...normalize('image'),
    naming: 'identity',
    width: 413,
    height: 579,
    max: 200000,
    min: 20000,
    person: 'Secret',
    custom: 'private.png',
    raw: 'Very private',
  }
  const encoded = encodeTemplate(a)
  assert.doesNotMatch(encoded, /Secret|private/i)
  const back = decodeTemplate(encoded)
  for (const k of ['width', 'height', 'max', 'min', 'naming']) assert.equal(a[k], back[k])
  assert.equal(back.person, undefined)
  for (const value of ['#t=bad', 'width=-5&mode=image', 'mode=exe', 'mode=image&max=42&min=444'])
    assert.throws(() => decodeTemplate(value))
  assert.throws(() => normalize('image', { width: 25000 }))
  assert.throws(() => normalize('image', { max: 0 }))
})
test('predictable, safe and unique file names', () => {
  const set = new Set()
  assert.equal(fileName('x.png', 'jpg', {}, set), 'x.jpg')
  assert.equal(fileName('x.png', 'jpg', {}, set), 'x (2).jpg')
  assert.equal(
    fileName('x.png', 'jpg', { naming: 'identity', person: '小林', number: '013' }, set),
    '小林_013.jpg',
  )
  assert.doesNotMatch(fileName('../..\\ab?.png', 'webp', {}, set), /[/\\?]/)
  assert.doesNotMatch(fileName('CON.png', 'png', {}, set), /^CON[.]/i)
  assert.throws(() => fileName('x.jpg', 'jpg', { naming: 'identity' }, set))
})
test('crop, padding and proportional sizing', () => {
  assert.deepEqual(sizes(1200, 800, 300, 0), [300, 200])
  assert.deepEqual(sizes(100, 200, 0, 300), [150, 300])
  assert.deepEqual(box(800, 400, 200, 200, 'cover', 1, 0.5), [-200, 0, 400, 200])
  assert.deepEqual(box(800, 400, 200, 200, 'contain', 0.5, 0.5), [0, 50, 200, 100])
  assert.equal(allocation(10501, 3), 3500)
})
test('page groups validate and preserve order without unbounded expansion', () => {
  assert.deepEqual(pageGroups('1-2, 4，3', 4), [[0, 1], [3], [2]])
  assert.deepEqual(pageGroups('', 3), [[0], [1], [2]])
  for (const v of ['1-999999', 'x', '2-1', '0', '2-,5', '1,,2']) assert.throws(() => pageGroups(v, 4))
})
