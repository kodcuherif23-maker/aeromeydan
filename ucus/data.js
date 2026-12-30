// Veri katmanı: kendi sunucumuz üzerinden adsb.lol, METAR ve havalimanı listesi
const AIRLINES = { THY: "Turkish Airlines", PGT: "Pegasus", SXS: "SunExpress", TKJ: "AJet", CAI: "Corendon", FHY: "Freebird", MGH: "Mavi Gök",
  DLH: "Lufthansa", BAW: "British Airways", AFR: "Air France", KLM: "KLM", UAE: "Emirates", QTR: "Qatar Airways", ETD: "Etihad", WZZ: "Wizz Air",
  RYR: "Ryanair", EZY: "easyJet", AFL: "Aeroflot", UZB: "Uzbekistan Airways", MSR: "EgyptAir", SVA: "Saudia", THA: "Thai", SIA: "Singapore Airlines",
  ELY: "El Al", AZG: "Silk Way West", GEC: "Lufthansa Cargo", FDX: "FedEx", UPS: "UPS", AUA: "Austrian", SWR: "Swiss", LOT: "LOT", AEE: "Aegean", IRA: "Iran Air", IRM: "Mahan Air", FDB: "flydubai", ABY: "Air Arabia", KAC: "Kuwait Airways", RJA: "Royal Jordanian", MEA: "MEA", AHY: "Azerbaijan Airlines" };

export function toFlight(a) {
  const num = (v) => (typeof v === "number" ? v : null);
  const callsign = (a.flight || "").trim();
  return {
    id: a.hex, callsign, name: callsign || a.r || String(a.hex || "").toUpperCase(),
    airline: /^[A-Z]{3}\d/.test(callsign) ? AIRLINES[callsign.slice(0, 3)] || "" : "",
    type: a.t || "", desc: a.desc || "", reg: a.r || "", hex: String(a.hex || "").toUpperCase(),
    lat: a.lat, lon: a.lon, ground: a.alt_baro === "ground",
    alt: num(a.alt_baro), gs: num(a.gs), track: num(a.track) ?? num(a.true_heading) ?? 0,
    rate: num(a.baro_rate) ?? num(a.geom_rate), squawk: a.squawk || "", age: num(a.seen_pos) || 0
  };
}
async function json(url, options) {
  const r = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(12000), ...options });
  if (!r.ok) throw Object.assign(new Error("http"), { status: r.status });
  return r.json();
}
export const getFlights = async (c, nm) => {
  const j = await json(`api/radar?lat=${c.lat.toFixed(3)}&lon=${c.lon.toFixed(3)}&r=${nm}`);
  return { time: j.time || Date.now(), sources: j.sources || [], list: (j.ac || []).filter((a) => a.lat != null && a.lon != null).map(toFlight) };
};
export const getMetar = (icao) => json(`api/metar?ids=${encodeURIComponent(icao)}`);
export const getAirports = () => json("api/airports");

const routes = new Map();
export async function getRoute(f) {
  if (!f.callsign) return null;
  if (routes.has(f.callsign)) return routes.get(f.callsign);
  const j = await json(`api/route?callsign=${encodeURIComponent(f.callsign)}&lat=${f.lat.toFixed(3)}&lon=${f.lon.toFixed(3)}`);
  routes.set(f.callsign, j.route);
  return j.route;
}
