import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
const port = Number(process.env.PORT || 4187)
createServer((req, res) => {
  const url = req.url.split('?')[0]
  const file = url === '/' ? '/index.html' : url
  if (
    !/^\/(?:(?:index|FileFit)\.html|sw\.js|manifest\.webmanifest|icon-(?:192|512)\.png|lib\/[a-z-]+\.mjs)$/.test(
      file,
    )
  ) {
    res.writeHead(404)
    res.end()
    return
  }
  try {
    const b = readFileSync(new URL('../dist' + file, import.meta.url))
    res.writeHead(200, {
      'Content-Type': file.endsWith('js')
        ? 'text/javascript'
        : file.endsWith('.png')
          ? 'image/png'
          : file.endsWith('.webmanifest')
            ? 'application/manifest+json'
            : 'text/html; charset=utf-8',
      'Cache-Control': 'no-cache',
    })
    res.end(b)
  } catch {
    res.writeHead(404)
    res.end()
  }
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port))
