import * as THREE from "three";

// "Jet hızı" geçiş: hedef etrafında küresel hareket, easeOutExpo frenleme
export const easeOutExpo = (k) => (k >= 1 ? 1 : 1 - Math.pow(2, -10 * k));

export function createCameraRig(camera, controls) {
  let tween = null;
  const from = new THREE.Spherical(), to = new THREE.Spherical(), target0 = new THREE.Vector3(), target1 = new THREE.Vector3(), s = new THREE.Spherical();

  function flyTo(target, dir, dist, duration = 0.95) {
    target0.copy(controls.target);
    from.setFromVector3(camera.position.clone().sub(controls.target));
    target1.copy(target);
    to.setFromVector3(dir.clone().normalize().multiplyScalar(dist));
    let d = to.theta - from.theta;
    d = Math.atan2(Math.sin(d), Math.cos(d)); // kısa yoldan dön
    to.theta = from.theta + d;
    tween = { t: 0, duration };
  }
  function update(dt) {
    if (!tween) { controls.update(); return; }
    tween.t += dt;
    const k = easeOutExpo(Math.min(tween.t / tween.duration, 1));
    controls.target.lerpVectors(target0, target1, k);
    s.set(from.radius + (to.radius - from.radius) * k, from.phi + (to.phi - from.phi) * k, from.theta + (to.theta - from.theta) * k);
    camera.position.setFromSpherical(s).add(controls.target);
    camera.lookAt(controls.target);
    if (tween.t >= tween.duration) tween = null;
  }
  return { flyTo, update, cancel: () => { tween = null; }, get busy() { return !!tween; } };
}
