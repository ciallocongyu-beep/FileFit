import { t } from './i18n.mjs'
import { $, escape as esc } from './options.mjs'
import { icon as i } from './icons.mjs'
import { decodeTemplate, encodeTemplate } from './rules.mjs'
import { decode, draw } from './lib/image.mjs'
import { encode } from './lib/modules.mjs'

const library = 'filefit-templates-v1'
export function templates(data, { modal, restore, notice }) {
  let list = []
  try {
    const entries = JSON.parse(localStorage.getItem(library) || '[]')
    if (Array.isArray(entries))
      for (const item of entries.slice(0, 40)) {
        try {
          list.push({
            label: String(item.label || '').slice(0, 56),
            link: encodeTemplate(decodeTemplate(item.link)),
          })
        } catch {}
      }
  } catch {}
  const link = encodeTemplate(data)
  const write = () => {
    try {
      localStorage.setItem(library, JSON.stringify(list))
      return true
    } catch {
      $('library-error').textContent = t('noStorage')
      return false
    }
  }
  const summary = (cfg) =>
    [
      t(cfg.mode),
      cfg.action ? t(cfg.action) : null,
      cfg.format?.toUpperCase(),
      cfg.width || cfg.height ? (cfg.width || '…') + ' × ' + (cfg.height || '…') : null,
      cfg.slots?.length,
      cfg.max / 1000 + ' KB',
    ]
      .filter(Boolean)
      .join(' · ')
  modal(
    t('favorites'),
    '<p class="hint">' +
      t('favoriteHelp') +
      '</p><label>' +
      t('templateLabel') +
      '<input id="template-label" maxlength="56" autocomplete="off" placeholder="' +
      esc(summary(data)) +
      '"></label><button id="save-template" class="btn primary">' +
      i('plus') +
      t('saveTemplate') +
      '</button><p id="library-error" role="status"></p><div id="library"></div>',
  )
  const render = () => {
    $('library').innerHTML = list
      .map(
        (x, n) =>
          '<div class="saved-item"><button data-restore="' +
          n +
          '"><span>' +
          (x.label ? '<b>' + esc(x.label) + '</b>' : '') +
          esc(summary(decodeTemplate(x.link))) +
          '</span></button><button class="square" title="' +
          t('remove') +
          '" data-delete="' +
          n +
          '">' +
          i('x') +
          '</button></div>',
      )
      .join('')
  }
  $('save-template').onclick = () => {
    const old = list.find((x) => x.link === link)
    const label = $('template-label').value.trim() || old?.label || ''
    list = [{ label, link }, ...list.filter((x) => x.link !== link)].slice(0, 40)
    if (write()) {
      $('library-error').textContent = t('saved')
      $('template-label').value = ''
      render()
    }
  }
  $('library').onclick = (e) => {
    const b = e.target.closest('button')
    if (!b) return
    if (b.hasAttribute('data-restore')) {
      const cfg = decodeTemplate(list[+b.dataset.restore].link)
      $('dialog').close()
      restore(cfg)
      notice('loaded')
    }
    if (b.hasAttribute('data-delete')) {
      list.splice(+b.dataset.delete, 1)
      if (write()) render()
    }
  }
  render()
}

export async function compareImage(r, { modal, bytes, notice }) {
  const input = await decode(r.source.file)
  const image = new Image()
  try {
    image.src = r.url
    await image.decode()
    const w = image.naturalWidth,
      h = image.naturalHeight
    const scale = Math.min(1, 3200 / Math.max(w, h))
    const old = r.source.file.size,
      delta = Math.round((r.blob.size / old - 1) * 100)
    const stats =
      '<div class="compare-stats"><span>' +
      t('before') +
      '<b>' +
      input.width +
      ' × ' +
      input.height +
      ' · ' +
      bytes(old) +
      '</b></span><span>' +
      t('after') +
      '<b>' +
      r.info +
      ' · ' +
      bytes(r.blob.size) +
      '</b></span></div>'
    modal(
      t('compare'),
      stats +
        '<div class="compare-frame"><div class="layers"><canvas id="aligned"></canvas><img src="' +
        r.url +
        '" alt=""><div></div></div></div><input id="compare" aria-label="' +
        t('compare') +
        '" type="range" min="0" max="100" value="50"><div class="between"><b>' +
        t('difference') +
        ' ' +
        (delta > 0 ? '+' : '') +
        delta +
        '%</b><button class="btn" id="zoom" aria-pressed="false">' +
        t('zoom') +
        ' 2×</button></div><p class="hint">' +
        t('compareNote') +
        '</p><div class="sharing"><button id="copy-image" class="btn">' +
        i('copy') +
        t('copyImage') +
        '</button><a download="' +
        esc(r.name) +
        '" class="btn primary" href="' +
        r.url +
        '">' +
        i('download') +
        t('download') +
        '</a></div>',
    )
    const layers = $('aligned').parentElement
    const ratio = w / h
    layers.style.setProperty('--compare-width', 'min(100%, ' + ratio * 45 + 'vh)')
    draw(
      $('aligned'),
      input,
      Math.max(1, Math.round(w * scale)),
      Math.max(1, Math.round(h * scale)),
      r.config,
      r.source.pos,
    )
    $('compare').oninput = () => layers.style.setProperty('--cut', $('compare').value + '%')
    $('zoom').onclick = () => {
      const zoom = layers.classList.toggle('zoomed')
      $('zoom').setAttribute('aria-pressed', String(zoom))
      const frame = layers.parentElement
      frame.scrollLeft = (frame.scrollWidth - frame.clientWidth) / 2
      frame.scrollTop = (frame.scrollHeight - frame.clientHeight) / 2
    }
    $('copy-image').onclick = async () => {
      try {
        const c = document.createElement('canvas')
        c.width = w
        c.height = h
        c.getContext('2d').drawImage(image, 0, 0)
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': encode(c, 'image/png', 1) })])
        c.width = 1
        $('copy-image').textContent = t('imageCopied')
      } catch {
        $('copy-image').textContent = t('copyFail')
      }
    }
  } finally {
    input.close()
  }
}

let installEvent
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  installEvent = e
})
export function initShell(modal) {
  const root = document.documentElement
  let theme
  try {
    theme = localStorage.getItem('filefit-theme')
  } catch {}
  root.dataset.theme =
    theme === 'dark' || (!theme && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light'
  $('theme').onclick = () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'
    try {
      localStorage.setItem('filefit-theme', root.dataset.theme)
    } catch {}
  }
  if (!['http:', 'https:'].includes(location.protocol)) return
  $('install').hidden = false
  $('install').onclick = async () => {
    if (installEvent) {
      const event = installEvent
      installEvent = null
      await event.prompt()
      return
    }
    modal(
      t('install'),
      '<p>' +
        t('installHelp') +
        '</p>' +
        (navigator.serviceWorker?.controller ? '<p>' + i('verified') + t('cached') + '</p>' : '') +
        '<a class="btn" download="FileFit.html" href="' +
        esc($('offline').href) +
        '">' +
        t('offline') +
        '</a>',
    )
  }
  if ('serviceWorker' in navigator)
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {})
}
