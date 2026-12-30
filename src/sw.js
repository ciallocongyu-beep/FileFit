// Only immutable app resources enter this cache. Files and template URLs never do.
const scope = self.registration.scope
const prefix = 'filefit-' + scope + '-'
const cacheName = prefix + '__REVISION__'
// Static hosts may redirect /index.html to /. A cached redirect cannot serve a navigation.
const index = new URL('index.html', scope).href
const assets = __ASSETS__.map((path) => (path === 'index.html' ? scope : new URL(path, scope).href))
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName)
      try {
        await cache.addAll(assets.map((url) => new Request(url, { cache: 'reload', credentials: 'omit' })))
        await self.skipWaiting()
      } catch (e) {
        await caches.delete(cacheName)
        throw e
      }
    })(),
  ),
)
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name.startsWith(prefix) && name !== cacheName) await caches.delete(name)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  const isPage = req.mode === 'navigate' && [scope, index].includes(url.origin + url.pathname)
  if (!isPage && !assets.includes(url.href)) return
  const key = isPage ? scope : url.href
  event.respondWith(
    (async () => {
      const hit = await (await caches.open(cacheName)).match(key)
      return hit || fetch(req)
    })(),
  )
})
