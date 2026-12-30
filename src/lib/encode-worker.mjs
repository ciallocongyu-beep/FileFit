import { fitOnThread } from './fit.mjs'
self.onmessage = async ({ data }) => {
  const { image, mime, min, max } = data
  try {
    const canvas = new OffscreenCanvas(image.width, image.height)
    canvas.getContext('2d').drawImage(image, 0, 0)
    image.close()
    const blob = await fitOnThread(canvas, mime, min, max)
    self.postMessage({ blob })
  } catch (e) {
    self.postMessage({ error: e.message })
  }
}
