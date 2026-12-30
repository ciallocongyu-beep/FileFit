import { fitOnThread } from './fit.mjs'
import { box, sizes } from '../rules.mjs'
import { check, encode, moduleFor, encoderCanvas } from './modules.mjs'
export const formats = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }
let heif
export async function decode(file) {
  try {
    const image = await createImageBitmap(file, { imageOrientation: 'from-image' })
    if (image.width * image.height > 64000000) {
      image.close()
      throw Error('pixelsError')
    }
    return image
  } catch (e) {
    if (e.message === 'pixelsError') throw e
    if (!/\.hei[cf]$/i.test(file.name) && !/^image\/hei[cf]/i.test(file.type)) throw Error('imageError')
  }
  heif ??= await (await moduleFor('heif')).default()
  const decoder = new heif.HeifDecoder()
  const list = decoder.decode(new Uint8Array(await file.arrayBuffer()))
  try {
    if (!list?.length) throw Error('imageError')
    const img = list.find((x) => x.is_primary?.()) || list[0]
    const w = img.get_width(),
      h = img.get_height()
    if (w * h > 32000000) throw Error('pixelsError')
    const pixels = new ImageData(w, h)
    await new Promise((ok, no) => img.display(pixels, (result) => (result ? ok() : no(Error('imageError')))))
    return await createImageBitmap(pixels)
  } finally {
    for (const i of list || []) i.free?.()
    decoder.free?.()
  }
}
export function draw(canvas, im, W, H, opt, pos = {}) {
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('pixelsError')
  if (opt.format === 'jpg' || opt.fit === 'contain') {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, W, H)
  }
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(im, ...box(im.width, im.height, W, H, opt.fit, pos.x, pos.y))
}

// Browsers can defer canvas encoding until the page is idle. Run the quality
// search in a worker, keeping the source canvas intact for a compatibility fallback.
export async function fitCanvas(canvas, mime, min, max, signal) {
  check(signal)
  if (
    globalThis.Worker &&
    globalThis.OffscreenCanvas?.prototype.convertToBlob &&
    typeof __FITTING_WORKER__ !== 'undefined'
  ) {
    const address = URL.createObjectURL(new Blob([__FITTING_WORKER__], { type: 'text/javascript' }))
    let worker, image, abort
    try {
      worker = new Worker(address)
      image = await createImageBitmap(canvas)
      check(signal)
      return await new Promise((ok, no) => {
        abort = () => no(Error('cancelled'))
        signal?.addEventListener('abort', abort, { once: true })
        worker.onmessage = ({ data }) => (data.error ? no(Error(data.error)) : ok(data.blob))
        worker.onerror = (event) => {
          event.preventDefault()
          no(Error('workerUnavailable'))
        }
        worker.onmessageerror = () => no(Error('workerUnavailable'))
        worker.postMessage({ image, mime, min, max }, [image])
      })
    } catch (e) {
      if (['tooSmall', 'cancelled', 'encodeError'].includes(e.message)) throw e
    } finally {
      if (abort) signal?.removeEventListener('abort', abort)
      image?.close()
      worker?.terminate()
      URL.revokeObjectURL(address)
    }
  }
  return fitOnThread(canvas, mime, min, max, signal)
}

export async function picture(file, opt, max, pos, signal) {
  const image = await decode(file)
  const canvas = encoderCanvas()
  try {
    const [W, H] = sizes(image.width, image.height, opt.width, opt.height, opt.bounds)
    // A matching file may have the wrong extension or MIME type. Check the container signature.
    const magic = new Uint8Array(await file.slice(0, 12).arrayBuffer())
    const prefix = String.fromCharCode(...magic)
    const original =
      magic[0] === 255 && magic[1] === 216 && magic[2] === 255
        ? 'jpg'
        : prefix.startsWith('\x89PNG\r\n\x1a\n')
          ? 'png'
          : prefix.startsWith('RIFF') && prefix.slice(8) === 'WEBP'
            ? 'webp'
            : null
    if (
      !opt.strip &&
      original === opt.format &&
      W === image.width &&
      H === image.height &&
      file.size <= max &&
      file.size >= opt.min
    ) {
      return {
        blob: file.slice(0, file.size, formats[opt.format]),
        kept: true,
        ext: opt.format,
        info: W + ' × ' + H,
      }
    }
    const floor = opt.bounds === 'atLeast' ? Math.max((opt.width || 0) / W, (opt.height || 0) / H) : 0
    let scale = 1
    for (let i = 0; i < 16; i++) {
      const w = Math.max(1, Math.round(W * scale)),
        h = Math.max(1, Math.round(H * scale))
      draw(canvas, image, w, h, opt, pos)
      const blob = await fitCanvas(canvas, formats[opt.format], opt.min, max, signal)
      if (blob) {
        check(signal)
        const test = await createImageBitmap(blob)
        const ok = test.width === w && test.height === h
        test.close()
        if (!ok) throw Error('encodeError')
        return { blob, ext: opt.format, info: w + ' × ' + h }
      }
      if (((opt.bounds || 'exact') === 'exact' && (opt.width || opt.height)) || scale <= floor) break
      scale = Math.max(scale * 0.8, floor)
    }
    throw Error('cannotFit')
  } finally {
    canvas.width = 1
    image.close()
  }
}
export async function thumbnail(file) {
  const im = await decode(file)
  try {
    const canvas = encoderCanvas(),
      k = Math.min(1, 240 / Math.max(im.width, im.height))
    draw(canvas, im, Math.max(1, Math.round(im.width * k)), Math.max(1, Math.round(im.height * k)), {
      fit: 'contain',
      format: 'jpg',
    })
    return {
      url: URL.createObjectURL(await encode(canvas, 'image/jpeg', 0.83)),
      info: im.width + ' × ' + im.height,
    }
  } finally {
    im.close()
  }
}
export async function sample() {
  const c = encoderCanvas()
  c.width = 1440
  c.height = 1050
  const g = c.getContext('2d')
  let sky = g.createLinearGradient(0, 0, 0, c.height)
  for (const [y, color] of [
    [0, '#597fc9'],
    [0.35, '#feab86'],
    [0.53, '#ffdc91'],
    [0.54, '#9cdacd'],
    [1, '#187684'],
  ])
    sky.addColorStop(y, color)
  g.fillStyle = sky
  g.fillRect(0, 0, c.width, c.height)
  g.beginPath()
  g.fillStyle = '#fff6ca'
  g.arc(754, 385, 123, 0, 2 * Math.PI)
  g.fill()
  const layer = (d, color) => {
    g.fillStyle = color
    g.fill(new Path2D(d))
  }
  layer('M0 367 Q160 306 405 480 T890 536 Q1110 294 1440 344 V569 H0Z', '#7771a2')
  layer('M0 417Q220 375 434 511T865 553 Q1190 369 1440 443V570H0Z', '#3f617b')
  layer('M0 483Q170 438 470 568H0Z M990 570 Q1280 490 1440 493V570Z', '#153f52')
  let seed = 14
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 1650; i++) {
    const y = random() * 477,
      x = random() * 1440
    g.fillStyle = Math.abs(766 - x) < 30 + y * 0.26 + random() * 52 ? '#ffe5aa95' : '#edf7ef4c'
    g.fillRect(x, 572 + y, random() * 58 + 2, random() * 3 + 1)
  }
  layer('M770 458L766 677H650Z M784 477L788 678H852Z', '#fff7e2')
  layer('M635 689H874L841 719H666Z', '#29385a')
  layer('M0 784Q200 800 570 1050H0Z M850 1050Q1290 809 1440 870V1050Z', '#103c43')
  g.strokeStyle = '#333552'
  g.lineWidth = 5
  for (const [x, y, s] of [
    [529, 281, 33],
    [600, 236, 28],
    [1040, 254, 43],
    [951, 319, 26],
  ]) {
    g.beginPath()
    g.moveTo(x - s, y)
    g.quadraticCurveTo(x - 10, y - 1, x, y + 10)
    g.quadraticCurveTo(x + 15, y - 8, x + s, y - 5)
    g.stroke()
  }
  return new File([await encode(c, 'image/png')], 'Sunset.png', { type: 'image/png' })
}
