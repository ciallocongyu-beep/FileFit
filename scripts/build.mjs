import { createHash } from 'node:crypto'
import { build } from 'esbuild'
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const read = (f) => readFileSync(f, 'utf8').replace(/\r\n/g, '\n')
const modules = {
  heif: 'libheif-js/libheif-wasm/libheif-bundle.mjs',
  pdf: 'pdf-lib/dist/pdf-lib.esm.min.js',
  renderer: 'pdfjs-dist/build/pdf.min.mjs',
  'pdf-worker': 'pdfjs-dist/build/pdf.worker.min.mjs',
  video: 'mediabunny/dist/bundles/mediabunny.min.mjs',
}
const notices = [
  'LICENSE',
  'THIRD_PARTY.md',
  'assets/OFL.txt',
  'node_modules/fflate/LICENSE',
  'node_modules/libheif-js/LICENSE',
  'node_modules/libheif-js/libheif-wasm/LICENSE',
  'node_modules/pdf-lib/LICENSE.md',
  'node_modules/pdfjs-dist/LICENSE',
  'node_modules/mediabunny/LICENSE',
]
const legal = notices
  .map((path) => path + '\n\n' + read(path))
  .join('\n\n')
  .replace(/<\/script/gi, '<\\/script')
const worker = await build({
  entryPoints: ['src/lib/encode-worker.mjs'],
  target: 'es2022',
  format: 'iife',
  platform: 'browser',
  write: false,
  minify: true,
  bundle: true,
})
const buildApp = await build({
  define: { __FITTING_WORKER__: JSON.stringify(worker.outputFiles[0].text) },
  entryPoints: ['src/app.mjs'],
  target: 'es2022',
  platform: 'browser',
  format: 'iife',
  bundle: true,
  charset: 'utf8',
  minify: true,
  write: false,
})
const js = buildApp.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
mkdirSync('dist/lib', { recursive: true })
let embedded = ''
for (const [name, src] of Object.entries(modules)) {
  const path = 'node_modules/' + src
  copyFileSync(path, 'dist/lib/' + name + '.mjs')
  const data = gzipSync(readFileSync(path), { level: 9 }).toString('base64')
  embedded += '<script id="lib-' + name + '" type="application/octet-stream">' + data + '</script>\n'
}
const base = read('src/index.html')
  .replace('<!--folder-->', () => read('assets/folder.svg'))
  .replace(
    '<!--css-->',
    () =>
      '<style>' + read('assets/font.css') + '\n' + read('src/app.css') + read('src/upgrade.css') + '</style>',
  )
  .replace('<!--notices-->', () => '<script type="text/plain" id="legal">' + legal + '</script>')
  .replace('<!--app-->', () => '<script>' + js + '</script>')
const pwa =
  '<link rel="manifest" href="./manifest.webmanifest"><link rel="apple-touch-icon" href="./icon-192.png">'
writeFileSync('dist/index.html', base.replace('<!--pwa-->', pwa).replace('<!--libs-->', ''))
const extra = ['manifest.webmanifest', 'icon-192.png', 'icon-512.png']
for (const asset of extra) copyFileSync('assets/' + asset, 'dist/' + asset)
const staticFiles = ['index.html', ...extra, ...Object.keys(modules).map((k) => 'lib/' + k + '.mjs')]
const sw = read('src/sw.js').replace('__ASSETS__', JSON.stringify(staticFiles))
const hash = createHash('sha256').update(sw)
for (const asset of staticFiles) hash.update(readFileSync('dist/' + asset))
writeFileSync('dist/sw.js', sw.replace('__REVISION__', hash.digest('hex').slice(0, 20)))
writeFileSync(
  'dist/FileFit.html',
  base.replace('<!--libs-->', () => embedded),
)
console.log(
  'Web ' +
    Math.round(Buffer.byteLength(base) / 1024) +
    ' KiB, offline ' +
    Math.round(Buffer.byteLength(base + embedded) / 1024) +
    ' KiB',
)
