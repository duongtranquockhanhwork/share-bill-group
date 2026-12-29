// Lets a group that was opened before be read without a connection. Changes still need the server.
// src/client/use-group.ts writes to the same cache.
const CACHE = 'song-phang-v1'

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (event) => {
  const clean = async () => {
    for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name)
    await self.clients.claim()
  }
  event.waitUntil(clean())
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin) return
  // File names under /_next/static contain a hash of the content, so a stored copy is never out of date.
  if (url.pathname.startsWith('/_next/static/')) event.respondWith(storedFirst(request))
  // Data requests are not stored: the page itself carries the group, and the app shows its own offline notice.
  else if (request.mode === 'navigate') event.respondWith(networkFirst(request))
})

async function storedFirst(request) {
  const cache = await caches.open(CACHE)
  const stored = await cache.match(request)
  if (stored) return stored
  const response = await fetch(request)
  if (response.ok) await cache.put(request, response.clone())
  return response
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE)
  try {
    const response = await fetch(request)
    if (response.ok) await cache.put(request, response.clone())
    return response
  } catch (error) {
    const stored = await cache.match(request, { ignoreVary: true })
    if (stored) return stored
    throw error
  }
}
