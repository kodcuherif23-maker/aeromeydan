import { distanceKm, bearing, advance, compass } from "./geo.js";
import { getFlights, getMetar, getAirports, getRoute } from "./data.js";
import { createMapView } from "./map.js";
import { createScopeView } from "./scope.js";
import { decodeMetar } from "./metar.js";
import { colorOf } from "./icons.js";
import * as live from "./live.js";
import { getSpots, addSpot, removeSpot } from "./spots.js";

const root = document.getElementById("ucus");
const $ = (s) => root.querySelector(s);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const RADII = { 27: 50, 54: 100, 108: 200 }; // deniz mili → km
const REFRESH = 30000;

const state = { center: null, fromGps: false, nm: 54, sources: [], view: "map", list: [], time: 0, selected: null, airports: [], airport: null, query: "", filter: "", error: "", loading: false, loaded: false };
let map = null, scope = null, timer = 0, raf = 0, lastTick = 0, started = false;

const active = () => root.classList.contains("active") && !document.hidden;
const fmt = (n) => n.toLocaleString("tr-TR");
const altText = (f) => (f.ground ? "Yerde" : f.alt == null ? "?" : fmt(f.alt) + " ft");
const trend = (f) => (f.rate > 250 ? "↑" : f.rate < -250 ? "↓" : "");

function position(f) { // iki güncelleme arasında hız ve yöne göre ilerlet
  if (!f.gs || f.ground) return { lat: f.lat, lon: f.lon };
  const seconds = Math.min((Date.now() - state.time) / 1000 + f.age, 60);
  return advance(f, f.gs * 1.852 * seconds / 3600, f.track);
}

// ---------- Veri ----------
async function refresh() {
  clearTimeout(timer);
  if (!active() || !state.center) return;
  if (state.loading) { timer = setTimeout(refresh, 1000); return; }
  state.loading = true;
  const asked = `${state.center.lat},${state.center.lon},${state.nm}`;
  try {
    const r = await getFlights(state.center, state.nm);
    if (asked === `${state.center.lat},${state.center.lon},${state.nm}`) {
      state.list = r.list; state.sources = r.sources; state.time = r.time; state.error = ""; state.loaded = true;
    }
  } catch (e) {
    state.error = e.status === 429 ? "Veri kaynağının istek sınırı doldu, biraz sonra tekrar denenecek."
      : e.status === 401 ? "Uçuş verisi için giriş yapman gerekiyor." : "Uçuş verisi alınamadı. Sunucuyu ve internet bağlantını kontrol et.";
  }
  state.loading = false;
  render();
  if (asked !== `${state.center.lat},${state.center.lon},${state.nm}`) return refresh();
  timer = setTimeout(refresh, REFRESH);
}

async function setAirport(a) {
  state.airport = a;
  showAirports();
  renderAirport(null, a ? "METAR alınıyor…" : "Yakında havalimanı bulunamadı.");
  if (!a) return;
  try {
    const j = await getMetar(a.icao);
    if (state.airport !== a) return;
    renderAirport(j.metar, j.metar ? "" : "Bu meydan için güncel METAR yok.");
  } catch { if (state.airport === a) renderAirport(null, "METAR alınamadı."); }
}
// Menzildeki büyük ve orta meydanlar: haritada, radarda ve hızlı seçim düğmelerinde
function nearbyAirports() {
  if (!state.center) return [];
  return state.airports.filter((a) => a.type !== "small_airport")
    .map((a) => ({ a, d: distanceKm(state.center, a) })).filter((x) => x.d <= Math.max(RADII[state.nm], 100))
    .sort((x, y) => (x.a.type === "large_airport" ? 0 : 1) - (y.a.type === "large_airport" ? 0 : 1) || x.d - y.d)
    .slice(0, 8).map((x) => x.a);
}
function showAirports() {
  const list = nearbyAirports();
  map?.airports(list, state.airport, setAirport);
  $("#frNear").replaceChildren(...list.map((a) => {
    const b = el("button", "", `${a.icao} · ${a.city.split(/[(,]/)[0].trim() || a.name}`);
    if (a.icao === "LTFJ") b.textContent = "LTFJ · Sabiha Gökçen";
    if (a.icao === "LTFM") b.textContent = "LTFM · İstanbul Havalimanı";
    b.type = "button"; b.setAttribute("aria-pressed", String(a.icao === state.airport?.icao));
    b.onclick = () => setAirport(a);
    return b;
  }));
}
function nearestAirport(c) { // 60 km içinde büyük meydan varsa o, yoksa en yakın
  let near = null, big = null, nd = 1e9, bd = 60;
  for (const a of state.airports) {
    const d = distanceKm(c, a);
    if (d < nd) { nd = d; near = a; }
    if (a.type === "large_airport" && a.icao !== "LTBA" && d < bd) { bd = d; big = a; }
  }
  return big || near;
}
function setCenter(c, fromGps, airport) {
  state.center = c; state.fromGps = fromGps; state.list = []; state.selected = null; state.loaded = false; state.error = "";
  map.center(c, RADII[state.nm]);
  setAirport(airport || nearestAirport(c));
  render(); refresh();
}
// Canlı konum: ilk kayıtta haritayı oraya alır, sonra işareti taşır; 2 km'den fazla gidilince uçuşları yeniler
let follow = true; // kullanıcı başka meydan seçince false; "Konumum" yeniden açar
function onPosition(fix, problem) {
  const note = $("#frNote");
  if (!fix) {
    note.textContent = problem || "Konum alınıyor…";
    if (problem && !state.center) {
      const ist = state.airports.find((a) => a.icao === "LTFM");
      if (ist) { note.textContent = problem + " Şimdilik İstanbul Havalimanı gösteriliyor."; setCenter({ lat: ist.lat, lon: ist.lon }, false, ist); }
    }
    return;
  }
  note.textContent = follow ? `Konum canlı · ±${fix.accuracy} m` : "";
  const here = { lat: fix.lat, lon: fix.lon };
  map.me(here);
  if (!follow) return;
  if (!state.fromGps || !state.center) setCenter(here, true);
  else if (distanceKm(state.center, here) > 2) { state.center = here; map.center(here, RADII[state.nm]); showAirports(); refresh(); }
}
function locate(manual) {
  if (manual) { follow = true; state.fromGps = false; }
  live.start();
  if (manual) live.current().then((fix) => onPosition(fix, fix ? "" : $("#frNote").textContent));
}

// ---------- Çizim ----------
function visibleList() {
  for (const f of state.list) f.now = position(f);
  return state.filter ? state.list.filter((f) => bucket(f) === state.filter) : state.list;
}
// colorOf ile aynı öncelik: acil > yerde > 10.000 ft altı > üstü
function bucket(f) {
  if (["7500", "7600", "7700"].includes(f.squawk)) return "emergency";
  if (f.ground) return "ground";
  return f.alt != null && f.alt < 10000 ? "low" : "high";
}
function drawViews(t) {
  const list = visibleList();
  if (state.view === "radar") scope.draw({ center: state.center, km: RADII[state.nm], list, selected: state.selected, airport: state.airport, airports: nearbyAirports() }, t);
  else if (t - lastTick > 1000) { lastTick = t; map.draw(list, state.selected); }
}
function loop(t) {
  raf = 0;
  if (!active() || !state.center) return;
  drawViews(t);
  raf = requestAnimationFrame(loop);
}
function render() {
  lastTick = 0;
  map?.draw(visibleList(), state.selected);
  renderStatus(); renderList(); renderCard();
}
const alerted = new Set();
function renderStatus() {
  const urgent = state.list.find((x) => ["7500", "7600", "7700"].includes(x.squawk) && !alerted.has(x.id));
  if (urgent && active()) { alerted.add(urgent.id); window.amSound?.chime(); }
  const s = $("#frStatus");
  s.textContent = state.error || (!state.loaded ? "Uçuşlar yükleniyor…"
    : `${state.list.length} uçak · ${RADII[state.nm]} km · ${new Date(state.time).toLocaleTimeString("tr-TR")}${state.sources.length ? " · " + state.sources.join(" + ") : ""}`);
  s.classList.toggle("err", !!state.error);
}
function renderList() {
  const box = $("#frList"), q = state.query.toLocaleUpperCase("tr-TR");
  const rows = visibleList()
    .filter((f) => !q || `${f.name} ${f.type} ${f.reg} ${f.airline}`.toLocaleUpperCase("tr-TR").includes(q))
    .map((f) => ({ f, d: distanceKm(state.center, f) }))
    .sort((a, b) => a.d - b.d).slice(0, 40);
  if (!rows.length) {
    box.replaceChildren(el("p", "fr-empty", state.loaded ? (q || state.filter ? "Aramaya ya da filtreye uyan uçak yok." : "Bu menzilde şu an uçak görünmüyor.") : ""));
    return;
  }
  box.replaceChildren(...rows.map(({ f, d }) => {
    const b = el("button", "fr-row" + (f.id === state.selected ? " sel" : ""));
    b.type = "button"; b.dataset.id = f.id;
    const dot = el("i"); dot.style.background = colorOf(f);
    const who = el("span", "who"); who.append(el("b", "", f.name), el("small", "", [f.airline, f.type].filter(Boolean).join(" · ") || "Tip bilinmiyor"));
    const num = el("span", "num"); num.append(el("b", "", `${altText(f)} ${trend(f)}`), el("small", "", `${f.gs == null ? "?" : Math.round(f.gs)} kt · ${d.toFixed(0)} km`));
    b.append(dot, who, num);
    b.onclick = () => select(f.id, true);
    return b;
  }));
}
function select(id, fromList) {
  state.selected = id;
  const f = state.list.find((x) => x.id === id);
  render();
  if (!f) return;
  f.now = position(f);
  if (fromList) { if (state.view === "map") map.pan(f); $("#frStage").scrollIntoView({ block: "start", behavior: "smooth" }); }
  else $("#frCard").scrollIntoView({ block: "nearest", behavior: "smooth" });
  getRoute(f).then((r) => { if (state.selected === id) { f.route = r; renderCard(); } })
    .catch(() => { if (state.selected === id) { f.route = null; renderCard(); } });
}
function renderCard() {
  const card = $("#frCard"), f = state.list.find((x) => x.id === state.selected);
  card.hidden = !f;
  if (!f) return;
  if (f.route === undefined) f.route = routeCache.get(f.callsign);
  if (f.route !== undefined) routeCache.set(f.callsign, f.route);
  const head = el("div", "fr-head");
  const title = el("div"); title.append(el("h3", "", f.name), el("small", "", [f.airline, f.desc || f.type].filter(Boolean).join(" · ")));
  const close = el("button", "fr-x", "×"); close.type = "button"; close.setAttribute("aria-label", "Kartı kapat");
  close.onclick = () => { state.selected = null; render(); };
  head.append(title, close);

  const route = el("div", "fr-route");
  if (f.route) {
    const end = (a) => { const s = el("div"); s.append(el("b", "", a.iata || a.icao), el("small", "", a.city || a.name || "")); return s; };
    route.append(end(f.route.from), el("span", "", "→"), end(f.route.to));
  } else route.append(el("small", "", !f.callsign || f.route === null ? "Rota bilgisi bulunamadı." : "Rota aranıyor…"));

  const grid = el("dl", "fr-grid");
  const alerts = { 7500: "7500 · Kaçırılma", 7600: "7600 · Telsiz arızası", 7700: "7700 · Acil durum" };
  const facts = [
    ["İrtifa", altText(f)], ["Yer hızı", f.gs == null ? "?" : `${Math.round(f.gs)} kt · ${Math.round(f.gs * 1.852)} km/sa`],
    ["Baş", `${Math.round(f.track)}° ${compass(f.track)}`], ["Dikey hız", f.rate == null ? "?" : `${f.rate > 0 ? "+" : ""}${fmt(f.rate)} ft/dk`],
    ["Tip", f.type || "?"], ["Kuyruk", f.reg || "?"], ["ICAO 24", f.hex], ["Squawk", alerts[f.squawk] || f.squawk || "?"],
    [state.fromGps ? "Sana uzaklık" : "Merkeze uzaklık", `${distanceKm(state.center, f).toFixed(1)} km`],
    ["Bakman gereken yön", `${compass(bearing(state.center, f))} (${Math.round(bearing(state.center, f))}°)`]
  ];
  for (const [k, v] of facts) { const d = el("div"); d.append(el("dt", "", k), el("dd", "", v)); grid.append(d); }

  const spot = el("button", "fr-btn", "Spot defterine ekle"); spot.type = "button";
  spot.onclick = () => {
    window.amSound?.chime();
    addSpot({ call: f.name, type: f.type, reg: f.reg, from: f.route?.from.iata || f.route?.from.icao || "", to: f.route?.to.iata || f.route?.to.icao || "",
      place: state.airport ? `${state.airport.icao} yakını` : "", time: Date.now() });
    spot.textContent = "Deftere eklendi ✓"; spot.disabled = true;
    renderSpots();
  };
  card.replaceChildren(head, route, grid, spot);
}
const routeCache = new Map();

function renderAirport(m, note) {
  const box = $("#frAirport"), a = state.airport;
  const parts = [];
  if (a) {
    const d = state.center ? distanceKm(state.center, a) : 0;
    const head = el("div", "fr-head");
    const t = el("div"); t.append(el("h3", "", `${a.icao} · ${a.name}`), el("small", "", [a.city, d > 0.5 ? d.toFixed(0) + " km" : ""].filter(Boolean).join(" · ")));
    head.append(t);
    if (m) {
      const info = decodeMetar(m);
      if (info.label) { const c = el("span", "fr-cat", info.label); c.style.background = info.color; head.append(c); }
      const dl = el("dl", "fr-grid");
      for (const [k, v] of info.rows) { const r = el("div"); r.append(el("dt", "", k), el("dd", "", v)); dl.append(r); }
      parts.push(head, dl, el("code", "fr-raw", info.raw));
      if (info.time) parts.push(el("small", "", "Gözlem: " + info.time.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) + " · Kaynak: aviationweather.gov"));
    } else parts.push(head);
  }
  if (note) parts.push(el("p", "fr-empty", note));
  box.replaceChildren(...parts);
}
function renderSpots() {
  const spots = getSpots(), box = $("#frSpots");
  $("#frSpotCount").textContent = spots.length ? spots.length + " kayıt" : "";
  if (!spots.length) { box.replaceChildren(el("p", "fr-empty", "Henüz kayıt yok. Bir uçağa dokunup “Spot defterine ekle” de.")); return; }
  box.replaceChildren(...spots.map((s, i) => {
    const row = el("div", "fr-spot"), who = el("span", "who");
    const when = s.time ? new Date(s.time).toLocaleString("tr-TR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
    who.append(el("b", "", s.call || "Uçak"), el("small", "", [s.type, s.reg, s.from || s.to ? `${s.from || "?"} → ${s.to || "?"}` : "", when, s.place].filter(Boolean).join(" · ")));
    const del = el("button", "fr-x", "×"); del.type = "button"; del.setAttribute("aria-label", "Kaydı sil");
    del.onclick = () => { removeSpot(i); renderSpots(); };
    row.append(who, del);
    return row;
  }));
}

// ---------- Kontroller ----------
function setView(view) {
  state.view = view;
  root.querySelectorAll("[data-view]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.view === view));
  $("#frMap").hidden = view !== "map";
  $("#frScope").hidden = view !== "radar";
  if (view === "map") { map.resize(); lastTick = 0; }
}
root.querySelectorAll("[data-view]").forEach((b) => { b.onclick = () => setView(b.dataset.view); });
$("#frRadius").onchange = (e) => {
  state.nm = Number(e.target.value); state.list = []; state.loaded = false;
  if (state.center) { map.center(state.center, RADII[state.nm]); showAirports(); render(); refresh(); }
};
$("#frLocate").onclick = () => locate(true);
$("#frSearch").oninput = (e) => { state.query = e.target.value.trim(); renderList(); };
$("#frFind").oninput = (e) => {
  const q = e.target.value.trim().toLocaleLowerCase("tr-TR"), box = $("#frFound");
  if (q.length < 2) return box.replaceChildren();
  const rank = (a) => (a.icao.toLocaleLowerCase("en") === q ? 0 : a.type === "large_airport" ? 1 : 2);
  const hits = state.airports.filter((a) => `${a.icao} ${a.name} ${a.city}`.toLocaleLowerCase("tr-TR").includes(q) || a.icao.toLocaleLowerCase("en").includes(q))
    .sort((a, b) => rank(a) - rank(b)).slice(0, 6);
  box.replaceChildren(...(hits.length ? hits.map((a) => {
    const b = el("button", "fr-hit", `${a.icao} · ${a.name}${a.city ? " (" + a.city + ")" : ""}`); b.type = "button";
    b.onclick = () => { e.target.value = ""; box.replaceChildren(); $("#frNote").textContent = ""; (follow = false, setCenter({ lat: a.lat, lon: a.lon }, false, a)); $("#frStage").scrollIntoView({ behavior: "smooth" }); };
    return b;
  }) : [el("p", "fr-empty", "Meydan bulunamadı.")]));
};

async function open() {
  if (!active()) return;
  if (!started) {
    started = true;
    map = createMapView($("#frMap"), (id) => select(id));
    scope = createScopeView($("#frScope"), (id) => select(id));
    renderSpots(); renderStatus();
    try { state.airports = await getAirports(); } catch { state.airports = []; }
    live.subscribe(onPosition);
    locate(false);
  }
  map.resize();
  refresh();
  if (!raf) raf = requestAnimationFrame(loop);
}
new MutationObserver(() => {
  if (active()) open(); else { clearTimeout(timer); cancelAnimationFrame(raf); raf = 0; }
}).observe(root, { attributes: true, attributeFilter: ["class"] });
document.addEventListener("visibilitychange", () => { if (active()) open(); else clearTimeout(timer); });
// Konum geldikten sonra çizim döngüsü başlasın
setInterval(() => { if (active() && state.center && !raf) raf = requestAnimationFrame(loop); }, 1000);
open();

for (const b of root.querySelectorAll("[data-filter]")) b.onclick = () => {
  state.filter = state.filter === b.dataset.filter ? "" : b.dataset.filter;
  for (const other of root.querySelectorAll("[data-filter]")) other.setAttribute("aria-pressed", String(other.dataset.filter === state.filter));
  if (scope && state.view === "radar") drawViews(performance.now());
  render();
};
