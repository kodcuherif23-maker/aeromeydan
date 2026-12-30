// Harita görünümü (Leaflet + OpenStreetMap)
import { PLANE, colorOf, sizeOf } from "./icons.js";

export function createMapView(el, onSelect) {
  const L = window.L;
  const map = L.map(el, { zoomControl: false, attributionControl: true }).setView([41, 29], 9);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 17, referrerPolicy: "origin", attribution: "© OpenStreetMap" }).addTo(map);
  L.control.zoom({ position: "bottomright" }).addTo(map);
  const marks = new Map();
  const me = L.circleMarker([0, 0], { radius: 7, color: "#fff", weight: 2, fillColor: "#22c55e", fillOpacity: 1 }).addTo(map);
  let apMarks = [];

  const icon = (f, sel) => {
    const s = Math.round(26 * sizeOf(f.type));
    return L.divIcon({
      className: "fr-plane" + (sel ? " sel" : ""), iconSize: [s, s],
      html: `<svg viewBox="0 0 24 24" width="${s}" height="${s}" style="transform:rotate(${f.track}deg)"><path d="${PLANE}" fill="${sel ? "#fff" : colorOf(f)}" stroke="#04101c" stroke-width="1"/></svg>`
    });
  };
  return {
    me(c) { me.setLatLng([c.lat, c.lon]); },
    center(c, km) {
      me.setLatLng([c.lat, c.lon]);
      const d = km / 111;
      map.fitBounds([[c.lat - d * 0.75, c.lon - d], [c.lat + d * 0.75, c.lon + d]], { animate: false });
    },
    airports(list, selected, onPick) {
      apMarks.forEach((m) => m.remove());
      apMarks = list.map((a) => L.marker([a.lat, a.lon], {
        icon: L.divIcon({ className: "fr-ap" + (a.icao === selected?.icao ? " on" : ""), iconSize: [46, 18], html: a.icao }), title: a.name
      }).on("click", () => onPick(a)).addTo(map));
    },
    draw(list, selected) {
      const seen = new Set();
      for (const f of list) {
        seen.add(f.id);
        const key = `${Math.round(f.track / 3)}|${colorOf(f)}|${f.id === selected}|${f.type}`;
        let m = marks.get(f.id);
        if (!m) {
          m = { key, marker: L.marker([f.now.lat, f.now.lon], { icon: icon(f, f.id === selected), title: f.name, keyboard: true }).addTo(map) };
          m.marker.on("click", () => onSelect(f.id));
          marks.set(f.id, m);
        } else {
          m.marker.setLatLng([f.now.lat, f.now.lon]);
          if (m.key !== key) { m.marker.setIcon(icon(f, f.id === selected)); m.key = key; }
        }
      }
      for (const [id, m] of marks) if (!seen.has(id)) { m.marker.remove(); marks.delete(id); }
    },
    pan(f) { map.panTo([f.now.lat, f.now.lon]); },
    resize() { map.invalidateSize(); }
  };
}
