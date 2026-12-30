export const modes = ['image', 'pdf', 'video', 'kit']
const allowed = {
  image: {
    format: ['jpg', 'png', 'webp', 'pdf'],
    scope: ['each', 'total', 'both'],
    bounds: ['exact', 'atMost', 'atLeast'],
    fit: ['cover', 'contain'],
    naming: ['original', 'identity', 'reverse', 'serial'],
  },
  pdf: { action: ['compress', 'merge', 'split', 'toImages'], exportAs: ['png', 'jpg'] },
  video: { format: ['mp4', 'webm'] },
}

export const slotTypes = [
  'portrait',
  'idFront',
  'idBack',
  'certificate',
  'signature',
  'supporting',
  'resume',
  'other',
]
const defaultSlots = [
  { type: 'portrait', format: 'jpg', max: 200000, width: 413, height: 579 },
  { type: 'idFront', format: 'jpg', max: 500000 },
  { type: 'idBack', format: 'jpg', max: 500000 },
  { type: 'certificate', format: 'pdf', max: 2000000 },
]
function slots(raw = defaultSlots) {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > 8) throw Error('kitBad')
  return raw.map((slot) => {
    if (!slot || !slotTypes.includes(slot.type) || !['jpg', 'png', 'webp', 'pdf'].includes(slot.format))
      throw Error('kitBad')
    const { format, max, width, height } = normalize('image', {
      format: slot.format,
      max: slot.max,
      width: slot.width,
      height: slot.height,
    })
    return {
      type: slot.type,
      format,
      max,
      width: format === 'pdf' ? 0 : width,
      height: format === 'pdf' ? 0 : height,
    }
  })
}
export function normalize(mode, raw = {}) {
  if (!modes.includes(mode)) throw Error('settingsError')
  const r = { mode }
  for (const [k, values] of Object.entries(allowed[mode] || {})) {
    r[k] = raw[k] ?? values[0]
    if (!values.includes(r[k])) throw Error('settingsError')
  }
  const num = (v, min, max) => {
    if (!/^\d+$/.test(String(v)) || Number(v) > max || Number(v) < min) throw Error('settingsError')
    return Number(v)
  }
  if (mode === 'kit') return { mode, max: num(raw.max ?? 8000000, 1, 500000000), slots: slots(raw.slots) }
  if (mode === 'image') {
    if (r.scope === 'both') r.total = num(raw.total ?? 5000000, 1, 2000000000)
    if (raw.strip === true || raw.strip === '1' || raw.strip === 1) r.strip = 1
    r.width = num(raw.width ?? 0, 0, 12000)
    r.height = num(raw.height ?? 0, 0, 12000)
    if (r.width * r.height > 32000000) throw Error('pixelsError')
    r.min = num(raw.min ?? 0, 0, 250000000)
  }
  r.max = num(raw.max ?? { image: 200000, pdf: 2000000, video: 10000000 }[mode], 1, 2000000000)
  if (r.min > r.max) throw Error('rangeError')
  return r
}
export function encodeTemplate(data) {
  const { mode, ...rest } = normalize(data.mode, data)
  if (mode === 'kit')
    rest.slots = rest.slots.map((x) => [x.type, x.format, x.max, x.width, x.height].join('.')).join('~')
  return new URLSearchParams({ mode, ...rest }).toString()
}
export function decodeTemplate(text) {
  const q = new URLSearchParams(text.replace(/^#/, ''))
  if (text.length > 550) throw Error('settingsError')
  const obj = Object.fromEntries(q)
  if (obj.mode === 'kit' && q.has('slots'))
    obj.slots = q
      .get('slots')
      .split('~')
      .map((str) => {
        const pieces = str.split('.')
        if (pieces.length !== 5) throw Error('kitBad')
        const [type, format, max, width, height] = pieces
        return { type, format, max, width, height }
      })
  return normalize(obj.mode, obj)
}

const factor = { gb: 1e9, mb: 1e6, kb: 1e3, b: 1, gib: 1073741824, mib: 1048576, kib: 1024 }
export function parse(input, mode = 'image') {
  const s = input
    .slice(0, 1600)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
  const fields = {}
  let ambiguous = false
  let review = false
  if (mode === 'image') {
    const formats = [
      ...new Set(Array.from(s.matchAll(/jpeg|jpg|png|webp/g), (m) => (m[0] === 'jpeg' ? 'jpg' : m[0]))),
    ]
    if (formats.length === 1) fields.format = formats[0]
    else if (formats.length) ambiguous = true
    const pairMatch = /(\d{1,6})\s*(?:px|像素|ピクセル|픽셀)?\s*(?:[x×✕*]|\bby\b)\s*(\d{1,6})(?!\d)/g
    const pairs = Array.from(s.matchAll(pairMatch))
    const upper =
      /(?:不[得]?(?:超过|超過|大于|大於)|最多|最大|上限|以内|以內|至多|至多为|不高于|以下|이하|최대|max(?:imum)?|no (?:more|larger) than|at most|up to|<=|≤)/
    const lower =
      /(?:不少于|不少於|不小于|不小於|不低于|不低於|至少|最低|最小|以上|이상|최소|at least|min(?:imum)?|>=|≥)/
    function dimension(match) {
      const left = s
        .slice(0, match.index)
        .split(/[,;，。、、\n]/)
        .at(-1)
        .slice(-22)
        .replace(/.*\d\s*(?:kb|mb|gb)/, '')
      const right = s.slice(match.index + match[0].length)
      if (/^\s*(?:mm|cm|厘米|毫米|英寸|inches)/.test(right)) ambiguous = true
      const suffix =
        right.match(
          /^\s*(?:px|pixels?|像素|ピクセル|픽셀)?\s*(?:以下|以内|以內|以上|이상|이하|maximum|minimum)/,
        )?.[0] || ''
      const context = left + match[0].split(/\d/)[0] + suffix
      if (upper.test(context) && lower.test(context)) ambiguous = true
      const b = upper.test(context) ? 'atMost' : lower.test(context) ? 'atLeast' : null
      if (b && fields.bounds && fields.bounds !== b) ambiguous = true
      if (b) fields.bounds = b
    }
    if (pairs.length === 1) {
      dimension(pairs[0])
      fields.width = +pairs[0][1]
      fields.height = +pairs[0][2]
    } else if (pairs.length) ambiguous = true
    else {
      for (const [k, exp] of [
        ['width', /(?:宽度?|寬度?|width|幅|横|너비|가로)[^\d,，;。]{0,14}(\d{1,6})(?!\d|\s*(?:k?b|mb|gb))/],
        ['height', /(?:高度?|height|高さ|縦|높이|세로)[^\d,，;。]{0,14}(\d{1,6})(?!\d|\s*(?:k?b|mb|gb))/],
      ]) {
        const m = s.match(exp)
        if (m) {
          fields[k] = +m[1]
          dimension(m)
        }
      }
    }
    if (
      /(?:不(?:能|可|要|允许|允許|得)?|禁止|勿|無需|无需)\s*裁[剪切]|(?:トリミング|切り抜き)(?:禁止|なし|不可)|자르기\s*(?:금지|없이)|do not crop|no crop|without cropping|uncropped/.test(
        s,
      )
    )
      fields.fit = 'contain'
    if (/白底|蓝底|紅底|红底|藍底|背景|배경|background|dpi|免冠/.test(s)) review = true
    if (/(?:编号|編號|学号|學號|番号|번호|\bid)\s*[+_&-]\s*(?:姓名|名字|氏名|이름|name)/.test(s))
      fields.naming = 'reverse'
    if (/(?:姓名|名字|氏名|이름|name)\s*[+_&-]\s*(?:编号|編號|学号|學號|番号|번호|id)/.test(s))
      fields.naming = 'identity'
    if (
      /合计|合計|总计|總計|合共|总共|总大小|總大小|總共|共计|전체|총|合わせて|まとめて|\btotal\b|combined/.test(
        s,
      )
    )
      fields.scope = 'total'
  }
  if (mode === 'video') {
    if (/\bwebm\b/.test(s)) fields.format = 'webm'
    else if (/\bmp4\b/.test(s)) fields.format = 'mp4'
  }
  const amounts = Array.from(s.matchAll(/(\d+(?:\.\d+)?)\s*(kib|mib|gib|kb|mb|gb|k|m|b)(?![a-z])/g))
  const bytes = (m) =>
    Math.round(Number(m[1]) * factor[m[2].length === 1 && m[2] !== 'b' ? m[2] + 'b' : m[2]])
  if (amounts.length === 2) {
    const between = s.slice(amounts[0].index + amounts[0][0].length, amounts[1].index).trim()
    const all =
      /(合计|合計|总计|總計|合共|总共|总大小|總大小|總共|共计|所有文件|전체|총|合わせて|まとめて|\btotal\b|combined)/
    const one = /(每[张張个個份幅]|单[张份个]|單[張份個]|あたり|ごと|장당|개당|\beach\b|\bper\b)/
    if (mode === 'image' && all.test(s) && one.test(s)) {
      const i = s.search(all) < s.search(one) ? 0 : 1
      const maxAt = (pos) => {
        const m = amounts[pos],
          before = s.slice(0, m.index),
          after = s.slice(m.index + m[0].length)
        if (/(?:至少|不少于|最少|min(?:imum)?|>=|≥)\s*$/.test(before) || /^\s*(?:以上|이상)/.test(after))
          ambiguous = true
        return (
          bytes(m) -
          (/(?:under|less than|小于|小於|低于|低於|<)\s*$/.test(before) || /^\s*(?:未満|미만)/.test(after)
            ? 1
            : 0)
        )
      }
      fields.scope = 'both'
      fields.max = maxAt(1 - i)
      fields.total = maxAt(i)
    } else if (/^(?:-|–|—|~|至|到|和|与|與|to|and|から|에서|(?:以上|이상)\s*[,、]?)$/.test(between)) {
      fields.min = bytes(amounts[0])
      fields.max = bytes(amounts[1])
    } else ambiguous = true
  } else if (amounts.length === 1) {
    const m = amounts[0],
      before = s.slice(0, m.index),
      after = s.slice(m.index + m[0].length)
    const pair = before.match(/(\d+(?:\.\d+)?)\s*(?:-|–|—|~|至|到|から|에서|\bto\b)\s*$/)
    if (pair) {
      fields.min = bytes(['', pair[1], m[2]])
      fields.max = bytes(m)
    } else if (
      /(?:最低|最小|至少|不少于|不小于|最少|최소|at least|min(?:imum)?|>=|≥)\s*:?\s*$/.test(before) ||
      /^\s*(?:以上|이상)/.test(after)
    )
      fields.min = bytes(m)
    else
      fields.max =
        bytes(m) -
        (/(?:under|less than|小于|小於|低于|低於|<)\s*$/.test(before) || /^\s*(?:未満|미만)/.test(after)
          ? 1
          : 0)
  } else if (amounts.length > 2) ambiguous = true
  if (fields.min > fields.max) ambiguous = true
  if (fields.min !== undefined && mode !== 'image') {
    delete fields.min
    ambiguous = true
  }
  if (fields.width === 0 || fields.height === 0 || /\d\s*(?:kb|mb)\/s/.test(s)) ambiguous = true
  return { fields, ambiguous, review }
}
export const allocation = (remaining, count) => Math.floor(remaining / count)
// Reserve smaller inputs at their actual size before dividing the remaining
// space. The loop recomputes the next allowance using measured output bytes.
export function batchLimit(budget, estimates, perFile, min = 0) {
  let count = estimates.length
  for (const size of estimates.slice(1).sort((a, b) => a - b)) {
    const reserve = Math.max(min, size)
    if (reserve >= allocation(budget, count)) break
    budget -= reserve
    count--
  }
  return Math.min(perFile, allocation(budget, count))
}
export function sizes(w, h, width, height, bounds = 'exact') {
  if (bounds !== 'exact') {
    const factor =
      bounds === 'atMost'
        ? Math.min(1, width ? width / w : Infinity, height ? height / h : Infinity)
        : Math.max(1, width / w, height / h)
    return sizes(w, h, Math.max(1, Math.round(w * factor)), Math.max(1, Math.round(h * factor)))
  }
  const W = width || (height ? Math.max(1, Math.round((w * height) / h)) : w)
  const H = height || (width ? Math.max(1, Math.round((h * width) / w)) : h)
  if (W > 12000 || H > 12000 || W * H > 32000000 || W < 1 || H < 1) throw Error('pixelsError')
  return [W, H]
}
export function box(w, h, W, H, fit, x = 0.5, y = 0.5) {
  const ratio = fit === 'cover' ? Math.max(W / w, H / h) : Math.min(W / w, H / h)
  const sw = w * ratio,
    sh = h * ratio
  return [(W - sw) * (fit === 'cover' ? x : 0.5), (H - sh) * (fit === 'cover' ? y : 0.5), sw, sh]
}
export function pageGroups(value, n) {
  if (!value.trim()) return Array.from({ length: n }, (_, k) => [k])
  const groups = []
  let total = 0
  for (const s of value.normalize('NFKC').split(',')) {
    const m = s.trim().match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/)
    if (!m) throw Error('pagesError')
    const a = Number(m[1]),
      b = Number(m[2] || m[1])
    total += b - a + 1
    if (!a || a > b || b > n || total > Math.max(n, 500)) throw Error('pagesError')
    groups.push(Array.from({ length: b - a + 1 }, (_, k) => a + k - 1))
  }
  return groups
}
export function fileName(original, ext, opt, seen, index = 1) {
  let stem = original.replace(/\.[^.]+$/, '')
  if (['identity', 'reverse'].includes(opt.naming)) {
    if (!opt.person?.trim() || !opt.number?.trim()) throw Error('identityError')
    stem = (opt.naming === 'reverse' ? [opt.number, opt.person] : [opt.person, opt.number])
      .map((x) => x.trim())
      .join('_')
  }
  if (opt.naming === 'serial') stem = (opt.prefix?.trim() || 'FileFit') + '_' + String(index).padStart(2, '0')
  stem =
    Array.from(stem.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069\\/:*?"<>|]/g, '_'))
      .slice(0, 54)
      .join('')
      .replace(/^[. ]+|[ .]+$/g, '') || 'FileFit'
  if (/^(?:con|prn|nul|aux|lpt\d|com\d)(?:\.|$)/i.test(stem)) stem = '_' + stem
  let n = 1,
    name = stem + '.' + ext
  while (seen.has(name.toLowerCase())) name = stem + ' (' + ++n + ').' + ext
  seen.add(name.toLowerCase())
  return name
}
