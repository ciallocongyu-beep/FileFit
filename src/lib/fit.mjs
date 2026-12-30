import { check, encode } from './modules.mjs'
// Find a measured fit, including the quality endpoints, without padding a small file.
export async function fitOnThread(canvas, mime, min, max, signal) {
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
