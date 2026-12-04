// 같은 출처 GET만 다룬다. 정적 자원은 캐시 우선, 페이지는 네트워크 우선 + 오프라인이면 캐시
const CACHE = 'matgo-v1'
const SHELL = ['/', '/play?mode=matgo&unit=10', '/play?mode=gostop&unit=10', '/rules']

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)))
  self.skipWaiting()
})

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))))
  self.clients.claim()
})

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  const isStatic = url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/cards/') || url.pathname.endsWith('.png')
  if (isStatic) {
    e.respondWith(
      caches.match(e.request).then(
        (hit) =>
          hit ||
          fetch(e.request).then((res) => {
            const copy = res.clone()
            caches.open(CACHE).then((c) => c.put(e.request, copy))
            return res
          }),
      ),
    )
    return
  }
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone()
        caches.open(CACHE).then((c) => c.put(e.request, copy))
        return res
      })
      .catch(() => caches.match(e.request, { ignoreSearch: url.pathname === '/play' }).then((hit) => hit || caches.match('/'))),
  )
})
