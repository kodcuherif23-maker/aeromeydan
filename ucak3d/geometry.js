import * as THREE from "three";

// Köşe: [x, y, z, nx, ny, nz, u, v]. Çokgenleri f(köşe)=0 doğrusundan temiz keser.
export function cut(polys, f) {
  const out = [];
  for (const p of polys) {
    const a = [], b = [];
    for (let i = 0; i < p.length; i++) {
      const v = p[i], w = p[(i + 1) % p.length], dv = f(v), dw = f(w);
      if (dv >= 0) a.push(v);
      if (dv <= 0) b.push(v);
      if (dv * dw < 0) { const k = dv / (dv - dw), m = v.map((x, j) => x + (w[j] - x) * k); a.push(m); b.push(m); }
    }
    if (a.length > 2) out.push(a);
    if (b.length > 2) out.push(b);
  }
  return out;
}
export const centroid = (p) => {
  const c = [0, 0, 0];
  for (const v of p) for (let j = 0; j < 3; j++) c[j] += v[j] / p.length;
  return c;
};
export function eachTriangle(geo, matrix, fn) {
  const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, I = geo.index;
  const nm = new THREE.Matrix3().getNormalMatrix(matrix), a = new THREE.Vector3(), b = new THREE.Vector3();
  const count = I ? I.count : P.count;
  for (let i = 0; i < count; i += 3) {
    const tri = [];
    for (let j = 0; j < 3; j++) {
      const q = I ? I.getX(i + j) : i + j;
      a.fromBufferAttribute(P, q).applyMatrix4(matrix);
      if (N) b.fromBufferAttribute(N, q).applyMatrix3(nm).normalize(); else b.set(0, 1, 0);
      tri.push([a.x, a.y, a.z, b.x, b.y, b.z, U ? U.getX(q) : 0, U ? U.getY(q) : 0]);
    }
    fn(tri);
  }
}
export function makeGeometry(p, n, uv) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  if (n) g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3));
  if (uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
