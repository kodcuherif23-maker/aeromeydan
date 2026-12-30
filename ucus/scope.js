// Radar görünümü: ATC tarzı menzil halkaları, tarama çizgisi ve veri etiketleri
import { PLANE, colorOf } from "./icons.js";
import { distanceKm, bearing } from "./geo.js";

export function createScopeView(canvas, onSelect) {
  const g = canvas.getContext("2d"), shape = new Path2D(PLANE);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let hits = [];
  canvas.addEventListener("click", (e) => {
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let best = null, bd = 24;
    for (const h of hits) { const d = Math.hypot(h.x - x, h.y - y); if (d < bd) { bd = d; best = h.id; } }
    if (best) onSelect(best);
  });
  return {
    draw({ center, km, list, selected, airports }, now) {
      const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio, 2);
      if (!w || !h) return;
      if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.fillStyle = "#04101a"; g.fillRect(0, 0, w, h);
      const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 18, k = R / km;
      const at = (p) => { const d = distanceKm(center, p) * k, a = bearing(center, p) * Math.PI / 180; return [cx + d * Math.sin(a), cy - d * Math.cos(a)]; };

      g.strokeStyle = "rgba(74,222,128,0.22)"; g.lineWidth = 1; g.font = "11px ui-monospace, Menlo, monospace";
      g.fillStyle = "rgba(134,239,172,0.7)";
      for (const f of [0.25, 0.5, 0.75, 1]) {
        g.beginPath(); g.arc(cx, cy, R * f, 0, Math.PI * 2); g.stroke();
        g.fillText(Math.round(km * f) + " km", cx + 4, cy - R * f + 13);
      }
      for (let d = 0; d < 360; d += 30) {
        const a = d * Math.PI / 180;
        g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + R * Math.sin(a), cy - R * Math.cos(a)); g.stroke();
        g.textAlign = "center";
        g.fillText(d === 0 ? "K" : d === 90 ? "D" : d === 180 ? "G" : d === 270 ? "B" : String(d).padStart(3, "0"), cx + (R + 10) * Math.sin(a), cy - (R + 10) * Math.cos(a) + 4);
        g.textAlign = "left";
      }
      if (!calm && g.createConicGradient) {
        const a = (now / 4000 % 1) * Math.PI * 2;
        const sweep = g.createConicGradient(a, cx, cy);
        sweep.addColorStop(0, "rgba(74,222,128,0)"); sweep.addColorStop(0.86, "rgba(74,222,128,0)"); sweep.addColorStop(1, "rgba(74,222,128,0.2)");
        g.fillStyle = sweep; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = "#22c55e"; g.beginPath(); g.arc(cx, cy, 4, 0, Math.PI * 2); g.fill();
      for (const ap of airports || []) {
        if (distanceKm(center, ap) > km) continue;
        const [x, y] = at(ap);
        g.strokeStyle = "#f59e0b"; g.strokeRect(x - 5, y - 5, 10, 10);
        g.fillStyle = "#fbbf24"; g.fillText(ap.icao, x + 9, y + 14);
      }
      hits = [];
      const boxes = []; // etiketler üst üste binmesin
      const labelled = list.length <= 14;
      for (const f of list) {
        if (distanceKm(center, f.now) > km) continue;
        const [x, y] = at(f.now), sel = f.id === selected, color = sel ? "#fff" : colorOf(f), a = f.track * Math.PI / 180;
        hits.push({ x, y, id: f.id });
        if (f.gs) { // 1 dakikalık hız vektörü
          const len = f.gs * 1.852 / 60 * k;
          g.strokeStyle = color; g.globalAlpha = 0.55; g.beginPath(); g.moveTo(x, y); g.lineTo(x + len * Math.sin(a), y - len * Math.cos(a)); g.stroke(); g.globalAlpha = 1;
        }
        g.save(); g.translate(x, y); g.rotate(a); g.scale(0.72, 0.72); g.translate(-12, -12); g.fillStyle = color; g.fill(shape); g.restore();
        if (labelled || sel) {
          g.fillStyle = color;
          const info = f.ground ? "YERDE" : `${f.alt == null ? "---" : String(Math.round(f.alt / 100)).padStart(3, "0")} ${f.gs == null ? "" : Math.round(f.gs)}`;
          const width = Math.max(g.measureText(f.name).width, g.measureText(info).width);
          const spots = [[11, -5], [-width - 11, -5], [11, 20], [-width - 11, 20], [11, -28], [-width - 11, -28]];
          const free = ([dx, dy]) => !boxes.some((b) => x + dx < b[0] + b[2] && x + dx + width > b[0] && y + dy - 10 < b[1] + 24 && y + dy + 14 > b[1]);
          const [dx, dy] = spots.find(free) || spots[0];
          boxes.push([x + dx, y + dy - 10, width]);
          g.fillText(f.name, x + dx, y + dy);
          g.fillText(info, x + dx, y + dy + 12);
        }
      }
    }
  };
}
