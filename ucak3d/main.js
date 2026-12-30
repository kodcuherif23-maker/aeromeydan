import * as THREE from "three";
import { createStage } from "./stage.js";
import { createAircraft } from "./model.js";
import { createCameraRig, easeOutExpo } from "./camera.js";
import { createAudio } from "./audio.js";
import { createUI } from "./ui.js";
import { highlightOf } from "./materials.js";
import { PARTS } from "./parts.js";

window.amViewerStarted = true;

const V3 = THREE.Vector3;
const MODEL_URL = "./models/b737-800.glb";

const stage = createStage();
const { renderer, scene, camera, controls } = stage;
const plane = createAircraft();
scene.add(plane.group);
const rig = createCameraRig(camera, controls);
const audio = createAudio();
const ui = createUI({ units: plane.units });

let ready = false, time = 0, assembling = false, explode = 0, explodeTarget = 0, selected = null;
const INTRO_END = 4.0;

const homeDir = new V3(0.72, 0.3, 0.64).normalize();
const fitDistance = (radius) => {
  const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  return radius / (half * Math.min(camera.aspect, 1.25));
};
const homeView = () => ({ target: new V3(0, explodeTarget ? 0 : -0.7, 0), dist: fitDistance(explodeTarget ? 16.5 : 11.8) });

function goHome(dir, duration) {
  const h = homeView();
  rig.flyTo(h.target, dir || camera.position.clone().sub(controls.target), h.dist, duration);
}

// Parçaların konumu: montaj kayması + ayrık görünüm kayması + ana parçanınki
function pose() {
  const e = explode * explode * (3 - 2 * explode);
  const done = new Set();
  const place = (u) => {
    if (done.has(u)) return u.offset;
    done.add(u);
    const k = assembling ? Math.min(Math.max((time - u.t) / u.d, 0), 1) : 1;
    u.offset.copy(u.from).multiplyScalar(1 - easeOutExpo(k)).addScaledVector(u.ex, e);
    if (u.parent) u.offset.add(place(u.parent));
    u.group.position.copy(u.offset);
    u.group.visible = !assembling || time >= u.t;
    return u.offset;
  };
  plane.units.forEach(place);
  plane.group.position.y = e * 2.6; // ayrık iniş takımları zemine girmesin
  renderer.shadowMap.needsUpdate = true;
}

function select(unit) {
  if (selected) selected.group.children.forEach((m) => { m.material = m.userData.base; });
  selected = unit;
  if (!unit) { ui.hideCard(); return; }
  unit.group.children.forEach((m) => { if (!m.userData.base.map) m.material = highlightOf(m.userData.base); });
  ui.showCard(PARTS[unit.type]);
}

function focus(unit) {
  if (assembling) return;
  select(unit);
  audio.click(); audio.whoosh();
  plane.group.updateMatrixWorld(true);
  const sphere = new THREE.Box3().setFromObject(unit.group).getBoundingSphere(new THREE.Sphere());
  const view = new V3(...PARTS[unit.type].view);
  const sg = unit.side || (camera.position.x >= 0 ? 1 : -1);
  view.x *= sg;
  rig.flyTo(sphere.center, view, Math.max(fitDistance(sphere.radius) * 1.15, 5));
}

function clearSelection() {
  select(null);
  audio.whoosh();
  goHome();
}

function startAssembly() {
  select(null);
  assembling = true; time = 0; explode = explodeTarget = 0;
  plane.units.forEach((u) => { u.snapped = false; });
  controls.enabled = false;
  const h = homeView();
  controls.target.copy(h.target);
  camera.position.copy(h.target).addScaledVector(new V3(1, 0.62, -0.15).normalize(), h.dist * 1.3);
  camera.lookAt(controls.target);
  rig.flyTo(h.target, homeDir, h.dist, INTRO_END);
  audio.whoosh();
  ui.setState({ assembling, exploded: false, sound: audio.on });
}
function finishAssembly() {
  assembling = false;
  controls.enabled = true;
  pose();
  ui.setState({ assembling, exploded: !!explodeTarget, sound: audio.on });
}

ui.on({
  explode() {
    if (!ready) return;
    if (assembling) { finishAssembly(); goHome(homeDir, 0.6); audio.click(); return; }
    select(null);
    explodeTarget = explodeTarget ? 0 : 1;
    audio.click(); audio.whoosh();
    goHome();
    ui.setState({ assembling, exploded: !!explodeTarget, sound: audio.on });
  },
  replay() { if (ready) { audio.ensure(); startAssembly(); } },
  sound() { if (audio.toggle()) { audio.ensure(); audio.click(); } ui.setState({ assembling, exploded: !!explodeTarget, sound: audio.on }); },
  close: clearSelection,
  pin: focus
});

// ---------- Seçim: ıskalanan ince parçalar için imleç çevresi de taranır ----------
const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
const RING = [[0, 0]];
for (const r of [5, 11]) for (let i = 0; i < 8; i++) RING.push([Math.cos(i * Math.PI / 4) * r, Math.sin(i * Math.PI / 4) * r]);
const SMALL = /^(flap|slat|krueger|aileron|elevator|rudder|winCabin|winCockpit|doorPax|doorService|doorExit|doorCargo)$/;

function pick(x, y) {
  let fallback = null;
  for (const [dx, dy] of RING) {
    pointer.set(((x + dx) / innerWidth) * 2 - 1, 1 - ((y + dy) / innerHeight) * 2);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObject(plane.group, true)[0];
    if (!hit) continue;
    const u = hit.object.userData.unit;
    if (SMALL.test(u.type)) return u;       // küçük parça yakındaysa öncelik onun
    if (!fallback) fallback = u;
  }
  return fallback;
}

let down = null;
const el = renderer.domElement;
el.addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY]; if (!assembling) rig.cancel(); });
el.addEventListener("wheel", () => { if (!assembling) rig.cancel(); }, { passive: true });
el.addEventListener("pointerup", (e) => {
  if (!ready || assembling || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
  const u = pick(e.clientX, e.clientY);
  if (u) focus(u); else if (selected) clearSelection();
});
// Tarayıcı sesi ilk dokunuşa kadar engelleyebilir
addEventListener("pointerdown", () => audio.ensure(), { capture: true });
addEventListener("keydown", (e) => { if (e.key === "Escape" && selected) clearSelection(); });

// ---------- Döngü ----------
let lw = 0, lh = 0, shift = 0, last = performance.now();
function resize() {
  const w = innerWidth, h = innerHeight;
  if (!w || !h) return false;
  if (w !== lw || h !== lh) {
    const first = !lw;
    lw = w; lh = h;
    camera.aspect = w / h;
    renderer.setSize(w, h);
    camera.updateProjectionMatrix();
    if (!first && !assembling && !selected) goHome(undefined, 0.3);
  }
  return true;
}
function viewOffset(dt) { // kart açıkken uçağı boş alana kaydır
  const goal = selected ? 1 : 0;
  shift += (goal - shift) * Math.min(dt * 8, 1);
  if (shift < 0.001) camera.clearViewOffset();
  else if (lw > 620) camera.setViewOffset(lw, lh, 155 * shift, 0, lw, lh);
  else camera.setViewOffset(lw, lh, 0, lh * 0.27 * shift, lw, lh);
}
function step(dt) {
  if (assembling) {
    time += dt;
    for (const u of plane.units) if (!u.snapped && time >= u.t + u.d * 0.55) { u.snapped = true; audio.snap(); }
    if (time >= INTRO_END) finishAssembly();
    else pose();
  }
  if (explode !== explodeTarget) {
    explode = explodeTarget > explode ? Math.min(explode + dt / 1.1, 1) : Math.max(explode - dt / 1.1, 0);
    pose();
    if (explode === explodeTarget) audio.snap();
  }
  rig.update(dt);
  viewOffset(dt);
  ui.placePins(camera, plane.group, !assembling && !selected, controls.target);
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (!ready || !resize()) return; // sekme gizliyken çizilmez, montaj da beklemede kalır
  step(dt);
  renderer.render(scene, camera);
}

const loader = window.amLoader;
function startModel() {
  loader.show("Model indiriliyor…", 0);
  plane.load(MODEL_URL, (got, total) => {
    const pct = total ? Math.min(100, Math.round(got / total * 100)) : null;
    loader.show(pct === 100 ? "Model hazırlanıyor…" : "Model indiriliyor…", pct, got);
  }).then(() => {
  loader.hide();
  ready = true;
  resize();
  ui.setStatus("Boeing 737-800");
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { startAssembly(); rig.cancel(); finishAssembly(); goHome(homeDir, 0.01); }
  else startAssembly();
  requestAnimationFrame(frame);
}).catch((e) => {
    console.error(e);
    loader.fail(e.message === "zaman aşımı" ? "Bağlantı zaman aşımına uğradı." : "Model yüklenemedi.", startModel);
  });
}
startModel();
