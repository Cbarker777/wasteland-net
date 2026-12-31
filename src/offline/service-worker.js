/*
 * Offline support. scripts/offline-plugin.ts fills in __VERSION__ and __FILES__
 * at build time and writes this to dist/service-worker.js.
 *
 * - Pages: network first, so a redeploy shows up right away as before. The
 *   saved copy is used when offline, on a very slow signal, or when the server
 *   (or the proxy in front of it) returns an error.
 * - Everything else in the build: the saved copy first.
 * - Anything not in the build (analytics.js, Umami) is left alone.
 *
 * It never touches localStorage, where the player's save lives.
 *
 * There's deliberately no skipWaiting(): a page opened from the old saved copy
 * keeps that copy until it closes, so it never loses files it still needs.
 */
const PREFIX = 'wasteland-net-'
const CACHE = PREFIX + '__VERSION__'
/** Path → content hash. */
const FILES = __FILES__
const PAGE = '/index.html'
const PAGE_TIMEOUT_MS = 3000

self.addEventListener('install', (event) => event.waitUntil(saveAll()))

self.addEventListener('activate', (event) => event.waitUntil(cleanUp()))

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  if (Object.hasOwn(FILES, url.pathname) && url.pathname !== PAGE) event.respondWith(savedFirst(request, url.pathname))
  else if (request.mode === 'navigate') event.respondWith(page(request))
})

async function saveAll() {
  const cache = await caches.open(CACHE)
  await Promise.all(
    Object.entries(FILES).map(async ([path, hash]) => {
      // The hash in the query gets past any copy held by the browser or a CDN.
      const res = await fetch(`${path}?v=${hash}`, { cache: 'reload' })
      if (!res.ok) throw new Error(`${path}: ${res.status}`)
      await cache.put(path, res)
    }),
  )
}

async function cleanUp() {
  for (const key of await caches.keys()) if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key)
  await self.clients.claim()
}

async function saved(path) {
  return (await caches.open(CACHE)).match(path, { ignoreVary: true })
}

async function savedFirst(request, path) {
  return (await saved(path)) ?? fetch(request)
}

async function page(request) {
  const network = fetch(request)
  const timeout = new Promise((resolve) => setTimeout(resolve, PAGE_TIMEOUT_MS))
  let res
  try {
    res = await Promise.race([network, timeout])
    if (res && (res.ok || res.type === 'opaqueredirect')) return res
  } catch {
    // Offline: use the saved copy.
  }
  return (await saved(PAGE)) ?? res ?? network
}
