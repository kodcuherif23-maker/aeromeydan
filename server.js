// AeroMeydan sunucusu (Node 18+, ek paket gerekmez)
// Çalıştır:  FR24_TOKEN=... ANTHROPIC_API_KEY=... node server.js
// index.html aynı klasörde olmalı. Telefonda konum izni için HTTPS gerekir.
const http = require("http");
const fs = require("fs");
const path = require("path");

const { FR24_TOKEN, ANTHROPIC_API_KEY, PORT = 3000 } = process.env;

const PROMPTS = {
  type: 'Fotoğraftaki hava aracını bir spotter gibi tanımla. Kanat yapısı, ışıklar, motor yapısı, gövde büyüklüğü ve pencere dizilişini incele. Görmediğin ayrıntıyı uydurma. Uçak yoksa type boş kalsın. Yalnızca şu JSON ile Türkçe yanıt ver: {"type":"","icao":"","confidence":"yüksek|orta|düşük","alternatives":[],"registration":"","airline":"","evidence":{"kanat":"","isiklar":"","motor":"","govde":"","camlar":""}}',
  shot: 'Bu bir Flightradar24 uçuş kartı. Yalnızca yazanları oku, tahmin etme. Yalnızca şu JSON ile yanıt ver: {"flight":"","from":"","to":"","icao":"","registration":""}'
};

// Basit hız sınırı: API kredilerinin kötüye kullanılmasını yavaşlatır
const hits = new Map();
function limited(req) {
  const now = Date.now(), ip = req.socket.remoteAddress;
  const recent = (hits.get(ip) || []).filter(t => now - t < 60000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 20;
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

async function vision(req, res) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 8e6) return send(res, 413, { error: "boyut" });
  }
  const { kind, image } = JSON.parse(raw);
  if (!Object.hasOwn(PROMPTS, kind) || typeof image !== "string") return send(res, 400, { error: "istek" });
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: "claude-sonnet-5-6",
      max_tokens: 4000,
      messages: [{ role: "user", content: [
        { type: "image", source: { type: "base64", media_type: "image/jpeg", data: image } },
        { type: "text", text: PROMPTS[kind] }
      ] }]
    })
  });
  if (!r.ok) { console.error("AI", r.status, await r.text()); return send(res, 502, { error: "ai" }); }
  const text = (await r.json()).content.filter(b => b.type === "text").map(b => b.text).join("");
  send(res, 200, JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)));
}

const FORUM = path.join(__dirname, "forum.json");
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

const radarCache = new Map();
async function radar(res, url) {
  const lat = Number(url.searchParams.get("lat")), lon = Number(url.searchParams.get("lon"));
  if (!url.searchParams.get("lat") || !url.searchParams.get("lon") || !(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) return send(res, 400, { error: "konum" });
  const key = lat.toFixed(2) + "/" + lon.toFixed(2);
  let hit = radarCache.get(key);
  if (!hit || Date.now() - hit.time > 60000) {
    const r = await fetch(`https://api.adsb.lol/v2/point/${key}/27`, { signal: AbortSignal.timeout(10000) });
    if (!r.ok) return send(res, 502, { error: "kaynak " + r.status });
    hit = { time: Date.now(), ac: (await r.json()).ac || [] };
    if (radarCache.size > 200) radarCache.clear();
    radarCache.set(key, hit);
  }
  send(res, 200, hit);
}

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/" || url.pathname === "/index.html")
      return send(res, 200, fs.readFileSync(path.join(__dirname, "index.html")), "text/html");
    if (url.pathname === "/api/status") return send(res, 200, { fr24: !!FR24_TOKEN, ai: !!ANTHROPIC_API_KEY });
    if (url.pathname.startsWith("/api/") && limited(req)) return send(res, 429, { error: "limit" });
    if (url.pathname === "/ucak3d.html") { res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); return res.end(fs.readFileSync(path.join(__dirname, "ucak3d.html"))); }
    if (url.pathname === "/api/radar") return await radar(res, url);
    if (url.pathname === "/api/forum") return await forum(req, res);
    if (url.pathname === "/api/flights" && FR24_TOKEN) return await flights(res, url);
    if (url.pathname === "/api/vision" && req.method === "POST" && ANTHROPIC_API_KEY) return await vision(req, res);
    send(res, 404, { error: "yok" });
  } catch (e) {
    console.error(e);
    send(res, 500, { error: "sunucu" });
  }
}).listen(PORT, () => console.log(`http://localhost:${PORT}`));
