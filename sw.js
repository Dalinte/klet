// Сторож сайта. Держит игру на устройстве: повторный заход не ждёт сеть, а без сети игра открывается из последней копии.
// Саму страницу он всегда сначала спрашивает в сети, поэтому новая версия видна сразу.
// Файлы в assets не меняются никогда: у каждого в имени отпечаток содержимого.
const CORE = ["./","assets/index-Bc3l2JRT.js","assets/flat-CuVKLmM5.js","assets/atlas-D8u99Wxa.webp","assets/tier-1-MtYKa1yc.webp","assets/tier-2-DHVlYWLZ.webp","assets/tier-3-3nU_HFE4.webp","assets/tier-4-DfPvi7JP.webp"];          // что сохранить сразу
const KNOWN = ["assets/index-Bc3l2JRT.js","assets/flat-CuVKLmM5.js","assets/air-1-B1dKk3P7.mp3","assets/air-1-fgTVva9g.ogg","assets/air-2-BBaELuMK.ogg","assets/air-2-DhvB6AwP.mp3","assets/air-3-4IrZjN3D.mp3","assets/air-3-gYtm7Vjj.ogg","assets/air-4-BVlIY-Qv.ogg","assets/air-4-DDJCuQhv.mp3","assets/atlas-D8u99Wxa.webp","assets/effects-B6NqEiy4.ogg","assets/effects-DG1OijUB.mp3","assets/music-calm-BJX2-Bf7.ogg","assets/music-calm-BlW80c8R.mp3","assets/music-fight-CfV7kaEf.ogg","assets/music-fight-RBx0bZXC.mp3","assets/tier-1-MtYKa1yc.webp","assets/tier-2-DHVlYWLZ.webp","assets/tier-3-3nU_HFE4.webp","assets/tier-4-DfPvi7JP.webp"];        // все файлы этой сборки, звуки сохраняются по мере надобности
const NAME = 'klet', PATIENCE = 2500, KEEP = 14 * 24 * 3600 * 1000;
const here = (path) => new URL(path, self.registration.scope).href;

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(NAME).then((cache) => cache.addAll(CORE.map(here))));
});

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  // файлы прошлых сборок убираем не сразу: сеть доставки ещё минут десять может отдавать прошлую страницу
  const cache = await caches.open(NAME), ours = new Set(KNOWN.map(here));
  for (const request of await cache.keys()) {
    if (!request.url.includes('/assets/') || ours.has(request.url)) continue;
    const saved = Date.parse((await cache.match(request))?.headers.get('date') ?? '');
    if (!(Date.now() - saved < KEEP)) await cache.delete(request);
  }
  await self.clients.claim();
})()));

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  if (request.url.includes('/assets/')) e.respondWith(stored(e));
  else if (request.mode === 'navigate') e.respondWith(page(e));
});

async function stored(e) {
  const cache = await caches.open(NAME), copy = await cache.match(e.request.url);
  if (copy) return copy;
  const reply = await fetch(e.request);
  if (reply.status === 200) e.waitUntil(cache.put(e.request.url, reply.clone()));
  return reply;
}

async function page(e) {
  const cache = await caches.open(NAME), copy = await cache.match(here('./'));
  const live = fetch(e.request.url, { cache: 'no-cache' }).then((reply) => {
    if (reply.status === 200) e.waitUntil(cache.put(here('./'), reply.clone()));
    return reply;
  });
  if (!copy) return live;
  // сети нет или она молчит: играем с того, что лежит на устройстве
  return Promise.race([live.catch(() => copy), new Promise((done) => setTimeout(done, PATIENCE, copy))]);
}
