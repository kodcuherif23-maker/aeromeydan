import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const GROUND = -3.47;

function gradient(w, h, paint) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  paint(c.getContext("2d"));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createStage() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // yalnız parçalar hareket edince güncellenir
  document.body.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = gradient(4, 512, (g) => {
    const lg = g.createLinearGradient(0, 0, 0, 512);
    lg.addColorStop(0, "#080d16"); lg.addColorStop(1, "#121c2e");
    g.fillStyle = lg; g.fillRect(0, 0, 4, 512);
  });
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 500);
  const key = new THREE.DirectionalLight(0xfffaf4, 2.2);
  key.position.set(6, 30, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 70 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; key.shadow.radius = 6;
  const rim = new THREE.DirectionalLight(0xbfd4ff, 1.0); rim.position.set(-16, 8, -14);
  scene.add(key, rim);

  // Zeminde hafif ışık havuzu + yumuşak temas gölgesi
  const flat = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.y = y; scene.add(m); return m; };
  const radial = (stops) => gradient(256, 256, (g) => {
    const rg = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    stops.forEach(([o, c]) => rg.addColorStop(o, c));
    g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
  });
  const soft = (map) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
  flat(new THREE.PlaneGeometry(54, 54), soft(radial([[0, "rgba(58,82,124,0.5)"], [1, "rgba(58,82,124,0)"]])), GROUND - 0.03).renderOrder = -3;
  flat(new THREE.PlaneGeometry(17, 24), soft(radial([[0, "rgba(0,0,0,0.5)"], [0.6, "rgba(0,0,0,0.22)"], [1, "rgba(0,0,0,0)"]])), GROUND - 0.02).renderOrder = -2;
  const floor = flat(new THREE.PlaneGeometry(120, 120), new THREE.ShadowMaterial({ opacity: 0.3 }), GROUND);
  floor.receiveShadow = true; floor.renderOrder = -1;

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 3.5;
  controls.maxDistance = 140;

  return { renderer, scene, camera, controls };
}
