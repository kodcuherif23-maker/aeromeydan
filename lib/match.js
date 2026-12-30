// ADS-B adaylarını değerlendirir: tescil (tek başına kesin) > pusula yönü > havayolu/tip > mesafe
"use strict";
const D = Math.PI / 180;
function distanceKm(a, b) {
  const h = Math.sin((b.lat - a.lat) * D / 2) ** 2 + Math.cos(a.lat * D) * Math.cos(b.lat * D) * Math.sin((b.lon - a.lon) * D / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
function bearing(a, b) {
  const y = Math.sin((b.lon - a.lon) * D) * Math.cos(b.lat * D);
  const x = Math.cos(a.lat * D) * Math.sin(b.lat * D) - Math.sin(a.lat * D) * Math.cos(b.lat * D) * Math.cos((b.lon - a.lon) * D);
  return (Math.atan2(y, x) / D + 360) % 360;
}
const angleDiff = (heading, brg) => Math.min(Math.abs(heading - brg), 360 - Math.abs(heading - brg));
const plain = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const FAMILIES = [/^B73|^B3[789X]M/, /^A3(18|19|20|21)|^A(19|20|21)N/, /^A33|^A33[89]/, /^A35/, /^B77|^B77[89X]/, /^B78/, /^E[1-2]9|^E7/, /^AT[4-7]/];
const family = (t) => FAMILIES.findIndex((f) => f.test(t));

const IN_LINE = 20;    // derece
const MAX_KM = 40;     // bundan uzaktaki uçak fotoğrafta seçilmez sayılır
// Gözle görülebilir mi: yerde değil, yakın ve ufkun en az 2° üstünde (çok yakındaysa irtifaya bakılmaz)
function visible(a, km) {
  if (km > MAX_KM) return false;
  if (a.altFt == null) return km <= 15;
  return km <= 8 || Math.atan2(a.altFt * 0.3048, km * 1000) / D >= 2;
}

function score(a, v, me, heading) {
  const km = distanceKm(me, a), brg = bearing(me, a), reasons = [];
  let points = 0, identity = 0, conflict = false;
  if (v?.airlineIcao?.length === 3) {
    if (a.callsign.startsWith(v.airlineIcao) || a.operator === v.airlineIcao) { points += 30; identity++; reasons.push("havayolu eşleşti"); }
    else if (/^[A-Z]{3}\d/.test(a.callsign) || a.operator) conflict = true;
  }
  if (v?.type && a.type) {
    if (a.type === v.type) { points += 25; identity++; reasons.push("tip eşleşti"); }
    else if (family(a.type) >= 0 && family(a.type) === family(v.type)) { points += 12; reasons.push("aynı tip ailesi"); }
    else { points -= 15; conflict = true; }
  }
  let diff = null, inLine = false;
  if (heading != null) {
    diff = angleDiff(heading, brg);
    inLine = diff <= IN_LINE && visible(a, km);
    if (inLine) { points += 25 * (1 - diff / (IN_LINE * 2)); reasons.push(`pusula yönünde (${Math.round(diff)}° fark)`); }
  }
  points += 15 * Math.max(0, 1 - km / MAX_KM);
  return { aircraft: a, km, bearing: brg, diff, inLine, conflict, identity, reasons, points: Math.max(points, 1) };
}

// Yüzde bir olasılık değil, eşleşme gücüdür
function rank(list, vision, me, heading) {
  const scored = list.map((a) => score(a, vision, me, heading));
  const lined = scored.filter((c) => c.inLine && !c.conflict); // çelişenler elenir
  // Yön tek uçağa iniyorsa ve fotoğrafla çelişmiyorsa: yüksek güven
  const only = vision && lined.length === 1 ? lined[0] : null;
  scored.sort((x, y) => y.points - x.points);
  const valued = scored.map((c, i) => {
    if (c === only) return { ...c, confidence: Math.min(96, 90 + 3 * c.identity), only: true };
    const rival = scored[i === 0 ? 1 : 0]?.points || 0;
    let value = Math.min(85, c.points) * Math.min(1, (c.points / (c.points + rival)) * 1.6);
    if (c.identity === 0) value = Math.min(value, c.inLine ? 45 : 30); // yalnız konumla emin olunamaz
    if (heading != null && !c.inLine) value = Math.min(value, 55);     // bakılan yönde değil
    if (vision) value *= 0.6 + 0.4 * vision.confidence;
    else value = Math.min(value, 55);
    if (c.conflict) value = Math.min(value, 40);
    return { ...c, confidence: Math.max(1, Math.round(value)) };
  });
  return valued.sort((x, y) => (y.only === true) - (x.only === true) || y.confidence - x.confidence || y.points - x.points);
}
module.exports = { rank, distanceKm, bearing, angleDiff, plain };
