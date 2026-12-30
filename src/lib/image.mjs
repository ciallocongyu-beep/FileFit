import { box, sizes } from '../rules.mjs'
import { check, encode, moduleFor } from './modules.mjs'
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

// Find a measured fit, including the quality endpoints, without padding a small file.
export async function fitCanvas(canvas, mime, min, max, signal) {
  let lo = 0.12,
    hi = 1,
    best = null
  for (let i = 0; i < 11; i++) {
    check(signal)
    const q = i === 0 ? 1 : i === 1 ? lo : (hi + lo) / 2
    const b = await encode(canvas, mime, q)
    if (i === 0 && b.size < min) throw Error('tooSmall')
    if (b.size <= max) {
      if (b.size >= min) best = b
      lo = q
      if (q === 1 || (b.size >= max * 0.991 && best)) break
    } else {
      hi = q
      if (i === 1) break
    }
    if (mime === 'image/png') break
  }
  return best
}

export async function picture(file, opt, max, pos, signal) {
  const image = await decode(file)
  const canvas = document.createElement('canvas')
  try {
    const [W, H] = sizes(image.width, image.height, opt.width, opt.height)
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
      if (opt.width || opt.height) break
      scale *= 0.8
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
    const canvas = document.createElement('canvas'),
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
  const c = document.createElement('canvas')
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
