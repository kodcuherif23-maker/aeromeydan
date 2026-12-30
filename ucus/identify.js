import * as live from "./live.js";
// Fotoğraftan uçak tanıma: seçim, konum, pusula, sonuç kartı
const box = document.getElementById("frIdent");
const $ = (s) => box.querySelector(s);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
let image = "", heading = null, headingAt = 0, busy = false, gallery = false;

function say(text, bad) { const s = $("#idStatus"); s.textContent = text; s.classList.toggle("err", !!bad); }

function cameraHeading(e) {
  if (Math.abs(e.beta || 0) < 45) return (360 - e.alpha) % 360; // telefon yatık: üst kenarın yönü
  const r = Math.PI / 180, a = e.alpha * r, b = e.beta * r, g = (e.gamma || 0) * r;
  const east = -Math.cos(a) * Math.sin(g) - Math.sin(a) * Math.sin(b) * Math.cos(g);
  const north = -Math.sin(a) * Math.sin(g) + Math.cos(a) * Math.sin(b) * Math.cos(g);
  return (Math.atan2(east, north) / r + 360) % 360;
}
async function takeHeading() { // telefonu uçağa doğrultup basılır
  const btn = $("#idHeading");
  try {
    const DO = window.DeviceOrientationEvent;
    if (!DO) throw new Error();
    if (typeof DO.requestPermission === "function" && (await DO.requestPermission()) !== "granted") throw new Error();
    btn.textContent = "Uçağa doğrult…";
    const value = await new Promise((ok, no) => {
      const names = ["deviceorientationabsolute", "deviceorientation"];
      let last = null;
      const on = (e) => {
        if (typeof e.webkitCompassHeading === "number") last = e.webkitCompassHeading;
        else if (e.absolute && e.alpha != null) last = cameraHeading(e);
      };
      names.forEach((n) => addEventListener(n, on));
      setTimeout(() => { names.forEach((n) => removeEventListener(n, on)); last == null ? no(new Error()) : ok(last); }, 2500);
    });
    heading = Math.round(value); headingAt = Date.now();
    btn.textContent = `Yön alındı: ${heading}°`;
  } catch {
    heading = null; btn.textContent = "Pusula kullanılamıyor";
  }
}

async function choose(file, fromGallery) {
  if (!file) return;
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    image = c.toDataURL("image/jpeg", 0.85); // yeniden kodlama EXIF bilgisini (GPS dahil) siler
  } catch { return say("Bu dosya açılamadı. JPEG veya PNG seç.", true); }
  gallery = fromGallery;
  $("#idPreview").src = image; $("#idPreview").hidden = false;
  $("#idLiveWrap").hidden = !gallery; $("#idLive").checked = false;
  $("#idGo").disabled = false; $("#idResult").replaceChildren(); box.classList.remove("has-result");
  say("");
}

async function identify() {
  if (!image || busy) return;
  busy = true; $("#idGo").disabled = true; $("#idResult").replaceChildren();
  const useLive = !gallery || $("#idLive").checked; // eski fotoğraf canlı trafikle eşleşmez
  say(useLive ? "Konum alınıyor…" : "Fotoğraf inceleniyor…");
  const fix = useLive ? await live.current() : null;
  const pos = fix && { lat: fix.lat, lon: fix.lon, accuracy: fix.accuracy };
  say("Fotoğraf inceleniyor…");
  try {
    const fresh = heading != null && Date.now() - headingAt < 120000;
    const r = await fetch("api/flight-identify", {
      method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(100000),
      body: JSON.stringify({ image, ...(pos || {}), heading: pos && fresh ? heading : null })
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error === "limit" ? "Çok sık denendi, bir dakika bekle." : j.error || "Sunucu hatası.");
    say("");
    render(j);
  } catch (e) {
    say(e.name === "TimeoutError" || e instanceof TypeError ? "Sunucuya ulaşılamadı, tekrar dene." : e.message, true);
  }
  busy = false; $("#idGo").disabled = false;
}

function facts(list) {
  const dl = el("dl", "fr-grid");
  for (const [k, v] of list) { const d = el("div"); d.append(el("dt", "", k), el("dd", "", v)); dl.append(d); }
  return dl;
}
const TITLES = { registration: "Net eşleşme (tescil doğrulandı)", high: "Yüksek güvenli eşleşme", likely: "Olası eşleşme",
  registration_missing: "Tescil canlı listede yok", uncertain: "Net eşleşme bulunamadı, yakındaki adaylar" };
function candidate(a) {
  const row = el("div", "id-cand"), who = el("span", "who");
  who.append(el("b", "", a.callsign || a.registration || a.hex.toUpperCase()));
  const sub = [a.type, a.registration].filter(Boolean).join(" · ");
  if (sub) who.append(el("small", "", sub));
  row.append(who, el("span", "id-badge", a.distanceKm + " km"), el("span", "id-badge pct", `%${a.confidence}`));
  return row;
}
function render(j) {
  const out = $("#idResult"), v = j.vision, list = j.candidates || [], parts = [];
  // Belirsizse hiçbir uçak "asıl eşleşme" gibi gösterilmez
  const best = ["registration", "high", "likely"].includes(j.match) ? list[0] : null;
  const others = best ? list.slice(1) : list;
  if (j.mode !== "none") {
    const head = el("div", "fr-head"), title = el("div");
    title.append(el("h3", "", TITLES[j.match] || (v ? "Yalnız fotoğraf analizi" : "Fotoğraf incelenemedi")),
      el("small", "", (j.match === "registration" ? best.owner || best.callsign : v?.airline || best?.owner) || "Havayolu belirlenemedi"));
    head.append(title);
    if (best) { const c = el("span", "fr-cat", j.match === "registration" ? "✓ Tescil" : `%${best.confidence}`); c.style.background = j.match === "likely" ? "#fbbf24" : "#22c55e"; head.append(c); }
    parts.push(head);
    const rows = [["Uçak tipi", best?.type || v?.type || "Belirlenemedi"], ["Tescil", best?.registration || v?.registration || "Okunamadı"]];
    if (best) rows.push(["Callsign", best.callsign || "Yayınlanmıyor"], ["İrtifa", best.altFt == null ? "?" : best.altFt.toLocaleString("tr-TR") + " ft"],
      ["Yer hızı", best.gsKt == null ? "?" : best.gsKt + " kt"], ["Uzaklık", best.distanceKm + " km"]);
    else if (v) rows.push(["Havayolu", v.airline || "Belirlenemedi"], ["Görsel güven", `%${Math.round(v.confidence * 100)}`]);
    parts.push(facts(rows));
    if (best) {
      const route = el("div", "fr-route");
      if (j.route) {
        const end = (a) => { const s = el("div"); s.append(el("b", "", a.iata || a.icao), el("small", "", a.city || a.name)); return s; };
        route.append(end(j.route.from), el("span", "", "→"), end(j.route.to));
      } else route.append(el("small", "", "Rota verisi şu an kapalı"));
      parts.push(route);
      if (best.reasons.length) parts.push(el("small", "", "Dayanak: " + best.reasons.join(", ")));
    }
    if (others.length) {
      if (best) parts.push(el("h4", "", "Diğer adaylar"));
      parts.push(...others.map(candidate));
    }
  }
  for (const n of j.notes || []) parts.push(el("p", "id-note", n));
  parts.push(el("small", "", `Sonuç tahmindir; yüzde, eşleşme gücünü gösterir. Tescili gözle doğrula. Operasyonel amaçla kullanma.`));
  if (j.source) parts.push(el("small", "id-meta", "Uçuş verisi: " + j.source));
  window.amSound?.chime();
  if (j.usage) parts.push(el("p", j.usage.left <= 5 ? "id-note" : "id-meta", j.usage.left ? `Bugün kalan analiz hakkın: ${j.usage.left}/${j.usage.limit}` : "Bugünkü analiz hakkın bitti."));
  out.replaceChildren(...parts);
  box.classList.add("has-result");
  out.scrollIntoView({ block: "start", behavior: "smooth" });
}

$("#idCameraBtn").onclick = () => $("#idCamera").click();
$("#idGalleryBtn").onclick = () => $("#idGallery").click();
$("#idCamera").onchange = (e) => { choose(e.target.files[0], false); e.target.value = ""; };
$("#idGallery").onchange = (e) => { choose(e.target.files[0], true); e.target.value = ""; };
$("#idHeading").onclick = takeHeading;
$("#idGo").onclick = identify;

live.subscribe((fix, problem) => {
  const line = $("#idGps");
  line.textContent = fix ? `📍 Konum canlı · ±${fix.accuracy} m` : problem || "📍 Konum alınıyor…";
  line.classList.toggle("err", !fix && !!problem);
});
// Sekme açıkken takip et; arka plana geçince pili harcama
const tab = document.getElementById("ucus");
const sync = () => (tab.classList.contains("active") && !document.hidden ? live.start() : live.stop());
new MutationObserver(sync).observe(tab, { attributes: true, attributeFilter: ["class"] });
document.addEventListener("visibilitychange", sync);
sync();
