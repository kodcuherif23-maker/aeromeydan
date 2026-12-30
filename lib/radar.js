// Yakındaki uçaklar: birkaç topluluk ADS-B kaynağı birleştirilir (aynı uçak tek kez, en taze konumla).
// UYARI: adsb.fi ve airplanes.live yalnız ticari olmayan kullanım içindir.
// Ücretli sürümden önce FLIGHT_SOURCES=adsb.lol yap ya da izin al.
"use strict";
const SOURCES = {
  "adsb.lol": (lat, lon, nm) => `https://api.adsb.lol/v2/point/${lat}/${lon}/${nm}`,
  "adsb.fi": (lat, lon, nm) => `https://opendata.adsb.fi/api/v2/lat/${lat}/lon/${lon}/dist/${nm}`,
  "airplanes.live": (lat, lon, nm) => `https://api.airplanes.live/v2/point/${lat}/${lon}/${nm}`
};
const wanted = String(process.env.FLIGHT_SOURCES || Object.keys(SOURCES).join(",")).split(",").map((s) => s.trim()).filter((s) => SOURCES[s]);
const enabled = wanted.length ? wanted : ["adsb.lol"];

async function one(name, lat, lon, nm) {
  const r = await fetch(SOURCES[name](lat, lon, nm), { signal: AbortSignal.timeout(7000) });
  if (!r.ok) throw Object.assign(new Error("http"), { status: r.status });
  const j = await r.json();
  return j.ac || j.aircraft || [];
}
const age = (a) => (typeof a.seen_pos === "number" ? a.seen_pos : 999);

function merge(lists) {
  const byHex = new Map();
  for (const a of lists.flat()) {
    if (!a || !a.hex || a.lat == null || a.lon == null) continue;
    const key = String(a.hex).toLowerCase(), old = byHex.get(key);
    if (!old) { byHex.set(key, a); continue; }
    // taze konum esas; eksik alanlar (tip, tescil, çağrı kodu) diğerinden tamamlanır
    const [fresh, other] = age(a) < age(old) ? [a, old] : [old, a];
    byHex.set(key, { ...other, ...Object.fromEntries(Object.entries(fresh).filter(([, v]) => v !== "" && v != null)) });
  }
  return [...byHex.values()];
}

async function fetchAircraft(lat, lon, nm) {
  const results = await Promise.allSettled(enabled.map((n) => one(n, lat, lon, nm)));
  const ok = [], used = [], errors = [];
  results.forEach((r, i) => {
    if (r.status === "fulfilled") { ok.push(r.value); used.push(enabled[i]); }
    else errors.push({ name: enabled[i], status: r.reason.status || r.reason.name });
  });
  for (const e of errors) console.error(`uçuş kaynağı ${e.name}: ${e.status}`);
  if (!ok.length) throw Object.assign(new Error("kaynak"), { status: errors.some((e) => e.status === 429) ? 429 : 502 });
  return { ac: merge(ok), sources: used };
}
module.exports = { fetchAircraft, merge };
