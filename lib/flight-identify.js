// POST /api/flight-identify — fotoğraf (Gemini ücretsiz katman) + ADS-B (OpenSky) eşleştirmesi.
// Anahtarlar yalnız ortam değişkeninden okunur; fotoğraf diske yazılmaz.
"use strict";
const { rank, plain, distanceKm } = require("./match.js");
const { fetchAircraft, merge } = require("./radar.js");

const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const FALLBACK = "gemini-3.5-flash-lite"; // ana model yoğun ya da erişilemezse
const PROMPT = `Fotoğraftaki uçağı incele. Yalnız görebildiğin bilgiyi yaz, emin değilsen boş string ver. Rota, kalkış veya varış TAHMİN ETME.
registration: yalnız fotoğrafta harf harf okunabiliyorsa; registration_clear yalnız her karakterden eminsen true. airline_icao: 3 harfli ICAO kodu (THY, PGT, SXS gibi). type_icao: ICAO tip kodu (B738, A21N gibi). confidence: 0-1.`;
const SCHEMA = { type: "OBJECT", required: ["is_aircraft"], properties: {
  is_aircraft: { type: "BOOLEAN" }, airline: { type: "STRING" }, airline_icao: { type: "STRING" },
  type_icao: { type: "STRING" }, registration: { type: "STRING" }, registration_clear: { type: "BOOLEAN" }, confidence: { type: "NUMBER" } } };

const fail = (status) => Object.assign(new Error("kaynak " + status), { status });
async function getJson(url, options = {}) {
  const r = await fetch(url, { signal: AbortSignal.timeout(options.timeout || 8000), ...options });
  if (!r.ok) throw fail(r.status);
  return r.json();
}

// ---------- Görsel analiz ----------
// Boş ya da komuttaki yer tutucu aynen bırakılmışsa "yok" say
function geminiKey() {
  const key = String(process.env.GEMINI_API_KEY || "").trim();
  return key === "BURAYA_ANAHTAR" ? "" : key;
}
const NO_KEY = "GEMINI_API_KEY boş. Sunucuyu durdur, komutta BURAYA_ANAHTAR yerine kendi anahtarını yazıp yeniden başlat.";
const BAD_KEY = "GEMINI_API_KEY geçersiz ya da yetkisiz. Google AI Studio'dan anahtarı kontrol edip sunucuyu yeniden başlat.";
// Log ve ekran için: anahtarı ve uzun veri parçalarını maskele
function redact(text, key) {
  let t = String(text || "");
  if (key) t = t.split(key).join("***");
  return t.replace(/AIza[\w-]{10,}|AQ\.[\w-]{10,}/g, "***").replace(/[A-Za-z0-9+/=_-]{60,}/g, "***").replace(/\s+/g, " ").trim();
}

// Tek deneme. Başarısızlıkta HTTP kodu, Google durum adı ve mesajı taşıyan hata fırlatır
async function ask(model, image, key, useSchema) {
  const started = Date.now();
  let status = 0, code = "", message = "", detail = "";
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST", signal: AbortSignal.timeout(18000),
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ parts: [{ inline_data: { mime_type: "image/jpeg", data: image } },
          { text: useSchema ? PROMPT : PROMPT + "\nYalnız JSON döndür. Alanlar: is_aircraft, airline, airline_icao, type_icao, registration, registration_clear, confidence." }] }],
        generationConfig: { responseMimeType: "application/json", ...(useSchema ? { responseSchema: SCHEMA } : {}) }
      })
    });
    status = r.status;
    const raw = await r.text();
    let j = null; try { j = JSON.parse(raw); } catch {}
    if (!r.ok) {
      code = j?.error?.status || "";
      message = j?.error?.message || raw.slice(0, 300);
      detail = (j?.error?.details || []).map((d) => d.reason).filter(Boolean).join(",");
    } else {
      const c = j?.candidates?.[0];
      const text = (c?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || "").join("").replace(/```json|```/g, "").trim();
      try {
        const v = JSON.parse(text);
        if (v && typeof v === "object") { console.log(`Gemini tamam model=${model} http=${status} süre=${Date.now() - started}ms`); return v; }
      } catch {}
      code = "BOS_YANIT";
      message = "Model okunabilir yanıt vermedi (" + (j?.promptFeedback?.blockReason || c?.finishReason || "neden bildirilmedi") + ")";
    }
  } catch (e) {
    code = e.name === "TimeoutError" ? "ZAMAN_ASIMI" : "AG_HATASI";
    message = e.name === "TimeoutError" ? "18 saniyede yanıt gelmedi" : [e.cause?.code, e.message].filter(Boolean).join(" ");
  }
  message = redact(message, key).slice(0, 500);
  console.error(`Gemini hata model=${model} http=${status || "-"} durum=${code || "-"} süre=${Date.now() - started}ms neden=${detail || "-"} mesaj="${message}"`);
  throw Object.assign(new Error(message), { status, code, detail });
}

const summary = (e, model) => [e.status ? "HTTP " + e.status : "", e.code, "model " + model].filter(Boolean).join(", ") + (e.message ? ": " + e.message.slice(0, 160) : "");

async function analyse(image) {
  const key = geminiKey();
  if (!key) return { error: NO_KEY, fatal: true };
  if (!/^[\x21-\x7e]+$/.test(key)) return { error: BAD_KEY + " (anahtarda geçersiz karakter var)", fatal: true };
  const models = [...new Set([MODEL, FALLBACK])];
  // Google yoğunsa (5xx) iki modeli de bekleyip yeniden dene: en çok 3 tur
  const started = Date.now(), waits = [0, 2000, 5000];
  let last, model;
  rounds: for (const wait of waits) {
  if (wait) {
    if (![500, 502, 503, 504].includes(last.status) || Date.now() - started > 20000) break;
    await new Promise((r) => setTimeout(r, wait));
  }
  for (model of models) {
    try {
      let v;
      try { v = await ask(model, image, key, true); }
      catch (e) { // şema reddedilirse aynı modelle şemasız bir kez daha dene
        if (e.status !== 400 || /api.?key/i.test(e.message + e.detail)) throw e;
        v = await ask(model, image, key, false);
      }
      const clean = (s, n) => String(s || "").trim().slice(0, n);
      return { vision: { isAircraft: v.is_aircraft !== false, airline: clean(v.airline, 60), airlineIcao: clean(v.airline_icao, 3).toUpperCase(),
        type: clean(v.type_icao, 4).toUpperCase(), registration: v.registration_clear === true ? clean(v.registration, 10).toUpperCase() : "",
        doubtful: v.registration_clear === true ? "" : clean(v.registration, 10).toUpperCase(), confidence: Math.max(0, Math.min(1, Number(v.confidence) || 0)) } };
    } catch (e) {
      last = e;
      if (e.status === 401 || e.status === 403 || /API_KEY|api key/i.test(e.message + e.detail)) return { error: `${BAD_KEY} (${summary(e, model)})`, fatal: true };
      // Yedek modele yalnız modele özgü sorunlarda geç
      if (![0, 200, 404, 429, 500, 502, 503, 504].includes(e.status)) break rounds;
    }
  }
  }
  const tried = models.indexOf(model) > 0 ? ` Ana model ${MODEL} de başarısız oldu.` : "";
  const head = last.status === 429 ? "Ücretsiz kota doldu, biraz sonra tekrar dene."
    : last.status === 503 ? "Google Gemini şu an çok yoğun. Birkaç dakika sonra tekrar dene; bu deneme hakkından düşmedi." : "Görsel analiz yapılamadı.";
  return { error: `${head} (${summary(last, model)})${tried}` };
}

// ---------- ADS-B: OpenSky, olmazsa adsb.lol ----------
let token = { value: "", until: 0 };
async function openskyHeaders() {
  const { OPENSKY_CLIENT_ID: id, OPENSKY_CLIENT_SECRET: secret } = process.env;
  if (!id || !secret) return {}; // anonim erişim
  if (Date.now() > token.until) {
    const j = await getJson("https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token", {
      method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "client_credentials", client_id: id, client_secret: secret })
    });
    token = { value: j.access_token, until: Date.now() + (j.expires_in - 60) * 1000 };
  }
  return { Authorization: "Bearer " + token.value };
}
async function opensky(lat, lon) {
  const dLat = 0.6, dLon = 0.6 / Math.cos(lat * Math.PI / 180); // ~65 km; küçük kutu = 1 kredi
  const q = new URLSearchParams({ lamin: (lat - dLat).toFixed(3), lamax: (lat + dLat).toFixed(3), lomin: (lon - dLon).toFixed(3), lomax: (lon + dLon).toFixed(3) });
  const j = await getJson("https://opensky-network.org/api/states/all?" + q, { headers: await openskyHeaders() });
  return (j.states || []).filter((s) => s[5] != null && s[6] != null && !s[8]).map((s) => ({
    hex: s[0], callsign: String(s[1] || "").trim(), lon: s[5], lat: s[6],
    altFt: s[7] == null ? (s[13] == null ? null : Math.round(s[13] * 3.28084)) : Math.round(s[7] * 3.28084),
    gsKt: s[9] == null ? null : Math.round(s[9] * 1.94384), track: s[10], type: "", registration: ""
  }));
}
async function community(lat, lon) {
  const { ac, sources } = await fetchAircraft(lat.toFixed(3), lon.toFixed(3), 35);
  return { sources, list: ac.filter((a) => a.alt_baro !== "ground").map((a) => ({
    hex: String(a.hex).toLowerCase(), callsign: String(a.flight || "").trim(), lon: a.lon, lat: a.lat,
    altFt: typeof a.alt_baro === "number" ? a.alt_baro : null, gsKt: a.gs == null ? null : Math.round(a.gs),
    track: a.track ?? null, type: a.t || "", registration: a.r || ""
  })) };
}
const trafficCache = new Map(); // 20 sn
let openskyBlockedUntil = 0;
async function traffic(lat, lon) {
  const key = lat.toFixed(1) + "," + lon.toFixed(1), hit = trafficCache.get(key);
  if (hit && Date.now() - hit.time < 20000) return hit;
  const askOpensky = Date.now() > openskyBlockedUntil
    ? opensky(lat, lon).catch((e) => { console.error("OpenSky", e.status || e.name); openskyBlockedUntil = Date.now() + (e.status === 429 ? 15 * 60000 : 30000); return null; })
    : null;
  const [os, others] = await Promise.all([askOpensky, community(lat, lon).catch(() => null)]);
  if (!os && !others) return hit || null;
  const list = merge([others?.list || [], os || []]);
  const result = { source: [os && "OpenSky Network", ...(others?.sources || [])].filter(Boolean).join(", "), list };
  result.time = Date.now();
  if (trafficCache.size > 200) trafficCache.clear();
  trafficCache.set(key, result);
  return result;
}

// OpenSky tip ve tescil vermez: en yakın adayları adsbdb'den tamamla (24 saat cache)
const aircraftCache = new Map();
async function enrich(a) {
  let hit = aircraftCache.get(a.hex);
  if (!hit || Date.now() - hit.time > 86400000) {
    let data = null;
    try { data = (await getJson("https://api.adsbdb.com/v0/aircraft/" + encodeURIComponent(a.hex), { timeout: 5000 })).response?.aircraft || null; }
    catch (e) { if (e.status !== 404) return a; }
    hit = { time: Date.now(), data };
    if (aircraftCache.size > 2000) aircraftCache.clear();
    aircraftCache.set(a.hex, hit);
  }
  const d = hit.data;
  return d ? { ...a, type: a.type || d.icao_type || "", registration: a.registration || d.registration || "", owner: d.registered_owner || "", operator: d.registered_owner_operator_flag_code || "" } : a;
}

// lookupRoute: server.js'teki rota sorgusu (bilinmiyorsa null)
async function identify(body, lookupRoute) {
  const image = String(body.image || "").replace(/^data:image\/\w+;base64,/, "");
  if (image.length < 100 || image.length > 4e6 || !/^[A-Za-z0-9+/=]+$/.test(image)) return { status: 400, body: { error: "Fotoğraf okunamadı." } };
  const lat = Number(body.lat), lon = Number(body.lon);
  const located = body.lat != null && body.lon != null && Math.abs(lat) <= 85 && Math.abs(lon) <= 180;
  const heading = body.heading != null && Number.isFinite(Number(body.heading)) ? Number(body.heading) : null;

  const [seen, air] = await Promise.all([analyse(image), located ? traffic(lat, lon) : null]);
  if (seen.fatal) return { status: 503, body: { error: seen.error } };
  const notes = [];
  if (seen.error) notes.push(seen.error);
  if (seen.vision && !seen.vision.isAircraft) return { status: 200, body: { mode: "none", notes: ["Fotoğrafta uçak seçilemedi."] } };
  const out = { analysisFailed: !!seen.error, mode: "type", vision: seen.vision || null, source: null, candidates: [], route: null, notes };
  const reg = plain(seen.vision?.registration).length >= 4 ? seen.vision.registration : "";
  if (seen.vision?.doubtful) notes.push(`Tescil net okunamadı (${seen.vision.doubtful} olabilir), eşleştirmede kullanılmadı.`);
  if (!located) {
    notes.push("Konum olmadığı için yalnız tip ve havayolu analizi yapıldı.");
    if (reg) notes.push(`Tescil okundu (${reg}), ancak konum olmadığı için canlı listede aranmadı.`);
  } else if (!air) notes.push("Canlı uçuş verisine şu an ulaşılamıyor; yalnız fotoğraf analizi gösteriliyor.");
  else {
    out.mode = "full"; out.source = air.source;
    const me = { lat, lon };
    const show = (c) => ({ ...c.aircraft, distanceKm: +c.km.toFixed(1), bearing: Math.round(c.bearing), confidence: c.confidence, reasons: c.reasons });
    // Telefon pusulası manyetik kuzeyi verir; Türkiye'de gerçek kuzeye yaklaşık +6°
    const trueHeading = heading == null ? null : (heading + (lat > 35 && lat < 43 && lon > 25 && lon < 45 ? 6 : 0) + 360) % 360;

    if (reg) { // 1. kural: tescil varsa yalnız o uçak
      let hit = air.list.find((a) => plain(a.registration) === plain(reg));
      if (!hit) {
        const wanted = /^TC[A-Z]{3}$/.test(plain(reg)) ? "TC-" + plain(reg).slice(2) : reg.replace(/\s/g, "");
        const hex = /^[A-Z0-9-]{4,10}$/.test(wanted) ? await getJson("https://api.adsbdb.com/v0/aircraft/" + wanted, { timeout: 5000 })
          .then((j) => String(j.response?.aircraft?.mode_s || "").toLowerCase()).catch(() => "") : "";
        hit = hex ? air.list.find((a) => a.hex === hex) : null;
        if (hit) hit = { ...hit, registration: wanted };
      }
      if (hit) {
        const a = await enrich(hit);
        out.match = "registration";
        out.candidates = [{ ...a, registration: a.registration || reg, distanceKm: +distanceKm(me, a).toFixed(1), confidence: 100, reasons: ["tescil birebir eşleşti"] }];
      } else {
        out.match = "registration_missing";
        notes.push(`Tescil okundu (${reg}), ancak bu uçak canlı ADS-B listesinde görünmüyor.`);
      }
    } else { // 2. kural: yön + havayolu/tip + mesafe
      const first = rank(air.list, seen.vision, me, trueHeading);
      const pool = first.filter((c, i) => i < 12 || c.inLine).slice(0, 20);
      const filled = await Promise.all(pool.map((c) => enrich(c.aircraft)));
      const ranked = rank(filled, seen.vision, me, trueHeading);
      out.candidates = ranked.slice(0, 3).map(show);
      const best = ranked[0];
      out.match = !best ? "none" : best.only ? "high" : best.confidence >= 60 ? "likely" : "uncertain";
      if (!best) notes.push("Yakınında şu an havada görünen uçak yok.");
      if (heading != null && best && !ranked.some((c) => c.inLine)) notes.push("Pusulanın gösterdiği yönde uygun uçak görünmüyor.");
    }
    const best = out.candidates[0];
    if (["registration", "high", "likely"].includes(out.match) && best.callsign) out.route = await lookupRoute(best.callsign, best.lat, best.lon).catch(() => null);
  }
  return { status: 200, body: out };
}
module.exports = { identify, geminiKey, MODEL, FALLBACK };
