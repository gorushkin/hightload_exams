import { cacheNames, clientsClaim } from 'workbox-core'
import { getCacheKeyForURL, precacheAndRoute } from 'workbox-precaching'

const manifest = self.__WB_MANIFEST
precacheAndRoute(manifest)
clientsClaim()

async function missingEntries() {
  const cache = await caches.open(cacheNames.precache)
  const missing = []
  for (const entry of manifest) {
    const key = getCacheKeyForURL(new URL(entry.url, self.registration.scope).href)
    if (!key || !(await cache.match(key))) missing.push({ entry, key })
  }
  return missing
}

self.addEventListener('message', (event) => {
  const { type } = event.data || {}
  if (type === 'SKIP_WAITING') {
    self.skipWaiting()
    return
  }
  if (type !== 'OFFLINE_STATUS' && type !== 'REPAIR_OFFLINE') return

  event.waitUntil((async () => {
    try {
      let missing = await missingEntries()
      if (type === 'REPAIR_OFFLINE' && missing.length) {
        const cache = await caches.open(cacheNames.precache)
        for (const { entry, key } of missing) {
          const response = await fetch(new URL(entry.url, self.registration.scope), { cache: 'reload' })
          if (!response.ok) throw new Error(`Не удалось загрузить ${entry.url}`)
          await cache.put(key, response)
        }
        missing = await missingEntries()
      }
      event.ports[0]?.postMessage({ ready: missing.length === 0, missing: missing.length })
    } catch (error) {
      event.ports[0]?.postMessage({ ready: false, error: String(error) })
    }
  })())
})
