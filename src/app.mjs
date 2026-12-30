import { modes, encodeTemplate, decodeTemplate, fileName, batchLimit } from './rules.mjs'
import { $, escape as esc, button, create, renderOptions, applyPending, readSettings } from './options.mjs'
import { lang, t, change } from './i18n.mjs'
import { icon as i } from './icons.mjs'
import { decode, draw, picture, sample, thumbnail } from './lib/image.mjs'
import { merge, split, compress, pagesToImages, imagesToPDF } from './lib/pdf.mjs'
import { video } from './lib/video.mjs'
import { moduleFor, check } from './lib/modules.mjs'
import { zipSync } from 'fflate'
import { templates, compareImage, initShell } from './features.mjs'
import { kitEditor, kitQueue, packFiles } from './kit.mjs'
import qrcode from 'qrcode-generator'

const defaults = (m) => ({ options: create(m), files: [], results: [], issues: [] })
const states = Object.fromEntries(modes.map((m) => [m, defaults(m)]))
const local = location.protocol === 'file:'
const home = 'https://github.com/ciallocongyu-beep/FileFit'
const accepts = {
  image: '.jpg,.jpeg,.png,.webp,.heic,.heif,.avif',
  pdf: '.pdf',
  video: '.mp4,.webm,.mov,.mkv,.m4v',
}
const kind = (f) => modes.find((m) => accepts[m].split(',').some((ext) => f.name.toLowerCase().endsWith(ext)))
const bytes = (n) =>
  n >= 1e6 ? +(n / 1e6).toFixed(4) + ' MB' : n >= 1000 ? +(n / 1000).toFixed(3) + ' KB' : n + ' B'
const sum = (list) => list.reduce((s, x) => s + (x.file || x.blob).size, 0)
const entryButton = (name, num, key = name) =>
  '<button class="square" data-op="' +
  name +
  '" data-n="' +
  num +
  '" aria-label="' +
  t(key) +
  '" title="' +
  t(key) +
  '">' +
  i(name, 17) +
  '</button>'
let mode = 'image',
  state = states[mode],
  busy,
  timer,
  cleanup
const alert = (key) => {
  $('error').hidden = !key
  $('error').textContent = key ? t(key) : ''
}
function notice(key) {
  clearTimeout(timer)
  $('toast').textContent = t(key)
  $('toast').hidden = false
  timer = setTimeout(() => ($('toast').hidden = true), 3400)
}
function modal(title, inner) {
  $('dialog-title').textContent = title
  $('body').innerHTML = inner
  $('dialog').showModal()
  $('dialog').scrollTop = 0
}
$('close').onclick = () => $('dialog').close()
$('dialog').onclose = () => {
  cleanup?.()
  cleanup = null
  $('body').replaceChildren()
}
$('dialog').onclick = (e) => {
  const r = $('dialog').getBoundingClientRect()
  if (
    e.target === $('dialog') &&
    (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
  )
    $('dialog').close()
}
function show() {
  document.documentElement.lang = lang
  document.title = 'FileFit · ' + t(mode + 'Title')
  $('toast').hidden = true
  $('language').value = lang
  $('language').setAttribute('aria-label', t('language'))
  $('globe').innerHTML = i('globe', 17)
  $('tabs').innerHTML = modes
    .map(
      (m) =>
        '<button data-mode="' + m + '" aria-pressed="' + (m === mode) + '">' + i(m, 19) + t(m) + '</button>',
    )
    .join('')
  button('help', 'help')
  $('help').title = t('help')
  $('github').innerHTML = i('github', 21)
  document.querySelector('h1').textContent = t(mode + 'Title')
  $('lead').textContent = t(mode + 'Lead')
  button('share', 'share')
  button('favorites', 'star')
  $('favorites').title = t('favorites')
  $('share').title = t('share')
  $('theme').innerHTML = i('moon', 19)
  $('theme').title = t('appearance')
  button('install', null)
  button('settings', 'settings', mode === 'kit' ? 'kitSettings' : 'settings')
  button('reset', 'reset')
  const suffix = mode === 'pdf' ? 'Pdf' : mode === 'image' ? 'Image' : 'Video'
  $('drop-title').textContent = t('drop' + suffix)
  $('formats').textContent =
    mode === 'pdf'
      ? t('hintPdf')
      : (mode === 'image' ? 'JPG, PNG, WebP, HEIC, AVIF' : 'MP4, MOV, WebM, MKV') + ' · ' + t('batch')
  $('file').accept = accepts[mode] || ''
  button('pick', 'plus', 'pick' + suffix)
  button('sample', null, mode === 'image' ? 'sample' : 'samplePdf')
  $('sample').hidden = mode === 'video'
  $('privacy').innerHTML = i('shield', 17) + t('private')
  $('close').innerHTML = i('x')
  $('close').title = t('close')
  $('offline').hidden = local
  if (location.origin === 'https://filefit-local.bravebench16.chatgpt.site')
    $('offline').href = home + '/releases/latest/download/FileFit.html'
  button('offline', 'download')
  button('source', null)
  button('licenses', null, 'license')
  alert()
  options()
  queue()
  output()
}
function options() {
  $('presets').hidden = mode === 'kit'
  if (mode === 'kit') return kitEditor(state, changed)
  renderOptions(state, { changed, error: alert })
}
function discard() {
  for (const x of state.results) URL.revokeObjectURL(x.url)
  state.results = []
  state.issues = []
}
function changed() {
  if (busy) return
  discard()
  alert()
  queue()
  output()
}
function switchTo(m) {
  if (busy || !modes.includes(m)) return
  mode = m
  state = states[m]
  show()
}
$('tabs').onclick = (e) => {
  const m = e.target.closest('button')?.dataset.mode
  if (m) switchTo(m)
}
$('language').onchange = (e) => {
  change(e.target.value)
  show()
}
$('reset').onclick = () => {
  if (mode === 'kit') state.files = []
  state.options = create(mode)
  changed()
  options()
}
$('pick').onclick = () => $('file').click()
$('file').onchange = (e) => {
  add([...e.target.files])
  e.target.value = ''
}
$('drop').onclick = (e) => {
  if (!e.target.closest('button')) $('file').click()
}
async function pdfSample() {
  const lib = await moduleFor('pdf')
  const pdf = await lib.PDFDocument.create()
  for (let j = 1; j <= 3; j++) {
    const page = pdf.addPage([400, 530])
    page.drawText('FileFit   /   ' + j, { x: 30, y: 460, size: 24, color: lib.rgb(0.04, 0.42, 0.32) })
    page.drawRectangle({
      x: 30,
      y: 60,
      width: 340,
      height: 360,
      color: lib.rgb(0.78, 0.95 - j * 0.035, 0.9),
    })
  }
  return new File([await pdf.save()], 'FileFit.pdf', { type: 'application/pdf' })
}
$('sample').onclick = async () => {
  const active = mode
  $('sample').disabled = true
  try {
    let example
    if (mode === 'image') example = await sample()
    else example = await pdfSample()
    if (active === mode) add([example])
  } catch {
    alert('error')
  } finally {
    $('sample').disabled = false
  }
}
for (const type of ['dragenter', 'dragover', 'dragleave', 'drop'])
  window.addEventListener(type, (e) => {
    if (!e.dataTransfer?.types.includes('Files')) return
    e.preventDefault()
    document.body.classList.toggle('dragging', type === 'dragenter' || type === 'dragover')
    if (type === 'drop') add([...e.dataTransfer.files])
  })
window.addEventListener('paste', (e) => {
  if (e.target.closest('textarea,input,select,dialog')) return
  const files = [...e.clipboardData.files]
  if (files.length) add(files)
})
function validBatch(extra, replace) {
  const files = Object.values(states)
    .flatMap((s) => s.files)
    .filter((x) => x && x !== replace)
    .map((x) => x.file)
    .concat(extra)
  return files.length <= 40 && files.reduce((n, f) => n + f.size, 0) <= 500000000
}
function add(files) {
  if (!files.length || busy || $('dialog').open) return
  const m = kind(files[0])
  if (!m || files.some((x) => kind(x) !== m || !x.size)) return alert('fileError')
  if (mode === 'kit') {
    const slots = state.options.slots
    const free = slots
      .map((s, n) => (!state.files[n] && (s.format === 'pdf' ? 'pdf' : 'image') === m ? n : -1))
      .filter((n) => n >= 0)
    if (free.length < files.length) return alert('fileError')
    if (!validBatch(files)) return alert('limitError')
    files.forEach((file, n) => (state.files[free[n]] = { file }))
    return changed()
  }
  if (!validBatch(files)) return alert('limitError')
  if (m !== mode) switchTo(m)
  const rows = files.map((file) => ({ file, pos: { x: 0.5, y: 0.5 } }))
  state.files.push(...rows)
  changed()
  if (mode === 'image') thumbs(rows, state)
}
async function thumbs(rows, owner) {
  for (const row of rows) {
    if (!owner.files.includes(row)) continue
    try {
      const info = await thumbnail(row.file)
      if (!owner.files.includes(row)) URL.revokeObjectURL(info.url)
      else {
        Object.assign(row, info)
        if (state === owner && !busy) queue()
      }
    } catch {
      row.failed = true
      if (state === owner && !busy) queue()
    }
  }
}
function queue() {
  if (mode === 'kit') {
    kitQueue(state, { kind, accepts, changed, error: alert, validBatch, bytes, busy, pdfSample, sample })
    button('process', busy ? 'x' : 'run', busy ? 'cancel' : state.results.length ? 'again' : 'process')
    return
  }
  const files = state.files
  $('queue').onclick = handleQueue
  $('queue').hidden = !files.length
  $('drop').hidden = !!files.length
  $('process').disabled = !files.length && !busy
  button('process', busy ? 'x' : 'run', busy ? 'cancel' : state.results.length ? 'again' : 'process')
  $('queue').innerHTML =
    '<div class="between"><h2>' +
    t('files') +
    ' <small>' +
    files.length +
    '</small></h2><button data-op="clear" class="quiet">' +
    t('clear') +
    '</button></div><div class="entries">' +
    files
      .map(
        (x, n) =>
          '<div class="entry"><div class="thumb">' +
          (x.url ? '<img src="' + x.url + '" alt="">' : i(mode, 24)) +
          '</div><div class="file-text"><b title="' +
          esc(x.file.name) +
          '">' +
          esc(x.file.name) +
          '</b><small>' +
          (x.failed ? t('imageError') : (x.info ? x.info + ' · ' : '') + bytes(x.file.size)) +
          '</small></div><div class="entry-buttons">' +
          (mode === 'image' &&
          state.options.bounds === 'exact' &&
          state.options.width &&
          state.options.height &&
          state.options.fit === 'cover'
            ? entryButton('crop', n)
            : '') +
          ((mode === 'pdf' || state.options.format === 'pdf') && files.length > 1
            ? (n ? entryButton('up', n) : '') + (n < files.length - 1 ? entryButton('down', n) : '')
            : '') +
          entryButton('x', n, 'remove') +
          '</div></div>',
      )
      .join('') +
    '</div><button class="btn add" data-op="add">' +
    i('plus') +
    t('add') +
    '</button>'
}
function handleQueue(e) {
  if (busy) return
  const el = e.target.closest('button')
  if (!el) return
  const index = +el.dataset.n,
    op = el.dataset.op,
    files = state.files
  if (op === 'add') return $('file').click()
  if (op === 'crop') return crop(files[index]).catch((e) => alert(e.message))
  if (['clear', 'x'].includes(op)) {
    const removed = op === 'clear' ? files.splice(0) : files.splice(index, 1)
    for (const x of removed) if (x.url) URL.revokeObjectURL(x.url)
  } else files.splice(index + (op === 'up' ? -1 : 1), 0, ...files.splice(index, 1))
  changed()
}
async function crop(item) {
  const o = readSettings(state)
  const im = await decode(item.file)
  modal(
    t('crop'),
    '<canvas id="crop" class="viewer"></canvas><p class="hint">' +
      t('cropHint') +
      '</p>' +
      ['horizontal', 'vertical']
        .map(
          (k, j) =>
            '<label class="slider">' +
            t(k) +
            '<input id="range' +
            j +
            '" type="range" min="0" max="100" value="' +
            Math.round((j ? item.pos.y : item.pos.x) * 100) +
            '"></label>',
        )
        .join('') +
      '<button class="btn primary" id="apply">' +
      t('apply') +
      '</button>',
  )
  cleanup = () => im.close()
  const ratio = Math.min(560 / o.width, 390 / o.height)
  const pos = () => ({ x: $('range0').value / 100, y: $('range1').value / 100 })
  const paint = () =>
    draw(
      $('crop'),
      im,
      Math.max(1, Math.round(o.width * ratio)),
      Math.max(1, Math.round(o.height * ratio)),
      o,
      pos(),
    )
  $('range0').disabled = im.width / im.height <= o.width / o.height
  $('range1').disabled = im.width / im.height >= o.width / o.height
  $('range0').oninput = $('range1').oninput = paint
  paint()
  $('apply').onclick = () => {
    item.pos = pos()
    changed()
    $('dialog').close()
  }
}
function output() {
  const { results, issues } = state
  const panel = $('output')
  panel.hidden = !results.length && !issues.length
  panel.innerHTML =
    '<div class="between"><h2>' +
    t('results') +
    '<small>' +
    bytes(sum(results)) +
    '</small></h2>' +
    ((results.length > 1 || (mode === 'kit' && results.length === 1)) &&
    (mode !== 'kit' || issues.length === 0)
      ? '<button class="btn primary" id="zip">' + i('download', 16) + t('all') + '</button>'
      : '') +
    '</div>' +
    issues.map((x) => '<p class="issue">' + esc(x.name) + ' · ' + t(x.key) + '</p>').join('') +
    results
      .map(
        (r, j) =>
          '<div class="result"><button class="thumb" title="' +
          t('preview') +
          '" data-preview="' +
          j +
          '">' +
          (r.blob.type.startsWith('image/')
            ? '<img src="' + r.url + '" alt="' + t('preview') + '">'
            : i('eye')) +
          '</button><div class="file-text"><b>' +
          esc(r.name) +
          '</b><small>' +
          r.info +
          (r.ext === 'pdf' ? ' ' + t('pagesUnit') : '') +
          ' · ' +
          bytes(r.blob.size) +
          '</small><span>' +
          i('verified', 14) +
          (r.flat
            ? t('flattened')
            : r.kept
              ? t('kept')
              : (mode === 'pdf' && state.options.action !== 'compress') ||
                  (mode === 'image' && r.ext === 'pdf')
                ? t('ready')
                : t('passed')) +
          '</span></div>' +
          (r.source
            ? '<button class="square" data-preview="' +
              j +
              '" title="' +
              t('compare') +
              '" aria-label="' +
              t('compare') +
              '">' +
              i('compare') +
              '</button>'
            : '') +
          '<a class="btn" href="' +
          r.url +
          '" download="' +
          esc(r.name) +
          '" aria-label="' +
          t('download') +
          '">' +
          i('download', 17) +
          '<span>' +
          t('download') +
          '</span></a></div>',
      )
      .join('')
  if ($('zip')) $('zip').onclick = () => zip(results)
  for (const btn of panel.querySelectorAll('[data-preview]'))
    btn.onclick = () => {
      const r = results[+btn.dataset.preview]
      if (r.source) return compareImage(r, { modal, bytes, notice }).catch((e) => alert(e.message))
      if (r.ext === 'pdf') return window.open(r.url, '_blank', 'noopener,noreferrer')
      modal(
        t('preview'),
        (r.blob.type.startsWith('image/')
          ? '<img alt="" class="viewer" src="' + r.url + '">'
          : '<video controls class="viewer" src="' + r.url + '"></video>') +
          '<p>' +
          r.info +
          ' · ' +
          bytes(r.blob.size) +
          '</p><a class="btn primary" download="' +
          esc(r.name) +
          '" href="' +
          r.url +
          '">' +
          t('download') +
          '</a>',
      )
    }
}
async function zip(results) {
  const el = $('zip')
  el.disabled = true
  try {
    const files = Object.create(null)
    for (const r of results) files[r.name] = new Uint8Array(await r.blob.arrayBuffer())
    const url = URL.createObjectURL(new Blob([zipSync(files, { level: 0 })], { type: 'application/zip' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'FileFit.zip'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  } catch {
    alert('error')
  } finally {
    el.disabled = false
  }
}
function lock(active) {
  for (const selector of ['header', '#favorites', '#share', '#reset', '#presets', '#options', '#queue']) {
    document.querySelector(selector).inert = active
  }
  $('progress').hidden = !active
  queue()
}
$('process').onclick = async () => {
  if (busy) {
    busy.abort()
    return
  }
  const { files } = state
  if (!files.length && mode !== 'kit') return
  let opts
  try {
    applyPending(state, { changed, error: alert })
    opts = readSettings(state)
    if (mode === 'kit' && opts.slots.some((_, n) => !files[n])) throw Error('kitMissing')
    if (['identity', 'reverse'].includes(opts.naming)) fileName('test.png', 'jpg', opts, new Set())
    if (opts.scope !== 'each' && (opts.total ?? opts.max) < opts.min * files.length) throw Error('rangeError')
    if (opts.action === 'merge' && files.length < 2) throw Error('mergeError')
    if (['split', 'toImages'].includes(opts.action) && files.length !== 1) throw Error('pagesError')
  } catch (e) {
    alert(e.message)
    return
  }
  busy = new AbortController()
  const signal = busy.signal
  discard()
  alert()
  output()
  lock(true)
  let budget = opts.total ?? opts.max
  const book = mode === 'image' && opts.format === 'pdf'
  const names = new Set()
  const items = mode === 'kit' ? [] : book || opts.action === 'merge' ? [files[0]] : files
  const results = [],
    issues = []
  try {
    if (mode === 'kit') {
      const packed = await packFiles(
        files,
        opts,
        (v) => {
          $('progress').querySelector('progress').value = v * 100
          $('status').textContent = t('processing') + ' · ' + Math.round(v * 100) + '%'
        },
        signal,
      )
      results.push(...packed.results)
      issues.push(...packed.issues)
    }
    for (const [n, item] of items.entries()) {
      check(signal)
      const file = item.file
      function report(value) {
        const v = Math.round(((n + value) / items.length) * 100)
        $('status').textContent = t('processing') + ' · ' + (n + 1) + ' / ' + items.length + ' · ' + v + '%'
        $('progress').querySelector('progress').value = v
      }
      report(0)
      try {
        let generated
        const limit = ['both', 'total'].includes(opts.scope)
          ? batchLimit(
              budget,
              items.slice(n).map((r) => {
                const ext = r.file.name
                  .split('.')
                  .at(-1)
                  .toLowerCase()
                  .replace(/^jpeg$/, 'jpg')
                return !opts.width && !opts.height && !opts.strip && ext === opts.format
                  ? r.file.size
                  : Infinity
              }),
              opts.max,
              opts.min,
            )
          : opts.max
        if (book)
          generated = await imagesToPDF(
            files.map((x) => x.file),
            report,
            signal,
          )
        else if (opts.action === 'toImages') generated = await pagesToImages(file, opts, report, signal)
        else if (mode === 'image') generated = [await picture(file, opts, limit, item.pos, signal)]
        else if (mode === 'video') generated = [await video(file, opts, report, signal)]
        else if (opts.action === 'merge')
          generated = await merge(
            files.map((x) => x.file),
            report,
            signal,
          )
        else if (opts.action === 'split') generated = await split(file, opts.range, report, signal)
        else generated = await compress(file, opts, report, signal)
        check(signal)
        for (const r of generated) {
          if (
            !r.blob?.size ||
            (!book && (mode !== 'pdf' || opts.action === 'compress') && r.blob.size > limit)
          )
            throw Error('cannotFit')
          if (['both', 'total'].includes(opts.scope)) budget -= r.blob.size
          const original =
            book || opts.action === 'merge'
              ? 'FileFit.pdf'
              : r.suffix
                ? file.name.replace(/\.[^.]+$/, '') + '_' + r.suffix + '.pdf'
                : file.name
          results.push({
            ...r,
            ...(mode === 'image' && !book
              ? { source: item, config: { fit: opts.fit, format: opts.format } }
              : {}),
            name: fileName(original, r.ext, opts, names, n + 1),
          })
        }
      } catch (e) {
        check(signal)
        const known = [
          'imageError',
          'cannotFit',
          'settingsError',
          'pdfError',
          'tooSmall',
          'rasterNeeded',
          'manyPages',
          'audioError',
          'pixelsError',
          'encodeError',
          'videoError',
          'pagesError',
          'codecError',
        ]
        issues.push({
          name: file.name,
          key: known.includes(e.message)
            ? e.message
            : mode === 'pdf'
              ? 'pdfError'
              : mode === 'video'
                ? 'videoError'
                : 'error',
        })
        console.warn('FileFit:', e.name, known.includes(e.message) ? e.message : 'Processing unavailable')
      }
      report(1)
      await new Promise((r) => setTimeout(r, 0))
    }
    check(signal)
    state.results = results.map((r) => ({ ...r, url: URL.createObjectURL(r.blob) }))
    state.issues = issues
  } catch (e) {
    alert(signal.aborted ? 'cancelled' : 'error')
  } finally {
    busy = null
    lock(false)
    output()
  }
  if (!$('output').hidden) {
    const rect = $('output').getBoundingClientRect()
    if (rect.top < 0 || rect.top + 170 > innerHeight) $('output').scrollIntoView({ block: 'start' })
  }
}
function addQR(link) {
  const qr = qrcode(0, 'M')
  qr.addData(link, 'Byte')
  qr.make()
  const canvas = $('qr'),
    n = qr.getModuleCount(),
    scale = 8
  canvas.width = canvas.height = (n + 8) * scale
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#132c25'
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (qr.isDark(y, x)) ctx.fillRect((4 + x) * scale, (4 + y) * scale, scale, scale)
    }
  $('save-qr').href = canvas.toDataURL('image/png')
}
$('share').onclick = () => {
  try {
    applyPending(state, { changed, error: alert })
    const params = encodeTemplate(readSettings(state))
    const base = local
      ? 'https://filefit-local.bravebench16.chatgpt.site/'
      : location.origin + location.pathname
    const link = base + '#' + params
    modal(
      t('share'),
      '<p>' +
        t('shareHelp') +
        '</p><canvas id="qr" aria-label="' +
        t('qr') +
        '"></canvas><input readonly id="link" aria-label="' +
        t('share') +
        '"><div class="sharing"><button class="btn primary" id="copy">' +
        i('copy') +
        t('copy') +
        '</button><a class="btn" download="FileFit-QR.png" id="save-qr">' +
        i('download') +
        t('qr') +
        '</a></div>',
    )
    $('link').value = link
    addQR(link)
    $('copy').onclick = async () => {
      $('link').select()
      try {
        await navigator.clipboard.writeText(link)
        notice('copied')
        $('dialog').close()
      } catch {
        if (document.execCommand('copy')) {
          notice('copied')
          $('dialog').close()
        } else $('body').querySelector('p').textContent = t('copyHint')
      }
    }
  } catch (e) {
    alert(e.message)
  }
}
$('help').onclick = () =>
  modal(
    t('help'),
    ['guide1', 'guide2', 'guide3'].map((k) => '<p>' + t(k) + '</p>').join('') +
      '<a href="' +
      home +
      '" target="_blank" rel="noreferrer">' +
      t('source') +
      '</a>',
  )
$('licenses').onclick = () => {
  modal(t('license'), '<pre id="notices"></pre>')
  $('notices').textContent = $('legal').textContent
}
function restore(config) {
  state = states[config.mode]
  if (config.mode === 'kit') state.files = []
  discard()
  state.options = create(config.mode, config)
  switchTo(config.mode)
}
$('favorites').onclick = () => {
  try {
    applyPending(state, { changed, error: alert })
    templates(readSettings(state), { modal, restore, notice })
  } catch (e) {
    alert(e.message)
  }
}
function hash() {
  if (!location.hash || busy) return
  try {
    const config = decodeTemplate(location.hash)
    if ($('dialog').open) $('dialog').close()
    restore(config)
    notice('loaded')
  } catch {
    alert('settingsError')
  }
}
window.addEventListener('hashchange', hash)
initShell(modal)
show()
hash()
