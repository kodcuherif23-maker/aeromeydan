import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { cut, centroid, eachTriangle, makeGeometry } from "./geometry.js";
import { MAT, materialKey } from "./materials.js";
import { DOORS } from "./parts.js";
import { addLivery, addDoorSeams } from "./livery.js";

const V3 = THREE.Vector3;
const S = (s) => (s > 0 ? "L" : "R"); // burun +Z: sol taraf +X

// Kumanda yüzeyi sınırları (model koordinatı, a = |x|)
const aileronEdge = (a) => -1.44 - (a - 5.86) * 0.343;
const flapEdge = (a) => (a < 2.82 ? -0.2 : -0.33 - (a - 2.82) * 0.339);
const slatEdge = (a) => -2.02 + (9.06 - a) * 0.527 - 0.34;
const kruegerEdge = (a) => 1.65 + (2.42 - a) * 0.693;
const elevatorEdge = (a) => -9.53 - (a - 0.32) * 0.381;
const rudderEdge = (y) => -9.0 - (y + 0.51) * 0.4;

export function createAircraft() {
  const group = new THREE.Group();
  const units = [], byId = new Map();

  // from: montajda geldiği yön, ex: ayrık görünümdeki kayma, parent: birlikte hareket ettiği ana parça
  function unit(id, make) {
    let u = byId.get(id);
    if (u) return u;
    u = { id, type: "fuselage", side: 0, t: 0, d: 1.2, from: new V3(), ex: new V3(), parent: null, ...make(), group: new THREE.Group(), offset: new V3() };
    u.group.name = id;
    group.add(u.group); units.push(u); byId.set(id, u);
    return u;
  }
  const fuselage = () => unit("fuselage", () => ({ type: "fuselage", t: 0.15, from: new V3(0, 0, -16) }));
  const sided = (id, type, sg, o) => unit(id + S(sg), () => ({ type, side: sg, ...o() }));
  const wing = (sg) => sided("wing", "wing", sg, () => ({ t: 0.65, from: new V3(sg * 11, 0, 0), ex: new V3(sg * 2.3, 0, 0) }));
  const control = (type, sg, z, t) => sided(type, type, sg, () => ({ parent: wing(sg), t, d: 0.8, from: new V3(0, 0, z * 3), ex: new V3(0, type === "krueger" ? -0.5 : 0, z) }));
  const winglet = (sg) => sided("winglet", "winglet", sg, () => ({ parent: wing(sg), t: 1.9, from: new V3(sg * 4, 2, 0), ex: new V3(sg * 1.5, 0.8, 0) }));
  const stab = (sg) => sided("stab", "stab", sg, () => ({ t: 2.05, from: new V3(sg * 7, 0, -3), ex: new V3(sg * 2, 0.4, -1.5) }));
  const elevator = (sg) => sided("elevator", "elevator", sg, () => ({ parent: stab(sg), t: 2.65, d: 0.7, from: new V3(0, 0, -3), ex: new V3(0, 0, -1) }));
  const fin = () => unit("fin", () => ({ type: "fin", t: 2.35, from: new V3(0, 8, -2), ex: new V3(0, 2.3, -1) }));
  const rudder = () => unit("rudder", () => ({ type: "rudder", parent: fin(), t: 2.85, d: 0.7, from: new V3(0, 1, -3), ex: new V3(0, 0, -1.3) }));
  const engine = (sg) => sided("engine", "engine", sg, () => ({ parent: null, t: 1.35, from: new V3(sg * 3, -2, 11), ex: new V3(sg * 1.3, -2, 2.4) }));
  const nacelle = (sg, front) => sided(front ? "nacF" : "nacB", "nacelle", sg, () => ({ parent: engine(sg), t: 1.75, d: 0.9, from: new V3(0, 0, front ? 4 : -2.5), ex: new V3(0, 0, front ? 2.4 : -1.5) }));
  const gear = (w) => unit("gear" + w, () => ({ type: w === "N" ? "gearN" : "gearM", side: w === "L" ? 1 : w === "R" ? -1 : 0, t: 0.95, from: new V3(0, -7, 0), ex: new V3(0, -2.6, 0) }));
  const cockpit = () => unit("cockpit", () => ({ type: "winCockpit", parent: fuselage(), t: 3.0, d: 0.6, from: new V3(0, 2.5, 3), ex: new V3(0, 1, 1) }));
  const cabinWin = (sg) => sided("windows", "winCabin", sg, () => ({ parent: fuselage(), t: 3.1, d: 0.6, from: new V3(sg * 4, 0, 0), ex: new V3(sg * 0.7, 0, 0) }));
  const door = ([id, type, sg]) => unit("door" + id, () => ({ type, side: sg, parent: fuselage(), t: 3.2, d: 0.6, from: new V3(sg * 3, 0, 0), ex: new V3(sg * 1.35, type === "doorExit" ? 0.9 : type === "doorCargo" ? -0.6 : 0, 0) }));

  // ---------- Üçgen kovaları: parça + malzeme başına tek mesh ----------
  const buckets = new Map();
  function emit(u, key, poly) {
    const k = u.id + "|" + key;
    let b = buckets.get(k);
    if (!b) buckets.set(k, (b = { u, key, p: [], n: [], uv: [] }));
    for (let i = 1; i < poly.length - 1; i++)
      for (const v of [poly[0], poly[i], poly[i + 1]]) { b.p.push(v[0], v[1], v[2]); b.n.push(v[3], v[4], v[5]); b.uv.push(v[6], v[7]); }
  }

  function zoneOf(mesh, box) {
    const ctr = box.getCenter(new V3()), size = box.getSize(new V3()), big = Math.max(size.x, size.y, size.z);
    let chain = ""; for (let o = mesh; o; o = o.parent) chain += "/" + o.name;
    const name = mesh.material.name || "";
    if (mesh.name === "model_90") return { zone: "lines", chain };
    if (/^Material\.?021$/.test(name)) return { zone: "cabinWin", chain };
    if (/^Material\.?022$/.test(name)) return { zone: "cockpit", chain };
    if (/model_145|model_149/.test(chain)) return { zone: "winglet", chain };
    if (/model_99|model_100/.test(chain)) return { zone: "fin", chain };
    if (/model_151/.test(chain)) return { zone: "stab", chain };
    if (/model_128|model_133/.test(chain)) return { zone: "wing", chain };
    if (!/group_038|model_7[35]|model_101|Component_?#?1_/.test(chain) && ctr.y < -2.1 && big < 1.1) {
      if (ctr.z > 8.3 && ctr.y < -2.25) return { zone: "gear", gear: "N", chain };
      if (Math.abs(ctr.z) < 0.45 && Math.abs(ctr.x) > 0.9 && Math.abs(ctr.x) < 2.1) return { zone: "gear", gear: S(ctr.x), chain };
    }
    if (Math.abs(ctr.x) > 2.12 && Math.abs(ctr.x) < 3.1 && ctr.z > 0.5 && ctr.z < 3.7 && ctr.y < -1.9 && big < 2.3) return { zone: "engine", chain };
    return { zone: "body", chain };
  }
  // Tüm uçağa yayılan panel çizgilerini konuma göre ilgili parçaya verir
  function lineZone(c) {
    const a = Math.abs(c[0]);
    if (a > 9.2) return "winglet";
    if (c[2] < -7.2 && a > 0.3 && c[1] < 0.2) return "stab";
    if (c[2] < -4.5 && c[1] > -0.55 && a < 0.4) return "fin";
    if (a > 1.1) return "wing";
    return "body";
  }

  function splitZone(zone, polys) {
    const side = (f) => (v) => f(Math.abs(v[0]), v);
    const at = (f) => { polys = cut(polys, f); };
    if (zone === "wing") {
      for (const x of [1.05, 2.45, 2.82, 3.1, 5.86, 7.9, 8.9, 9.2]) at(side((a) => a - x));
      at(side((a, v) => v[2] - aileronEdge(a))); at(side((a, v) => v[2] - flapEdge(a)));
      at(side((a, v) => v[2] - slatEdge(a))); at(side((a, v) => v[2] - kruegerEdge(a)));
    } else if (zone === "stab") {
      at(side((a) => a - 0.32)); at(side((a, v) => v[2] - elevatorEdge(a)));
    } else if (zone === "fin") {
      at((v) => v[2] - rudderEdge(v[1]));
    } else if (zone === "body") {
      for (const [, , , z0, z1, y0, y1] of DOORS) { at((v) => v[2] - z0); at((v) => v[2] - z1); at((v) => v[1] - y0); at((v) => v[1] - y1); }
    }
    return polys;
  }

  function unitFor(zone, c, info) {
    const sg = c[0] > 0 ? 1 : -1, a = Math.abs(c[0]), [, y, z] = c;
    switch (zone) {
      case "winglet": return winglet(sg);
      case "wing":
        if (a > 9.2) return winglet(sg);
        if (a > 5.86 && a < 7.9 && z < aileronEdge(a)) return control("aileron", sg, -1.5, 2.3);
        if (a > 1.05 && a < 5.86 && z < flapEdge(a)) return control("flap", sg, -1.4, 2.15);
        if (a > 3.1 && a < 8.9 && z > slatEdge(a)) return control("slat", sg, 1.1, 2.45);
        if (a > 1.05 && a < 2.45 && z > kruegerEdge(a)) return control("krueger", sg, 1.0, 2.55);
        return wing(sg);
      case "stab": return a > 0.32 && z < elevatorEdge(a) ? elevator(sg) : stab(sg);
      case "fin": return z < rudderEdge(y) && y > -0.55 ? rudder() : fin();
      case "gear": return gear(info.gear);
      case "engine": return info.key === "paint" || info.key === "polished" || info.key === "wing" ? nacelle(sg, z > 2.25) : engine(sg);
      case "cabinWin": return cabinWin(sg);
      case "cockpit": return cockpit();
      default: {
        const d = DOORS.find(([, , s, z0, z1, y0, y1]) => s === sg && a > 0.5 && z > z0 && z < z1 && y > y0 && y < y1);
        return d ? door(d) : fuselage();
      }
    }
  }

  function addCompressor() { // kaporta açılınca görünen motor çekirdeği (şematik)
    for (const sg of [1, -1]) {
      const metal = [], hot = [];
      const axial = (r0, r1, len, z) => { const g = new THREE.CylinderGeometry(r0, r1, len, 36); g.rotateX(Math.PI / 2); g.translate(sg * 2.82, -2.52, z); return g; };
      for (let i = 0; i < 9; i++) metal.push(axial(0.33 - i * 0.012, 0.33 - i * 0.012, 0.028, 2.55 - i * 0.075));
      metal.push(axial(0.21, 0.26, 0.75, 2.2));
      hot.push(axial(0.36, 0.3, 0.32, 1.7));
      for (let i = 0; i < 4; i++) hot.push(axial(0.31 + i * 0.015, 0.31 + i * 0.015, 0.035, 1.48 - i * 0.07));
      for (const [list, key] of [[metal, "metal"], [hot, "hot"]]) addMesh(engine(sg), mergeGeometries(list), MAT[key]);
    }
  }
  function addMesh(u, geo, mat, cast = true) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast; m.receiveShadow = true;
    m.userData = { unit: u, base: mat };
    u.group.add(m);
    return m;
  }

  function build(root) {
    root.updateMatrixWorld(true);
    const size = new THREE.Box3().setFromObject(root).getSize(new V3());
    root.scale.multiplyScalar(22 / Math.max(size.x, size.y, size.z));
    root.updateMatrixWorld(true);
    root.position.sub(new THREE.Box3().setFromObject(root).getCenter(new V3()));
    root.updateMatrixWorld(true);

    const shellP = [];
    root.traverse((o) => {
      if (!o.isMesh) return;
      const info = zoneOf(o, new THREE.Box3().setFromObject(o));
      info.key = materialKey(o.material.name || "", info.zone === "gear" || info.zone === "engine");
      const isShell = /model_96|model_97|Component_?#?20/.test(info.chain) && !/model_9[89]|model_100/.test(info.chain);
      eachTriangle(o.geometry, o.matrixWorld, (tri) => {
        if (isShell) for (const v of tri) shellP.push(v[0], v[1], v[2]);
        let polys = [tri];
        if (info.zone === "lines" || info.zone === "cabinWin") polys = cut(polys, (v) => v[0]);
        if (info.zone === "engine") polys = cut(polys, (v) => v[2] - 2.25);
        if (info.zone === "lines") {
          for (const z of ["wing", "stab", "fin", "body"]) polys = splitZone(z, polys);
        } else polys = splitZone(info.zone, polys);
        for (const p of polys) {
          const c = centroid(p), zone = info.zone === "lines" ? lineZone(c) : info.zone;
          emit(unitFor(zone, c, info), info.key, p);
        }
      });
    });
    const shell = new THREE.Mesh(makeGeometry(shellP), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const finMeshes = [...buckets.values()].filter((b) => b.u.id === "fin").map((b) => new THREE.Mesh(makeGeometry(b.p), shell.material));
    addLivery({ shell, finMeshes, emit, fuselage: fuselage(), fin: fin() });
    addDoorSeams({ shell, door, addMesh });
    addCompressor();
    for (const b of buckets.values()) addMesh(b.u, makeGeometry(b.p, b.n, b.uv), MAT[b.key], b.key !== "lens" && !b.key.startsWith("decal"));
  }

  // 20 sn hiç veri gelmezse vazgeç; toplam süre sınırı yok (yavaş bağlantı ilerlediği sürece bekler)
  async function load(url, onProgress) {
    const control = new AbortController();
    let timer;
    const arm = () => { clearTimeout(timer); timer = setTimeout(() => control.abort(), 20000); };
    try {
      arm();
      const res = await fetch(url, { signal: control.signal });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const total = Number(res.headers.get("x-file-size")) || 0;
      const reader = res.body.getReader(), chunks = [];
      let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        arm(); chunks.push(value); got += value.length;
        onProgress?.(got, total);
      }
      clearTimeout(timer);
      const buffer = await new Blob(chunks).arrayBuffer();
      const gltf = await new GLTFLoader().parseAsync(buffer, url.slice(0, url.lastIndexOf("/") + 1));
      build(gltf.scene);
    } catch (e) {
      throw control.signal.aborted ? new Error("zaman aşımı") : e;
    } finally { clearTimeout(timer); }
  }
  return { group, units, byId, load };
}
