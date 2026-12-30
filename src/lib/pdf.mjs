import { decode, draw } from './image.mjs'
import { moduleFor, check, encode } from './modules.mjs'
import { fitCanvas } from './image.mjs'
import { pageGroups } from '../rules.mjs'

const asFile = (bytes, info) => ({ blob: new Blob([bytes], { type: 'application/pdf' }), ext: 'pdf', info })
const copied = async (lib, doc, indices) => {
  const out = await lib.PDFDocument.create()
  for (const p of await out.copyPages(doc, indices)) out.addPage(p)
  return out.save()
}
async function load(lib, file) {
  try {
    return await lib.PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false })
  } catch {
    throw Error('pdfError')
  }
}
export async function merge(files, progress, signal) {
  const lib = await moduleFor('pdf')
  const out = await lib.PDFDocument.create()
  for (let i = 0; i < files.length; i++) {
    check(signal)
    const doc = await load(lib, files[i])
    for (const page of await out.copyPages(doc, doc.getPageIndices())) out.addPage(page)
    progress((i + 1) / (files.length + 1))
  }
  return [asFile(await out.save(), out.getPageCount())]
}
export async function split(file, range, progress, signal) {
  const lib = await moduleFor('pdf'),
    doc = await load(lib, file)
  const groups = pageGroups(range, doc.getPageCount())
  if (groups.length > 150) throw Error('manyPages')
  const files = []
  for (const [n, group] of groups.entries()) {
    check(signal)
    const suffix = group.length === 1 ? String(group[0] + 1) : group[0] + 1 + '-' + (group.at(-1) + 1)
    files.push({ ...asFile(await copied(lib, doc, group), group.length), suffix })
    progress((n + 1) / groups.length)
  }
  return files
}

export async function compress(file, opt, progress, signal) {
  const lib = await moduleFor('pdf'),
    doc = await load(lib, file)
  const count = doc.getPageCount()
  if (file.size <= opt.max)
    return [{ blob: file.slice(0, file.size, 'application/pdf'), ext: 'pdf', info: count, kept: true }]
  const compact = await doc.save({ useObjectStreams: true })
  if (compact.length <= opt.max) return [asFile(compact, count)]
  if (!opt.raster) throw Error('rasterNeeded')
  if (count > 100) throw Error('manyPages')
  // No external document URLs, scripting or font requests. Render only by explicit opt-in.
  await moduleFor('pdf-worker')
  const renderer = await moduleFor('renderer')
  const task = renderer.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    isEvalSupported: false,
    useWorkerFetch: false,
    useWasm: false,
    stopAtErrors: true,
    maxImageSize: 32000000,
  })
  try {
    const loaded = await task.promise
    if (loaded.numPages !== count) throw Error('pdfError')
    let remaining = opt.max - 1500 - 650 * count
    const out = await lib.PDFDocument.create()
    for (let n = 0; n < count; n++) {
      check(signal)
      const page = await loaded.getPage(n + 1)
      const size = page.getViewport({ scale: 1 })
      const budget = Math.floor(remaining / (count - n))
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d', { alpha: false })
      let scale = Math.min(2.2, 2200 / Math.max(size.width, size.height))
      let image
      try {
        for (let attempt = 0; attempt < 5; attempt++) {
          if (budget < 1000) break
          const view = page.getViewport({ scale })
          canvas.width = Math.max(1, Math.round(view.width))
          canvas.height = Math.max(1, Math.round(view.height))
          await page.render({ canvasContext: ctx, canvas, viewport: view, background: 'white' }).promise
          image = await fitCanvas(canvas, 'image/jpeg', 0, budget, signal)
          if (image) break
          scale *= 0.74
        }
        if (!image) throw Error('cannotFit')
        remaining -= image.size
        const jpg = await out.embedJpg(await image.arrayBuffer())
        out
          .addPage([size.width, size.height])
          .drawImage(jpg, { x: 0, y: 0, width: size.width, height: size.height })
      } finally {
        page.cleanup()
        canvas.width = 1
      }
      progress((n + 1) / (count + 1))
    }
    const bytes = await out.save()
    if (bytes.length > opt.max) throw Error('cannotFit')
    return [{ ...asFile(bytes, count), flat: true }]
  } finally {
    await task.destroy()
  }
}
export async function imagesToPDF(files, progress, signal) {
  const lib = await moduleFor('pdf')
  const out = await lib.PDFDocument.create()
  for (const [n, file] of files.entries()) {
    check(signal)
    const im = await decode(file)
    const canvas = document.createElement('canvas')
    try {
      const scale = Math.min(1, 4400 / Math.max(im.width, im.height))
      const w = Math.max(1, Math.round(im.width * scale)),
        h = Math.max(1, Math.round(im.height * scale))
      draw(canvas, im, w, h, { format: 'jpg', fit: 'contain' })
      const jpeg = await encode(canvas, 'image/jpeg', 0.94)
      const embed = await out.embedJpg(await jpeg.arrayBuffer())
      const k = Math.min(0.75, 842 / Math.max(w, h))
      const page = out.addPage([w * k, h * k])
      page.drawImage(embed, { x: 0, y: 0, width: w * k, height: h * k })
    } finally {
      im.close()
      canvas.width = 1
    }
    progress((n + 1) / (files.length + 1))
  }
  check(signal)
  return [asFile(await out.save(), out.getPageCount())]
}

export async function pagesToImages(file, opts, progress, signal) {
  await moduleFor('pdf-worker')
  const renderer = await moduleFor('renderer')
  const task = renderer.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    useWorkerFetch: false,
    useWasm: false,
    isEvalSupported: false,
    stopAtErrors: true,
    maxImageSize: 32000000,
  })
  try {
    const pdf = await task.promise
    const selected = pageGroups(opts.range, pdf.numPages).flat()
    if (selected.length > 100) throw Error('manyPages')
    const results = []
    let bytes = 0
    for (const [n, index] of selected.entries()) {
      check(signal)
      const page = await pdf.getPage(index + 1)
      const canvas = document.createElement('canvas')
      try {
        const v = page.getViewport({ scale: 1 })
        const viewport = page.getViewport({ scale: Math.min(2, 3200 / Math.max(v.width, v.height)) })
        canvas.width = Math.max(1, Math.round(viewport.width))
        canvas.height = Math.max(1, Math.round(viewport.height))
        await page.render({
          canvasContext: canvas.getContext('2d', { alpha: false }),
          canvas,
          viewport,
          background: 'white',
        }).promise
        const blob = await encode(canvas, opts.exportAs === 'jpg' ? 'image/jpeg' : 'image/png', 0.94)
        bytes += blob.size
        if (bytes > 300000000) throw Error('manyPages')
        results.push({
          blob,
          ext: opts.exportAs,
          info: canvas.width + ' × ' + canvas.height,
          suffix: String(index + 1).padStart(3, '0'),
        })
      } finally {
        canvas.width = 1
        page.cleanup()
      }
      progress((n + 1) / selected.length)
    }
    return results
  } finally {
    await task.destroy()
  }
}
