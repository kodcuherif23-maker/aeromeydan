import * as THREE from "three";
import { MAT } from "./materials.js";
import { DOORS } from "./parts.js";

const V3 = THREE.Vector3;
const NAVY = "#0a2463";

function textMaterial(text, width, height) {
  const c = document.createElement("canvas"); c.width = width; c.height = height;
  const x = c.getContext("2d");
  x.font = '800 300px "Avenir Next", "Helvetica Neue", Arial, sans-serif';
  const m = x.measureText(text);
  x.setTransform((width - 28) / m.width, 0, 0, (height - 24) / m.actualBoundingBoxAscent, 14, height - 12);
  x.fillStyle = NAVY; x.fillText(text, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  // Yalnız dış yüzden görünür: içeriden ayna yazı okunmaz
  return new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: 0.42, side: THREE.FrontSide });
}

const rc = new THREE.Raycaster();
const hitX = (mesh, sg, y, z, fallback) => {
  rc.set(new V3(sg * 4, y, z), new V3(-sg, 0, 0));
  const h = rc.intersectObject(mesh)[0];
  return h ? h.point.x : sg * fallback;
};

// right: harflerin ilerleme yönü, up: harflerin üstü. Sol ve sağ için ayrı yüzey üretilir.
function patch(emit, unit, key, NX, NY, sg, point) {
  const grid = [];
  for (let j = 0; j <= NY; j++) {
    const row = [];
    for (let i = 0; i <= NX; i++) row.push([...point(i / NX, j / NY), sg, 0, 0, i / NX, j / NY]);
    grid.push(row);
  }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    emit(unit, key, [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1]]);
    emit(unit, key, [grid[j][i], grid[j + 1][i + 1], grid[j + 1][i]]);
  }
}

export function addLivery({ shell, finMeshes, emit, fuselage, fin }) {
  MAT.decalBody = textMaterial("AEROMEYDAN", 2048, 256);
  MAT.decalFin = textMaterial("KRM", 1024, 384);
  const finTarget = new THREE.Group(); finMeshes.forEach((m) => finTarget.add(m));
  const a = new V3(0, 0.55, -8.5), b = new V3(0, 2.45, -9.66);
  const along = b.clone().sub(a), L = along.length() * 1.06, mid = a.clone().add(b).multiplyScalar(0.5);
  along.normalize();

  for (const sg of [1, -1]) {
    // Gövde: solda burundan kuyruğa, sağda kuyruktan buruna okunur
    patch(emit, fuselage, "decalBody", 40, 6, sg, (s, t) => {
      const y = -2.12 + 0.46 * t, z = 3.75 + 4.1 * (sg > 0 ? 1 - s : s);
      const px = hitX(shell, sg, y, z, 1.04);
      const n = new V3(px, y + 1.66, 0).normalize();
      return [px + n.x * 0.008, y + n.y * 0.008, z];
    });
    // Kuyruk: solda alttan üste, sağda üstten alta okunur; iki yanda da harflerin üstü buruna bakar
    const up = new V3(0, -along.z, along.y), dir = along.clone().multiplyScalar(sg);
    patch(emit, fin, "decalFin", 30, 10, sg, (s, t) => {
      const p = mid.clone().addScaledVector(dir, (s - 0.5) * L).addScaledVector(up, (t - 0.5) * 0.7);
      rc.set(new V3(sg * 3, p.y, p.z), new V3(-sg, 0, 0));
      const h = rc.intersectObject(finTarget, true)[0];
      return [(h ? h.point.x : sg * 0.08) + sg * 0.012, p.y, p.z];
    });
  }
}

// Kapıların çevresine ince fuga çizgisi
export function addDoorSeams({ shell, door, addMesh }) {
  for (const d of DOORS) {
    const [, , sg, z0, z1, y0, y1] = d, pts = [];
    const edge = (za, ya, zb, yb) => {
      for (let i = 0; i < 8; i++) {
        const y = ya + (yb - ya) * i / 8, z = za + (zb - za) * i / 8;
        pts.push(new V3(hitX(shell, sg, y, z, 1) + sg * 0.008, y, z));
      }
    };
    edge(z0, y0, z1, y0); edge(z1, y0, z1, y1); edge(z1, y1, z0, y1); edge(z0, y1, z0, y0);
    const curve = new THREE.CatmullRomCurve3(pts, true, "catmullrom", 0);
    addMesh(door(d), new THREE.TubeGeometry(curve, 160, 0.011, 5, true), MAT.seam, false);
  }
}
