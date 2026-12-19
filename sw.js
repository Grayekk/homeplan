const C = 'homeplan-v1', PACK = /app\.[0-9a-f]+\.bin/
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(clients.claim()))
async function update(c, old) {
  const r = await fetch(new Request('./', { cache: 'no-cache', credentials: 'same-origin' }))
  if (!r.ok) return
  const text = await r.clone().text(), file = text.match(PACK)?.[0]
  if (!file || (await old.text()) === text) return
  if (!(await c.match(file))) {
    const p = await fetch(file)
    if (!p.ok) return
    const packs = (await c.keys()).filter(k => PACK.test(k.url))
    await c.put(file, p)
    for (const k of packs.slice(0, -1)) await c.delete(k)
  }
  await c.put('./', r)
  await new Promise(ok => setTimeout(ok, 500))
  for (const w of await clients.matchAll({ includeUncontrolled: true })) w.postMessage('new')
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin) return
  const page = e.request.mode === 'navigate', pack = PACK.test(u.pathname)
  e.respondWith((async () => {
    const c = await caches.open(C), key = page ? './' : e.request, hit = await c.match(key)
    if (hit && page) { const old = hit.clone(); e.waitUntil(update(c, old).catch(() => {})); return hit }
    if (hit && pack) return hit
    try {
      const r = await fetch(page ? new Request(u.href, { cache: 'no-cache', credentials: 'same-origin' }) : e.request)
      if (r.ok) await c.put(key, r.clone())
      return r
    } catch (x) { if (hit) return hit; throw x }
  })())
})
