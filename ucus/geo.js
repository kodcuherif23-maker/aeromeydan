// Mesafe, yön ve ileri konum hesapları
const R = 6371, D = Math.PI / 180;
export function distanceKm(a, b) {
  const h = Math.sin((b.lat - a.lat) * D / 2) ** 2 + Math.cos(a.lat * D) * Math.cos(b.lat * D) * Math.sin((b.lon - a.lon) * D / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
export function bearing(a, b) {
  const y = Math.sin((b.lon - a.lon) * D) * Math.cos(b.lat * D);
  const x = Math.cos(a.lat * D) * Math.sin(b.lat * D) - Math.sin(a.lat * D) * Math.cos(b.lat * D) * Math.cos((b.lon - a.lon) * D);
  return (Math.atan2(y, x) / D + 360) % 360;
}
export function advance(p, km, deg) {
  return { lat: p.lat + km * Math.cos(deg * D) / 110.57, lon: p.lon + km * Math.sin(deg * D) / (111.32 * Math.cos(p.lat * D)) };
}
export const compass = (deg) => ["K", "KD", "D", "GD", "G", "GB", "B", "KB"][Math.round(deg / 45) % 8];
