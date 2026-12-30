import { t } from './i18n.mjs'
import { $, escape as esc } from './options.mjs'
import { icon } from './icons.mjs'
import { slotTypes, normalize, fileName } from './rules.mjs'
import { picture } from './lib/image.mjs'
import { compress } from './lib/pdf.mjs'
import { check } from './lib/modules.mjs'
const choices = (list, sel, label) =>
  list
    .map(
      (key) =>
        '<option value="' + key + '" ' + (key === sel ? 'selected' : '') + '>' + label(key) + '</option>',
    )
    .join('')
const num = (k, val, label) =>
  '<label>' +
  label +
  '<input data-key="' +
  k +
  '" type="number" step="any" min="0" inputmode="decimal" placeholder="' +
  t('auto') +
  '" value="' +
  esc(val) +
  '"></label>'
export function kitEditor(state, changed) {
  const o = state.options
  $('options').innerHTML =
    '<div class="kitHead">' +
    num('amount', o.amount, t('totalMax') + ' (' + o.unit.toUpperCase() + ')') +
    '</div><p class="hint">' +
    t('kitHelp') +
    '</p><div class="kitEditor">' +
    o.slots
      .map(
        (slot, n) =>
          '<details data-index="' +
          n +
          '"><summary><b>' +
          String(n + 1).padStart(2, '0') +
          '</b>' +
          t(slot.type) +
          '<small>' +
          slot.format.toUpperCase() +
          ' · ' +
          slot.max / 1000 +
          ' KB</small>' +
          icon('down', 15) +
          '</summary>' +
          '<div class="extra"><div class="row"><label>' +
          t('kitList') +
          '<select data-key="type">' +
          choices(slotTypes, slot.type, t) +
          '</select></label><label>' +
          t('format') +
          '<select data-key="format">' +
          choices(['jpg', 'png', 'webp', 'pdf'], slot.format, (x) => x.toUpperCase()) +
          '</select></label></div>' +
          num('max', slot.max / 1000, t('max') + ' (KB)') +
          (slot.format === 'pdf'
            ? ''
            : '<div class="row">' +
              num('width', slot.width || '', t('width') + ' (px)') +
              num('height', slot.height || '', t('height') + ' (px)') +
              '</div>') +
          (o.slots.length > 1
            ? '<button class="quiet" data-remove="' + n + '">' + icon('x', 16) + t('remove') + '</button>'
            : '') +
          '</div></details>',
      )
      .join('') +
    '</div>' +
    (o.slots.length < 8
      ? '<button class="btn add" id="new-slot">' + icon('plus') + t('addSlot') + '</button>'
      : '')
  const redraw = (n) => {
    kitEditor(state, changed)
    changed()
    const detail = $('options').querySelector('[data-index="' + n + '"]')
    if (detail) detail.open = true
  }
  for (const input of $('options').querySelectorAll('[data-key]'))
    input.oninput = () => {
      const k = input.dataset.key
      if (k === 'amount') {
        o.amount = input.value
        changed()
        return
      }
      const row = input.closest('details'),
        n = +row.dataset.index,
        slot = o.slots[n]
      if (k === 'format' || k === 'type') {
        if (k === 'format' && (slot.format === 'pdf') !== (input.value === 'pdf')) {
          state.files[n] = null
          slot.width = 0
          slot.height = 0
        }
        slot[k] = input.value
        redraw(n)
      } else {
        slot[k] = k === 'max' ? Math.round(input.value * 1000) : Number(input.value)
        row.querySelector('small').textContent = slot.format.toUpperCase() + ' · ' + slot.max / 1000 + ' KB'
        changed()
      }
    }
  for (const b of $('options').querySelectorAll('[data-remove]'))
    b.onclick = () => {
      const n = +b.dataset.remove
      o.slots.splice(n, 1)
      state.files.splice(n, 1)
      redraw(-1)
    }
  if ($('new-slot'))
    $('new-slot').onclick = () => {
      o.slots.push({ type: 'supporting', format: 'pdf', max: 2000000, width: 0, height: 0 })
      redraw(o.slots.length - 1)
    }
}

export function kitQueue(
  state,
  { kind, accepts, changed, error, validBatch, bytes, busy, pdfSample, sample },
) {
  const slots = state.options.slots,
    files = state.files
  $('drop').hidden = true
  $('queue').hidden = false
  $('process').disabled = false
  $('queue').innerHTML =
    '<div class="between"><h2>' +
    t('kitList') +
    '<small>' +
    files.filter(Boolean).length +
    ' / ' +
    slots.length +
    '</small></h2><button id="clear-kit" class="quiet">' +
    t('clear') +
    '</button></div><div class="kitList">' +
    slots
      .map((s, n) => {
        const file = files[n]?.file,
          format = s.format === 'pdf' ? 'pdf' : 'image'
        const dims = s.width || s.height ? (s.width || '…') + ' × ' + (s.height || '…') + ' · ' : ''
        return (
          '<div class="slot"><span class="slotIcon">' +
          icon(format, 22) +
          '</span><div class="file-text"><b>' +
          t(s.type) +
          '</b><small>' +
          dims +
          s.format.toUpperCase() +
          ' · ' +
          s.max / 1000 +
          ' KB</small>' +
          (file ? '<span>' + icon('check', 15) + esc(file.name) + ' · ' + bytes(file.size) + '</span>' : '') +
          '</div>' +
          '<input data-kit-file="' +
          n +
          '" type="file" hidden accept="' +
          accepts[format] +
          '"><button class="btn" data-select="' +
          n +
          '">' +
          t('choose') +
          '</button>' +
          (file
            ? '<button class="square" data-clear="' +
              n +
              '" title="' +
              t('remove') +
              '">' +
              icon('x') +
              '</button>'
            : '') +
          '</div>'
        )
      })
      .join('') +
    '</div>' +
    (slots.some((_, n) => !files[n])
      ? '<button class="btn add" id="sample-kit">' + icon('folder') + t('exampleKit') + '</button>'
      : '')
  $('queue').onclick = (e) => {
    if (busy) return
    const el = e.target.closest('button')
    if (!el) return
    if (el.id === 'sample-kit') {
      const required = slots.map((s) => (s.format === 'pdf' ? 'pdf' : 'image'))
      const snap = state.options
      el.disabled = true
      Promise.all([
        required.includes('image') ? sample() : null,
        required.includes('pdf') ? pdfSample() : null,
      ])
        .then(([image, pdf]) => {
          if (!el.isConnected || snap !== state.options) return
          const newFiles = required.map((kind, n) => (files[n] ? null : kind === 'pdf' ? pdf : image))
          if (!validBatch(newFiles.filter(Boolean))) return error('limitError')
          newFiles.forEach((f, n) => {
            if (f) files[n] = { file: f }
          })
          changed()
        })
        .catch(() => error('error'))
        .finally(() => (el.disabled = false))
    }
    if (el.id === 'clear-kit') {
      state.files = []
      changed()
    }
    if (el.hasAttribute('data-clear')) {
      state.files[+el.dataset.clear] = null
      changed()
    }
    if (el.hasAttribute('data-select'))
      $('queue')
        .querySelector('[data-kit-file="' + el.dataset.select + '"]')
        .click()
  }
  for (const input of $('queue').querySelectorAll('input'))
    input.onchange = () => {
      const n = +input.dataset.kitFile,
        file = input.files[0]
      if (!file) return
      if (!file.size || kind(file) !== (slots[n].format === 'pdf' ? 'pdf' : 'image'))
        return error('fileError')
      if (!validBatch([file], files[n])) return error('limitError')
      files[n] = { file }
      changed()
    }
}

export async function packFiles(files, o, report, signal) {
  const results = [],
    issues = [],
    names = new Set()
  for (const [n, slot] of o.slots.entries()) {
    const f = files[n].file
    check(signal)
    try {
      const r =
        slot.format === 'pdf'
          ? (await compress(f, { max: slot.max, raster: false }, () => {}, signal))[0]
          : await picture(f, normalize('image', { ...slot, fit: 'contain' }), slot.max, {}, signal)
      if (r.blob.size > slot.max) throw Error('cannotFit')
      const name = fileName(String(n + 1).padStart(2, '0') + '_' + t(slot.type) + '.tmp', r.ext, {}, names)
      results.push({ ...r, name })
    } catch (e) {
      check(signal)
      issues.push({ name: t(slot.type), key: e.message === 'rasterNeeded' ? 'cannotFit' : e.message })
    }
    report((n + 1) / o.slots.length)
  }
  if (results.reduce((sum, x) => sum + x.blob.size, 0) > o.max)
    issues.push({ name: t('totalMax'), key: 'kitCap' })
  return { results, issues }
}
