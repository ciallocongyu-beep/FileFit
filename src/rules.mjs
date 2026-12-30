export const modes = ['image', 'pdf', 'video']
const allowed = {
  image: {
    format: ['jpg', 'png', 'webp'],
    scope: ['each', 'total'],
    fit: ['cover', 'contain'],
    naming: ['original', 'identity', 'serial'],
  },
  pdf: { action: ['compress', 'merge', 'split'] },
  video: { format: ['mp4', 'webm'] },
}
export function normalize(mode, raw = {}) {
  if (!modes.includes(mode)) throw Error('settingsError')
  const r = { mode }
  for (const [k, values] of Object.entries(allowed[mode])) {
    r[k] = raw[k] ?? values[0]
    if (!values.includes(r[k])) throw Error('settingsError')
  }
  const num = (v, min, max) => {
    if (!/^\d+$/.test(String(v)) || Number(v) > max || Number(v) < min) throw Error('settingsError')
    return Number(v)
  }
  if (mode === 'image') {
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
  return new URLSearchParams({ mode, ...rest }).toString()
}
export function decodeTemplate(text) {
  const q = new URLSearchParams(text.replace(/^#/, ''))
  if (text.length > 550) throw Error('settingsError')
  return normalize(q.get('mode'), Object.fromEntries(q))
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
  if (mode === 'image') {
    const formats = [
      ...new Set(Array.from(s.matchAll(/jpeg|jpg|png|webp/g), (m) => (m[0] === 'jpeg' ? 'jpg' : m[0]))),
    ]
    if (formats.length === 1) fields.format = formats[0]
    else if (formats.length) ambiguous = true
    const pairs = Array.from(
      s.matchAll(/(\d{1,6})\s*(?:px|像素|ピクセル|픽셀)?\s*(?:[x×✕*]|\bby\b)\s*(\d{1,6})(?!\d)/g),
    )
    if (pairs.length === 1 && !/^\s*(?:mm|cm|厘米|毫米)/.test(s.slice(pairs[0].index + pairs[0][0].length))) {
      fields.width = +pairs[0][1]
      fields.height = +pairs[0][2]
    } else if (pairs.length) ambiguous = true
    else {
      const w = s.match(
        /(?:宽度?|寬度?|width|幅|横|너비|가로)\s*(?:为|為|是|は|:|=)?\s*(\d{1,6})(?!\d|\s*(?:k?b|mm|cm))/,
      )
      const h = s.match(
        /(?:高度?|height|高さ|縦|높이|세로)\s*(?:为|為|是|は|:|=)?\s*(\d{1,6})(?!\d|\s*(?:k?b|mm|cm))/,
      )
      if (w) fields.width = +w[1]
      if (h) fields.height = +h[1]
    }
    if (/(?:姓名|名字|氏名|이름|name)\s*[+_&-]\s*(?:编号|編號|学号|學號|番号|번호|id)/.test(s))
      fields.naming = 'identity'
    if (/合计|合計|总共|总大小|總大小|總共|共计|전체|총|合わせて|まとめて|\btotal\b|combined/.test(s))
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
    if (/^(?:-|–|—|~|至|到|和|与|與|to|and|から|에서|(?:以上|이상)\s*[,、]?)$/.test(between)) {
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
  return { fields, ambiguous }
}
export const allocation = (remaining, count) => Math.floor(remaining / count)
export function sizes(w, h, width, height) {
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
  if (opt.naming === 'identity') {
    if (!opt.person?.trim() || !opt.number?.trim()) throw Error('identityError')
    stem = opt.person.trim() + '_' + opt.number.trim()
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
