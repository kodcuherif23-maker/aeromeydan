// AeroMeydan sunucusu (Node 18+, ek paket gerekmez)
// Çalıştır:  GEMINI_API_KEY=... node server.js   (isteğe bağlı: FR24_TOKEN, OPENSKY_CLIENT_ID, OPENSKY_CLIENT_SECRET)
// index.html aynı klasörde olmalı. Telefonda konum izni için HTTPS gerekir.
const http = require("http");
const fs = require("fs");
const path = require("path");

const { FR24_TOKEN, PORT = 3000 } = process.env;

const PROMPTS = {
  type: 'Fotoğraftaki hava aracını bir spotter gibi tanımla. Kanat yapısı, ışıklar, motor yapısı, gövde büyüklüğü ve pencere dizilişini incele. Görmediğin ayrıntıyı uydurma. Uçak yoksa type boş kalsın. Yalnızca şu JSON ile Türkçe yanıt ver: {"type":"","icao":"","confidence":"yüksek|orta|düşük","alternatives":[],"registration":"","airline":"","evidence":{"kanat":"","isiklar":"","motor":"","govde":"","camlar":""}}',
  shot: 'Bu bir Flightradar24 uçuş kartı. Yalnızca yazanları oku, tahmin etme. Yalnızca şu JSON ile yanıt ver: {"flight":"","from":"","to":"","icao":"","registration":""}'
};

// Basit hız sınırı: API kredilerinin kötüye kullanılmasını yavaşlatır
const hits = new Map();
// Tünel (cloudflared) arkasında herkes 127.0.0.1 görünür; gerçek adres başlıkta. Başlığa yalnız yerel bağlantıdan güvenilir.
function clientIp(req) {
  const ra = req.socket.remoteAddress || "";
  // Render önünde Cloudflare var ve bu başlığı kendisi yazar; yoksa herkes aynı adres sayılırdı
  if (process.env.RENDER && req.headers["cf-connecting-ip"]) return req.headers["cf-connecting-ip"];
  return (["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(ra) && req.headers["cf-connecting-ip"]) || ra;
}
function limited(req) {
  const now = Date.now(), ip = clientIp(req);
  const recent = (hits.get(ip) || []).filter(t => now - t < 60000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 20;
}

const flightHits = new Map();
function flightLimited(req) { // uçuş sekmesi sık istek atar: dakikada 60
  const now = Date.now(), ip = clientIp(req);
  const recent = (flightHits.get(ip) || []).filter(t => now - t < 60000);
  recent.push(now);
  flightHits.set(ip, recent);
  return recent.length > 60;
}

const send = (res, code, body, type = "application/json") => {
  res.writeHead(code, { "Content-Type": type + "; charset=utf-8" });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};

async function flights(res, url) {
  const lat = Number(url.searchParams.get("lat")), lon = Number(url.searchParams.get("lon"));
  if (!url.searchParams.has("lat") || !url.searchParams.has("lon") || !(Math.abs(lat) <= 85 && Math.abs(lon) <= 180))
    return send(res, 400, { error: "konum" });
  const dLat = 0.35, dLon = 0.35 / Math.cos(lat * Math.PI / 180); // yaklaşık 40 km
  const bounds = [lat + dLat, lat - dLat, lon - dLon, lon + dLon].map(n => n.toFixed(3)).join(",");
  const r = await fetch(`https://fr24api.flightradar24.com/api/live/flight-positions/full?bounds=${bounds}&limit=30`, {
    headers: { Accept: "application/json", "Accept-Version": "v1", Authorization: `Bearer ${FR24_TOKEN}` }
  });
  if (!r.ok) { console.error("FR24", r.status, await r.text()); return send(res, 502, { error: "fr24" }); }
  send(res, 200, await r.json());
}


const DATA_DIR = process.env.AM_DATA_DIR || __dirname; // kullanıcı verisi klasörü (varsayılan: proje klasörü)
const FORUM = path.join(DATA_DIR, "forum.json");
const posts = () => { try { return JSON.parse(fs.readFileSync(FORUM, "utf8")); } catch { return []; } };
const banned = ["aptal", "salak", "gerizekalı"];

async function forum(req, res) {
  const admin = !!process.env.ADMIN_KEY && req.headers["x-admin-key"] === encodeURIComponent(process.env.ADMIN_KEY);
  let list = posts();
  if (req.method === "POST") {
    let raw = "";
    for await (const c of req) { raw += c; if (raw.length > 4000) return send(res, 413, { error: "boyut" }); }
    const { text, approve } = JSON.parse(raw);
    if (approve !== undefined) {
      if (!admin) return send(res, 403, { error: "yetki" });
      const p = list.find(x => x.id === approve);
      if (p) p.ok = true;
    } else {
      const t = String(text || "").trim();
      if (!t || t.length > 1000 || banned.some(w => t.toLocaleLowerCase("tr").includes(w))) return send(res, 400, { error: "metin" });
      list.push({ id: Date.now(), text: t, ok: false });
    }
    fs.writeFileSync(FORUM, JSON.stringify(list));
  }
  send(res, 200, { admin, posts: list.filter(p => p.ok || admin) });
}

// İstek gövdesini sınırlı boyutla oku
async function readBody(req, max = 6000) {
  let raw = "";
  for await (const c of req) { raw += c; if (raw.length > max) throw new Error("boyut"); }
  return raw ? JSON.parse(raw) : {};
}
function isAdmin(req) { return !!process.env.ADMIN_KEY && req.headers["x-admin-key"] === encodeURIComponent(process.env.ADMIN_KEY); }

// Soru geri bildirimleri: yalnızca yönetici (x-admin-key) okur
const FB = path.join(DATA_DIR, "feedback.json");
const fbList = () => { try { return JSON.parse(fs.readFileSync(FB, "utf8")); } catch { return []; } };
const clip = (v, n) => String(v == null ? "" : v).trim().slice(0, n);
async function feedback(req, res) {
  const admin = !!process.env.ADMIN_KEY && req.headers["x-admin-key"] === encodeURIComponent(process.env.ADMIN_KEY);
  if (req.method === "GET") {
    if (!admin) return send(res, 403, { error: "yetki" });
    return send(res, 200, { items: fbList().slice().reverse() });
  }
  if (req.method !== "POST") return send(res, 405, { error: "yöntem" });
  let b; try { b = await readBody(req); } catch { return send(res, 413, { error: "boyut" }); }
  const item = {
    at: new Date().toISOString(),
    qid: clip(b.qid, 160), branch: clip(b.branch, 60), module: clip(b.module, 120),
    question: clip(b.question, 400), note: clip(b.note, 1000), who: "anonim"
  };
  if (item.note.length < 3) return send(res, 400, { error: "eksik" });
  const list = fbList();
  if (list.length >= 2000) return send(res, 429, { error: "dolu" });
  list.push(item);
  fs.writeFileSync(FB, JSON.stringify(list));
  send(res, 200, { ok: true });
}

const radarCache = new Map();
async function radar(res, url) {
  const lat = Number(url.searchParams.get("lat")), lon = Number(url.searchParams.get("lon"));
  if (!url.searchParams.get("lat") || !url.searchParams.get("lon") || !(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) return send(res, 400, { error: "konum" });
  const nm = [27, 54, 108].includes(Number(url.searchParams.get("r"))) ? Number(url.searchParams.get("r")) : 27;
  const key = lat.toFixed(2) + "/" + lon.toFixed(2) + "/" + nm;
  let hit = radarCache.get(key);
  if (!hit || Date.now() - hit.time > 25000) {
    try { hit = { time: Date.now(), ...(await require("./lib/radar.js").fetchAircraft(lat.toFixed(2), lon.toFixed(2), nm)) }; }
    catch (e) { return send(res, e.status === 429 ? 429 : 502, { error: "kaynak" }); }
    if (radarCache.size > 200) radarCache.clear();
    radarCache.set(key, hit);
  }
  send(res, 200, hit);
}

const metarCache = new Map();
async function metar(res, url) {
  const id = String(url.searchParams.get("ids") || "").toUpperCase();
  if (!/^[A-Z0-9]{4}$/.test(id)) return send(res, 400, { error: "icao" });
  let hit = metarCache.get(id);
  if (!hit || Date.now() - hit.time > 300000) {
    const r = await fetch(`https://aviationweather.gov/api/data/metar?ids=${id}&format=json`, { signal: AbortSignal.timeout(10000) });
    if (!r.ok) return send(res, 502, { error: "kaynak " + r.status });
    const text = await r.text(); // METAR yoksa gövde boş döner
    hit = { time: Date.now(), metar: (text ? JSON.parse(text)[0] : null) || null };
    if (metarCache.size > 500) metarCache.clear();
    metarCache.set(id, hit);
  }
  send(res, 200, { metar: hit.metar });
}

const routeCache = new Map();
async function route(res, url) {
  const callsign = String(url.searchParams.get("callsign") || "").toUpperCase();
  const lat = Number(url.searchParams.get("lat")), lng = Number(url.searchParams.get("lon"));
  if (!/^[A-Z0-9]{3,8}$/.test(callsign) || !(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180)) return send(res, 400, { error: "uçuş" });
  try { send(res, 200, { route: await lookupRoute(callsign, lat, lng) }); }
  catch { send(res, 502, { error: "rota" }); }
}
async function lookupRoute(callsign, lat, lng) {
  let hit = routeCache.get(callsign);
  if (!hit || Date.now() - hit.time > 3600000) {
    const r = await fetch("https://api.adsb.lol/api/0/routeset", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ planes: [{ callsign, lat, lng }] }), signal: AbortSignal.timeout(10000)
    });
    if (!r.ok) throw new Error("rota " + r.status);
    const item = ((await r.json()) || [])[0] || {};
    const ports = item._airports || [];
    const end = (a) => ({ icao: a.icao || "", iata: a.iata || "", city: a.location || "", name: a.name || "" });
    hit = { time: Date.now(), route: ports.length > 1 && item.plausible !== false && item.plausible !== 0 ? { from: end(ports[0]), to: end(ports[ports.length - 1]) } : null };
    if (routeCache.size > 2000) routeCache.clear();
    routeCache.set(callsign, hit);
  }
  return hit.route;

}

let identifyQuota = null, glbCache = null;
http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/" || url.pathname === "/index.html")
      return send(res, 200, fs.readFileSync(path.join(__dirname, "index.html")), "text/html");
    if (url.pathname === "/api/status") return send(res, 200, { fr24: !!FR24_TOKEN, ai: false });
    if (url.pathname.startsWith("/api/") && !/^\/api\/(radar|metar|route|airports)$/.test(url.pathname) && limited(req)) return send(res, 429, { error: "limit" });
    if (/^\/api\/(radar|metar|route|airports)$/.test(url.pathname) && flightLimited(req)) return send(res, 429, { error: "limit" });
    // Uçuş takibi modülleri (yalnızca izinli yollar)
    if (/^\/ucus\/(vendor\/)?[a-z-]+\.(js|css)$/.test(url.pathname)) {
      const f = path.join(__dirname, url.pathname);
      if (!fs.existsSync(f)) { res.writeHead(404); return res.end("Bulunamadı"); }
      return send(res, 200, fs.readFileSync(f), url.pathname.endsWith(".css") ? "text/css" : "text/javascript");
    }
    // 3D Uçak: sayfa, modüller ve model (yalnızca izinli yollar)
    // PWA: manifest, servis çalışanı, ikonlar (yalnızca izinli yollar)
    if (/^\/(manifest\.json|sw\.js|icons\/[a-z0-9-]+\.png)$/.test(url.pathname)) {
      const f = path.join(__dirname, url.pathname);
      if (!fs.existsSync(f)) { res.writeHead(404); return res.end("Bulunamadı"); }
      const type = { ".json": "application/manifest+json", ".js": "text/javascript", ".png": "image/png" }[path.extname(f)];
      res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-cache" });
      return res.end(fs.readFileSync(f));
    }
    // 3D model: sıkıştırılmış gönder; X-File-Size ilerleme yüzdesi için
    if (url.pathname === "/models/b737-800.glb") {
      const f = path.join(__dirname, url.pathname);
      if (!fs.existsSync(f)) { res.writeHead(404); return res.end("Bulunamadı"); }
      const gz = /\bgzip\b/.test(req.headers["accept-encoding"] || "");
      glbCache ||= { raw: fs.readFileSync(f) };
      if (gz) glbCache.gz ||= require("zlib").gzipSync(glbCache.raw);
      const body = gz ? glbCache.gz : glbCache.raw;
      res.writeHead(200, { "Content-Type": "model/gltf-binary", "Cache-Control": "no-cache", "Content-Length": body.length,
        "X-File-Size": glbCache.raw.length, Vary: "Accept-Encoding", ...(gz ? { "Content-Encoding": "gzip" } : {}) });
      return res.end(body);
    }
    const PV = /^\/(b737-3d-viewer\.html|ucak3d\/[a-z0-9-]+\.(js|css)|models\/b737-800\.glb)$/;
    if (PV.test(url.pathname)) {
      const f = path.join(__dirname, url.pathname);
      const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".glb": "model/gltf-binary" };
      if (!fs.existsSync(f)) { res.writeHead(404); return res.end("Bulunamadı"); }
      res.writeHead(200, { "Content-Type": types[path.extname(f)], "Cache-Control": "no-cache" });
      return fs.createReadStream(f).pipe(res);
    }
    // Modül PDF'leri: yalnız pdf/ klasörü; ?indir=1 dosya olarak indirtir
    if (url.pathname.endsWith(".pdf")) {
      const name = /^\/pdf\/([a-z0-9-]+\.pdf)$/.exec(url.pathname)?.[1];
      const file = name && path.join(__dirname, "pdf", name);
      if (!file || !fs.existsSync(file)) { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); return res.end("PDF bulunamadı"); }
      res.writeHead(200, { "Content-Type": "application/pdf", "Content-Length": fs.statSync(file).size, "Cache-Control": "public, max-age=3600",
        "Content-Disposition": `${url.searchParams.has("indir") ? "attachment" : "inline"}; filename="${name}"` });
      return fs.createReadStream(file).pipe(res);
    }
    if (/^\/assets\/(fonts\/)?[a-z0-9-]+\.(js|css|woff2)$/.test(url.pathname)) {
      const file = path.join(__dirname, url.pathname);
      if (!fs.existsSync(file)) { res.writeHead(404); return res.end("Bulunamadı"); }
      const type = { ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2" }[path.extname(file)];
      res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-cache" });
      return res.end(fs.readFileSync(file));
    }
    if (url.pathname.startsWith("/slides/")) {
      const base = path.join(__dirname, "slides");
      const f = path.normalize(path.join(__dirname, decodeURIComponent(url.pathname)));
      if (f.startsWith(base + path.sep) && fs.existsSync(f)) {
        res.writeHead(200, { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600" });
        return res.end(fs.readFileSync(f));
      }
    }
    if (url.pathname === "/api/weather") {
      try {
        const q = `latitude=${encodeURIComponent(url.searchParams.get("lat"))}&longitude=${encodeURIComponent(url.searchParams.get("lon"))}`;
        const r = await fetch(`https://api.open-meteo.com/v1/forecast?${q}&current=temperature_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m,visibility&wind_speed_unit=kmh`);
        const j = await r.json();
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        return res.end(JSON.stringify(j.current || {}));
      } catch (e) {
        res.writeHead(502, { "Content-Type": "application/json" });
        return res.end("{}");
      }
    }
    if (url.pathname === "/api/airports") {
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(fs.readFileSync(path.join(__dirname, "airports.json")));
    }
    if (url.pathname === "/api/flight-identify" && req.method === "POST") {
      // Giriş yok: sayaç cihazın ağ adresine göre (adres diske yazılmaz, özeti yazılır)
      const who = require("crypto").createHash("sha256").update(clientIp(req)).digest("hex").slice(0, 16);
      let b; try { b = await readBody(req, 5e6); } catch { return send(res, 413, { error: "Fotoğraf çok büyük." }); }
      identifyQuota ||= require("./lib/quota.js")(DATA_DIR);
      const q = identifyQuota.take(who);
      if (q.error) return send(res, 429, { error: q.error });
      let r;
      try { r = await require("./lib/flight-identify.js").identify(b || {}, lookupRoute); }
      catch (e) { identifyQuota.refund(who); throw e; }
      if (r.status !== 200) { identifyQuota.refund(who); console.error(`flight-identify http=${r.status} mesaj="${r.body.error}"`); }
      else if (r.body.analysisFailed) { identifyQuota.refund(who); r.body.usage = { ...q.usage, used: q.usage.used - 1, left: q.usage.left + 1 }; }
      else r.body.usage = q.usage;
      return send(res, r.status, r.body);
    }
    if (url.pathname === "/api/radar") return await radar(res, url);
    if (url.pathname === "/api/metar") return await metar(res, url);
    if (url.pathname === "/api/route") return await route(res, url);
    if (url.pathname === "/api/forum") return await forum(req, res);
    if (url.pathname === "/api/feedback") return await feedback(req, res);
    if (url.pathname === "/api/flights" && FR24_TOKEN) return await flights(res, url);
    send(res, 404, { error: "yok" });
  } catch (e) {
    console.error(e);
    send(res, 500, { error: "sunucu" });
  }
}).listen(PORT, () => {
  console.log(`http://localhost:${PORT}`);
  console.log(require("./lib/flight-identify.js").geminiKey() ? `Gemini anahtarı: tanımlı | model: ${require("./lib/flight-identify.js").MODEL} (yedek: ${require("./lib/flight-identify.js").FALLBACK})` : "UYARI: GEMINI_API_KEY boş; fotoğraf analizi kapalı.");
});
