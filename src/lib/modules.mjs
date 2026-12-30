// The website loads codecs on demand. The offline edition embeds the same modules.
import { gunzipSync } from 'fflate'
const loads = new Map()
export function moduleFor(name) {
  if (!loads.has(name))
    loads.set(
      name,
      load(name).catch((e) => {
        loads.delete(name)
        throw e
      }),
    )
  return loads.get(name)
}
async function load(name) {
  const part = document.getElementById('lib-' + name)
  if (!part) {
    const address = './lib/' + name + '.mjs'
    return import(address)
  }
  const zip = Uint8Array.from(atob(part.textContent.trim()), (ch) => ch.charCodeAt(0))
  const url = URL.createObjectURL(new Blob([gunzipSync(zip)], { type: 'text/javascript' }))
  try {
    return await import(url)
  } finally {
    URL.revokeObjectURL(url)
  }
}
export function check(signal) {
  if (signal?.aborted) throw Error('cancelled')
}
export function encoderCanvas() {
  return globalThis.OffscreenCanvas?.prototype.convertToBlob
    ? new OffscreenCanvas(1, 1)
    : document.createElement('canvas')
}
export function encode(canvas, mime, quality) {
  if (canvas.convertToBlob)
    return canvas.convertToBlob({ type: mime, quality }).then((blob) => {
      if (blob.type !== mime) throw Error('encodeError')
      return blob
    })
  return new Promise((ok, no) =>
    canvas.toBlob((b) => (b && b.type === mime ? ok(b) : no(Error('encodeError'))), mime, quality),
  )
}
