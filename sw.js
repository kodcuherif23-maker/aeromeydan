// Statik kabuk önbelleği. /api/* ve başka sitelere giden istekler (harita vb.) hiç ele alınmaz.
const CACHE = "am-kabuk-v95";
const SHELL = ["/", "/assets/cockpit.css", "/assets/sound.js", "/assets/tech-english.js",
  ...["inter-latin", "inter-latin-ext", "jetbrains-mono-latin", "jetbrains-mono-latin-ext"].map((n) => `/assets/fonts/${n}-wght-normal.woff2`),
  "/manifest.json", "/icons/icon-192.png", "/icons/icon-512.png",
  "/ucus/style.css", "/ucus/vendor/leaflet.css", "/ucus/vendor/leaflet.js",
  ...["app", "data", "geo", "icons", "identify", "live", "map", "metar", "scope", "spots"].map((n) => `/ucus/${n}.js`)];
const STATIC = /^\/(index\.html|manifest\.json|b737-3d-viewer\.html|icons\/[\w-]+\.png|ucus\/(vendor\/)?[a-z-]+\.(js|css)|ucak3d\/[a-z0-9-]+\.(js|css)|models\/b737-800\.glb|assets\/(fonts\/)?[a-z0-9-]+\.(js|css|woff2))?$/;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(SHELL.map((u) => c.add(u)))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (url.pathname.endsWith(".pdf")) return; // PDF'ler doğrudan ağdan, önbellek ve HTML yedeği yok
  if (req.method !== "GET" || url.origin !== location.origin || !STATIC.test(url.pathname)) return;
  const save = (res) => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {})); }
    return res;
  };
  // Büyük model: önce önbellek. Kod dosyaları: önce ağ (güncel kalsın), ağ yoksa önbellek.
  if (url.pathname.endsWith(".glb")) e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then(save)));
  else e.respondWith(fetch(req).then(save).catch(() => caches.match(req).then((hit) => hit || Response.error())));
});
