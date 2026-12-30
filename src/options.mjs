import { t } from './i18n.mjs'
import { icon } from './icons.mjs'
import { normalize, parse } from './rules.mjs'
export const $ = (key) => document.getElementById(key)
export const escape = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
export const button = (id, glyph, txt = id) =>
  ($(id).innerHTML = (glyph ? icon(glyph) : '') + '<span>' + t(txt) + '</span>')
const number = (id, value, placeholder = '', label = id) =>
  '<input inputmode="decimal" type="number" min="0" step="any" id="' +
  id +
  '" aria-label="' +
  t(label) +
  '" placeholder="' +
  placeholder +
  '" value="' +
  escape(value) +
  '">'
function select(id, options, val, format = false) {
  return (
    '<select id="' +
    id +
    '" aria-label="' +
    t(id) +
    '">' +
    options
      .map(
        (k) =>
          '<option value="' +
          k +
          '" ' +
          (k === val ? 'selected' : '') +
          '>' +
          (format ? (k === 'webm' ? 'WebM' : k === 'webp' ? 'WebP' : k.toUpperCase()) : t(k)) +
          '</option>',
      )
      .join('') +
    '</select>'
  )
}
const row = (id, element, key = id) =>
  '<div class="field"><label for="' + id + '">' + t(key) + '</label>' + element + '</div>'
const textInput = (id, value) =>
  '<input type="text" autocomplete="off" maxlength="48" id="' + id + '" value="' + escape(value) + '">'
export const presets = {
  image: [
    ['idPhoto', '413 × 579', { format: 'jpg', width: 413, height: 579, max: 200000 }],
    ['small', '100 KB', { format: 'jpg', max: 100000 }],
    ['email', '20 MB', { format: 'jpg', scope: 'total', max: 20000000 }],
  ],
  pdf: [
    ['small', '1 MB', { max: 1000000 }],
    ['small', '5 MB', { max: 5000000 }],
    ['email', '20 MB', { max: 20000000 }],
  ],
  video: [
    ['video', '5 MB', { max: 5000000 }],
    ['video', '10 MB', { max: 10000000 }],
    ['email', '20 MB', { max: 20000000 }],
  ],
}
export function create(mode, settings = {}) {
  const opt = normalize(mode, settings)
  const unit = opt.max >= 1000000 ? 'mb' : 'kb'
  return {
    ...opt,
    unit,
    amount: opt.max / (unit === 'mb' ? 1e6 : 1e3),
    combined: (opt.total || 5000000) / 1000,
    minimum: (opt.min || 0) / 1000,
    raw: '',
    range: '',
    prefix: '',
    person: '',
    number: '',
    raster: false,
    advanced: !!(
      opt.min ||
      opt.strip ||
      opt.scope === 'both' ||
      opt.scope === 'total' ||
      (opt.naming && opt.naming !== 'original')
    ),
  }
}
export function readSettings(state) {
  const o = state.options
  if (o.mode === 'kit')
    return normalize('kit', { slots: o.slots, max: Math.round(o.amount * (o.unit === 'mb' ? 1e6 : 1e3)) })
  const cfg = normalize(o.mode, {
    ...o,
    total: Math.round(o.combined * 1000),
    width: o.width || 0,
    height: o.height || 0,
    max:
      (o.mode === 'pdf' && o.action !== 'compress') || o.format === 'pdf'
        ? 2000000
        : Math.round(o.amount * (o.unit === 'mb' ? 1e6 : 1e3)),
    min: o.format === 'pdf' ? 0 : Math.round((o.minimum || 0) * 1000),
  })
  return { ...cfg, prefix: o.prefix, person: o.person, number: o.number, range: o.range, raster: o.raster }
}
export function renderOptions(state, events) {
  const o = state.options,
    mode = o.mode
  const max = row(
    'max',
    '<div class="combined">' +
      number('max', o.amount) +
      select('unit', ['kb', 'mb'], o.unit, true) +
      '</div>',
    o.scope === 'total' ? 'totalMax' : o.scope === 'both' ? 'perMax' : 'max',
  )
  const format =
    mode === 'pdf'
      ? ''
      : row(
          'format',
          select(
            'format',
            mode === 'video' ? ['mp4', 'webm'] : ['jpg', 'webp', 'png', 'pdf'],
            o.format,
            true,
          ),
        )
  let html = ''
  const example = mode === 'image' ? t('sampleText') : mode === 'pdf' ? 'PDF ≤ 2 MB' : 'MP4 ≤ 10 MB'
  if ((mode !== 'pdf' || o.action === 'compress') && o.format !== 'pdf') {
    html +=
      '<div class="parser"><div class="between"><label for="requirements">' +
      icon('magic', 17) +
      t('paste') +
      '</label><button id="example">' +
      t('example') +
      '</button></div><textarea spellcheck="false" rows="2" maxlength="1600" id="requirements" placeholder="' +
      (mode === 'image' ? t('placeholder') : example) +
      '">' +
      escape(o.raw) +
      '</textarea><div class="parse-row"><span id="detected" role="status"></span><button id="parse">' +
      icon('magic', 15) +
      t('parse') +
      '</button></div></div>'
  }
  if (mode === 'image' && o.format === 'pdf') {
    html += format + '<p class="hint">' + t('bookHelp') + '</p>'
  } else if (mode === 'image') {
    html += '<div class="row">' + format + max + '</div>'
    if (o.scope === 'both')
      html += row('total', number('total', o.combined, '', 'totalMax'), 'totalMax').replace(
        '</label>',
        ' (KB)</label>',
      )
    html +=
      '<div class="field"><div class="between"><label for="width">' +
      t('pixels') +
      ' (px)</label>' +
      '<span class="fit-options">' +
      select('bounds', ['exact', 'atMost', 'atLeast'], o.bounds) +
      (o.bounds === 'exact' ? select('fit', ['cover', 'contain'], o.fit) : '') +
      '</span>' +
      '</div><div class="dimensions">' +
      number('width', o.width || '', t('width')) +
      '<span>×</span>' +
      number('height', o.height || '', t('height')) +
      '</div></div>'
    html +=
      '<details id="more" ' +
      (o.advanced ? 'open' : '') +
      '><summary>' +
      t('more') +
      icon('down', 16) +
      '</summary><div class="extra">' +
      row('scope', select('scope', ['each', 'total', 'both'], o.scope)) +
      row('min', number('min', o.minimum)) +
      row('naming', select('naming', ['original', 'identity', 'reverse', 'serial'], o.naming))
    if (['identity', 'reverse'].includes(o.naming))
      html +=
        '<div class="row">' +
        row('person', textInput('person', o.person)) +
        row('number', textInput('number', o.number)) +
        '</div>'
    else if (o.naming === 'serial') html += row('prefix', textInput('prefix', o.prefix))
    html +=
      '<div><label class="agree"><input type="checkbox" id="strip" ' +
      (o.strip ? 'checked' : '') +
      '>' +
      t('strip') +
      '</label><p class="hint">' +
      t('metadata') +
      '</p></div>'
    html += '</div></details>'
  } else if (mode === 'pdf') {
    html += row('action', select('action', ['compress', 'merge', 'split', 'toImages'], o.action))
    if (o.action === 'compress')
      html +=
        max +
        '<label class="agree"><input type="checkbox" id="raster" ' +
        (o.raster ? 'checked' : '') +
        '>' +
        t('raster') +
        '</label><p class="hint">' +
        t('rasterHelp') +
        '</p>'
    if (o.action === 'merge') html += '<p class="hint">' + t('mergeHelp') + '</p>'
    if (o.action === 'toImages')
      html +=
        row('exportAs', select('exportAs', ['png', 'jpg'], o.exportAs, true)) +
        row('range', textInput('range', o.range), 'pages') +
        '<p class="hint">' +
        t('imagesHelp') +
        '</p>'
    if (o.action === 'split')
      html += row('range', textInput('range', o.range), 'pages') + '<p class="hint">' + t('pageHelp') + '</p>'
  } else html += '<div class="row">' + format + max + '</div><p class="hint">' + t('videoHelp') + '</p>'
  $('options').innerHTML = html
  for (const field of $('options').querySelectorAll('input,select,textarea')) {
    const keys = { total: 'combined', max: 'amount', min: 'minimum', requirements: 'raw' }
    field.oninput = () => {
      const k = keys[field.id] || field.id
      o[k] = field.type === 'checkbox' ? field.checked : field.value
      if (k === 'raw') {
        events.changed()
        o.dirty = !!o.raw.trim()
        o.review = false
        $('detected').textContent = o.dirty ? t('pending') : ''
        $('manual').hidden = !o.dirty
        return
      }
      if (['scope', 'naming', 'action', 'bounds', 'format'].includes(k)) {
        if (k === 'scope' || k === 'naming') o.advanced = true
        if (o.format === 'pdf' || (o.mode === 'pdf' && o.action !== 'compress')) {
          o.dirty = false
          o.raw = ''
        }
        if (o.format === 'pdf') {
          o.scope = 'each'
          o.naming = 'original'
          o.width = 0
          o.height = 0
        }
        renderOptions(state, events)
        $(k).focus({ preventScroll: true })
      }
      events.changed()
    }
  }
  const details = $('more')
  if (details)
    details.ontoggle = () => {
      if (details.isConnected) o.advanced = details.open
    }
  if ($('parse')) {
    $('detected').textContent = o.dirty ? t('pending') : o.review ? t('verifyRest') : ''
    $('detected').insertAdjacentHTML(
      'afterend',
      '<button type="button" class="quiet" id="manual">' + t('manual') + '</button>',
    )
    $('manual').hidden = !o.dirty
    $('manual').onclick = () => {
      o.dirty = false
      o.raw = ''
      o.review = false
      renderOptions(state, events)
      events.changed()
    }
    $('example').onclick = () => {
      o.raw = example
      $('requirements').value = o.raw
      $('parse').click()
    }
    $('parse').onclick = () => {
      o.dirty = true
      try {
        applyPending(state, events)
      } catch (e) {
        events.error(e.message)
      }
    }
  }
  $('presets').innerHTML =
    '<h3>' +
    t('templates') +
    '</h3><div>' +
    presets[mode]
      .map(
        ([key, n], j) =>
          '<button data-preset="' +
          j +
          '">' +
          icon(key, 18) +
          '<span>' +
          (mode === 'image' ? t(key) + ' ' : '') +
          n +
          '</span></button>',
      )
      .join('') +
    '</div>'
  $('presets').onclick = (e) => {
    const button = e.target.closest('button')
    if (!button) return
    state.options = create(mode, presets[mode][button.dataset.preset][2])
    renderOptions(state, events)
    events.changed()
    $('presets').querySelectorAll('button')[+button.dataset.preset].classList.add('picked')
  }
}
export function applyPending(state, events) {
  const o = state.options
  if (!o.dirty) return
  const { fields, ambiguous, review } = parse(o.raw, o.mode)
  if (ambiguous || !Object.keys(fields).length) {
    const key = ambiguous ? 'ambiguous' : 'notFound'
    $('detected').textContent = t(key)
    $('manual').hidden = false
    throw Error(key)
  }
  const values = normalize(o.mode, {
    format: o.format,
    fit: o.fit,
    strip: o.strip,
    ...fields,
    max: fields.max ?? Math.max(normalize(o.mode).max, fields.min || 0),
  })
  state.options = {
    ...create(o.mode, values),
    raw: o.raw,
    number: o.number,
    person: o.person,
    raster: o.raster,
    review,
  }
  renderOptions(state, events)
  $('detected').textContent = t(review ? 'verifyRest' : 'found')
  events.changed()
}
