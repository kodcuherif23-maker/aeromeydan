import * as THREE from "three";
import { PARTS } from "./parts.js";

const $ = (id) => document.getElementById(id);
// Her tip için bir iğne; sağ/sol parçalarda kameraya yakın taraftaki gösterilir
const PINNED = ["winCockpit", "gearN", "doorPax", "winCabin", "engine", "gearM", "slat", "wing", "flap", "aileron", "winglet", "stab", "elevator", "fin", "rudder", "doorExit", "doorCargo"];

export function createUI({ units }) {
  const handlers = {};
  const layer = $("pins");
  let pinsOn = true, pins = null;

  // ATA sekmesi yalnız site içinden açılabilir
  let host = null;
  try { if (parent !== window && parent.document.getElementById("ataSearch")) host = parent.document; } catch { host = null; }
  $("cardLink").hidden = !host;
  $("cardLink").onclick = () => {
    host.querySelector('.hcard[data-tab="ata"]')?.click();
    const search = host.getElementById("ataSearch");
    search.value = $("cardLink").dataset.code;
    search.dispatchEvent(new Event("input", { bubbles: true }));
  };
  $("explodeBtn").onclick = () => handlers.explode();
  $("replayBtn").onclick = () => handlers.replay();
  $("soundBtn").onclick = () => handlers.sound();
  $("cardClose").onclick = () => handlers.close();
  $("pinBtn").onclick = () => { pinsOn = !pinsOn; $("pinBtn").setAttribute("aria-pressed", pinsOn); $("pinBtn").style.opacity = pinsOn ? 1 : 0.55; };

  // İğne çıpası: parçanın köşelerinden, ortalamaya en yakın ve en üstte/dışta olanı
  function anchorOf(u) {
    const all = [];
    for (const m of u.group.children) {
      const P = m.geometry.attributes.position;
      for (let i = 0; i < P.count; i += 3) all.push(new THREE.Vector3().fromBufferAttribute(P, i));
    }
    const mid = all.reduce((a, v) => a.add(v), new THREE.Vector3()).divideScalar(all.length || 1);
    let best = all[0], score = Infinity;
    for (const v of all) { const d = v.distanceToSquared(mid); if (d < score) { score = d; best = v; } }
    return best;
  }
  function makePins() {
    pins = PINNED.map((type) => {
      const list = units.filter((u) => u.type === type).map((u) => ({ u, a: anchorOf(u) }));
      const b = document.createElement("button");
      b.className = "pin"; b.type = "button"; b.setAttribute("aria-label", PARTS[type].title);
      const label = document.createElement("span"); label.textContent = PARTS[type].title; b.append(label);
      layer.append(b);
      const pin = { b, list, current: null };
      b.onclick = () => pin.current && handlers.pin(pin.current);
      return pin;
    }).filter((p) => p.list.length);
  }

  const v = new THREE.Vector3(), best = new THREE.Vector3();
  return {
    on: (h) => Object.assign(handlers, h),
    setStatus: (s) => { $("status").textContent = s; },
    setState({ assembling, exploded, sound }) {
      $("explodeBtn").textContent = assembling ? "Atla" : exploded ? "Birleşik görünüm" : "Ayrık görünüm";
      $("replayBtn").hidden = assembling;
      $("soundBtn").textContent = sound ? "Ses açık" : "Ses kapalı";
      $("soundBtn").setAttribute("aria-pressed", sound);
    },
    showCard(p) {
      $("cardAta").textContent = p.ata; $("cardTitle").textContent = p.title; $("cardText").replaceChildren(...p.items.flatMap(([label, text]) => {
        const dt = document.createElement("dt"), dd = document.createElement("dd");
        dt.textContent = label; dd.textContent = text;
        return [dt, dd];
      }));
      $("card").scrollTop = 0;
      $("cardLink").dataset.code = p.code; $("card").hidden = false;
    },
    hideCard: () => { $("card").hidden = true; },
    placePins(camera, root, visible, target) {
      layer.hidden = !(visible && pinsOn);
      if (layer.hidden) return;
      if (!pins) makePins();
      // Uzaktan bakışta göster; yakınlaşınca ekranı kalabalıklaştırmasın
      for (const pin of pins) {
        let dist = Infinity;
        for (const item of pin.list) {
          v.copy(item.a).add(item.u.group.position).add(root.position);
          const d = v.distanceToSquared(camera.position);
          if (d < dist) { dist = d; best.copy(v); pin.current = item.u; }
        }
        best.project(camera);
        const off = best.z > 1 || Math.abs(best.x) > 0.98 || Math.abs(best.y) > 0.98;
        pin.b.hidden = off;
        if (!off) pin.b.style.transform = `translate(${(best.x + 1) * innerWidth / 2}px, ${(1 - best.y) * innerHeight / 2}px)`;
      }
    }
  };
}
