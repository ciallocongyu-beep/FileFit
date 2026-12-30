import { moduleFor, check } from './modules.mjs'

export async function video(file, opt, progress, signal) {
  const m = await moduleFor('video')
  const mp4 = opt.format === 'mp4'
  const input = new m.Input({ source: new m.BlobSource(file), formats: [m.MP4, m.QTFF, m.WEBM, m.MATROSKA] })
  try {
    const source = await input.getPrimaryVideoTrack()
    const audio = await input.getPrimaryAudioTrack()
    if (!source) throw Error('videoError')
    const duration = await input.computeDuration()
    const w = await source.getDisplayWidth(),
      h = await source.getDisplayHeight()
    if (!duration || !Number.isFinite(duration) || !(w * h)) throw Error('videoError')
    const fmt = await input.getFormat()
    if (file.size <= opt.max && (mp4 ? fmt === m.MP4 : fmt === m.WEBM))
      return {
        blob: file.slice(0, file.size, 'video/' + opt.format),
        ext: opt.format,
        info: w + ' × ' + h,
        kept: true,
      }
    if (!globalThis.VideoEncoder) throw Error('codecError')
    const ac = mp4 ? 'aac' : 'opus'
    const canCopy = audio && (await audio.getCodec()) === ac
    const abr = audio ? Math.min(128000, Math.max(48000, Math.floor(((opt.max * 8) / duration) * 0.14))) : 0
    if (audio && !canCopy && !(await m.canEncodeAudio(ac, { sampleRate: 48000, numberOfChannels: 2 })))
      throw Error('audioError')
    let rate = Math.min(25000000, Math.floor(((opt.max - 4000) * 8 * 0.9) / duration - abr))
    const quality = (bitrate) => new m.Quality({ bitrate })
    for (let attempt = 0; attempt < 4; attempt++) {
      check(signal)
      if (rate < 32000) throw Error('cannotFit')
      const scale = Math.min(1, 1920 / Math.max(w, h), Math.sqrt(rate / (w * h * 1.55)))
      const width = Math.max(2, Math.floor((w * scale) / 2) * 2),
        height = Math.max(2, Math.floor((h * scale) / 2) * 2)
      const output = new m.Output({
        format: mp4 ? new m.Mp4OutputFormat({ fastStart: 'in-memory' }) : new m.WebMOutputFormat(),
        target: new m.BufferTarget(),
      })
      const options = {
        input,
        output,
        tracks: 'primary',
        tags: {},
        showWarnings: false,
        video: {
          codec: mp4 ? 'avc' : 'vp9',
          width,
          height,
          fit: 'contain',
          quality: quality(rate),
          forceTranscode: true,
        },
      }
      if (audio)
        options.audio = canCopy
          ? { codec: ac }
          : { codec: ac, quality: quality(abr), numberOfChannels: 2, sampleRate: 48000 }
      const conversion = await m.Conversion.init(options)
      if (!conversion.isValid || !conversion.utilizedTracks.includes(source)) throw Error('codecError')
      if (audio && !conversion.utilizedTracks.includes(audio)) throw Error('audioError')
      conversion.onProgress = (n) => progress(Math.min(0.98, (attempt + n) / (attempt + 1)))
      const cancel = () => conversion.cancel().catch(() => {})
      check(signal)
      signal.addEventListener('abort', cancel, { once: true })
      try {
        await conversion.execute()
      } finally {
        signal.removeEventListener('abort', cancel)
      }
      check(signal)
      const result = output.target.buffer
      if (!result?.byteLength) throw Error('videoError')
      if (result.byteLength <= opt.max) {
        const blob = new Blob([result], { type: 'video/' + opt.format })
        const verify = new m.Input({ source: new m.BlobSource(blob), formats: [m.MP4, m.WEBM] })
        try {
          if (!(await verify.getPrimaryVideoTrack()) || (audio && !(await verify.getPrimaryAudioTrack())))
            throw Error('videoError')
          if (Math.abs(duration - (await verify.computeDuration())) > Math.max(0.35, duration * 0.02))
            throw Error('videoError')
        } finally {
          verify.dispose()
        }
        return { blob, ext: opt.format, info: width + ' × ' + height }
      }
      rate = Math.floor(((rate * opt.max) / result.byteLength) * 0.8)
    }
    throw Error('cannotFit')
  } finally {
    input.dispose()
  }
}
