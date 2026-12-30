/* Service worker Absensi IqbalLabs. Versi berasal dari ?v= pada pendaftaran, jadi tiap rilis memasang yang baru. */
const VERSION = new URL(self.location.href).searchParams.get('v') || 'dev'
const ASSETS = `aset-${VERSION}`
const PAGES = `halaman-${VERSION}`
const OFFLINE = '/offline.html'

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(ASSETS).then((c) => c.addAll([OFFLINE, '/icons/icon.svg'])))
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== ASSETS && key !== PAGES) await caches.delete(key)
    await self.clients.claim()
  })())
})

const isAsset = (url) => url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/')

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  if (isAsset(url)) event.respondWith(asset(request))
  else if (request.mode === 'navigate') event.respondWith(page(request, url))
})

async function asset(request) {
  const cache = await caches.open(ASSETS)
  const hit = await cache.match(request)
  if (hit) return hit
  const response = await fetch(request)
  if (response.ok) void cache.put(request, response.clone())
  return response
}

async function page(request, url) {
  try {
    return await fetch(request)
  } catch {
    const cache = await caches.open(PAGES)
    const home = url.pathname === '/' ? '/beranda' : url.pathname + url.search
    return (await cache.match(home, { ignoreVary: true })) || (await cache.match(url.pathname, { ignoreVary: true })) || (await caches.match(OFFLINE))
  }
}

/** Menyimpan halaman yang sedang dibuka beserta semua aset yang dirujuknya. */
async function savePage(path) {
  const url = new URL(path, self.location.origin)
  if (url.origin !== self.location.origin) return
  const response = await fetch(url, { credentials: 'same-origin', headers: { Accept: 'text/html' } })
  if (!response.ok || response.redirected) return
  const html = await response.clone().text()
  await (await caches.open(PAGES)).put(url.pathname + url.search, response)
  const cache = await caches.open(ASSETS)
  const assets = new Set(html.match(/\/_next\/static\/[^"'\\\s)]+/g) || [])
  await Promise.all([...assets].map(async (href) => { if (!(await cache.match(href))) await cache.add(href).catch(() => {}) }))
}

self.addEventListener('message', (event) => {
  const { type, url } = event.data || {}
  if (type === 'aktifkan') void self.skipWaiting()
  if (type === 'bersihkan') event.waitUntil(caches.delete(PAGES))
  if (type === 'simpan' && typeof url === 'string') event.waitUntil(savePage(url).catch(() => {}))
})
