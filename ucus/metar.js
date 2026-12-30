// METAR'ı Türkçe satırlara çevirir
const CATEGORY = { VFR: ["VFR", "#22c55e"], MVFR: ["MVFR", "#38bdf8"], IFR: ["IFR", "#f87171"], LIFR: ["LIFR", "#e879f9"] };
const COVER = { FEW: "Az", SCT: "Parçalı", BKN: "Çok bulutlu", OVC: "Kapalı", VV: "Dikey görüş" };

export function decodeMetar(m) {
  const rows = [], raw = m.rawOb || "";
  if (m.wspd != null) rows.push(["Rüzgâr", m.wspd === 0 ? "Sakin" : `${m.wdir === "VRB" ? "Değişken" : String(m.wdir).padStart(3, "0") + "°"} ${m.wspd} kt${m.wgst ? ", hamle " + m.wgst + " kt" : ""}`]);
  const vis = raw.match(/\s(CAVOK|\d{4})(?=\s|$)/);
  if (vis) rows.push(["Görüş", vis[1] === "CAVOK" ? "CAVOK" : vis[1] === "9999" ? "10 km ve üzeri" : Number(vis[1]) + " m"]);
  else if (m.visib != null) rows.push(["Görüş", m.visib + " SM"]);
  const clouds = (m.clouds || []).filter((c) => COVER[c.cover]);
  if (clouds.length) rows.push(["Bulut", clouds.map((c) => `${COVER[c.cover]} ${c.base ?? "?"} ft`).join(", ")]);
  if (m.temp != null) rows.push(["Sıcaklık / çiy", `${Math.round(m.temp)}° / ${m.dewp == null ? "?" : Math.round(m.dewp) + "°"}`]);
  if (m.altim != null) rows.push(["QNH", Math.round(m.altim) + " hPa"]);
  const [label, color] = CATEGORY[m.fltCat || m.fltcat] || ["", ""];
  return { rows, label, color, raw, time: m.obsTime ? new Date(m.obsTime * 1000) : null };
}
