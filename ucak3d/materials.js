import * as THREE from "three";

const side = THREE.DoubleSide;
const std = (o) => new THREE.MeshStandardMaterial({ side, ...o });

export const MAT = {
  paint: new THREE.MeshPhysicalMaterial({ side, color: 0xf3f6fa, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.18 }),
  wing: std({ color: 0xc3c8cf, roughness: 0.45, metalness: 0.12 }),
  metal: std({ color: 0xa8adb4, roughness: 0.36, metalness: 0.85 }),
  polished: std({ color: 0xd9dce0, roughness: 0.18, metalness: 1 }),
  fan: std({ color: 0x777c84, roughness: 0.32, metalness: 0.95 }),
  hot: std({ color: 0x6b6058, roughness: 0.42, metalness: 0.9 }),
  dark: std({ color: 0x1b1d21, roughness: 0.65 }),
  rubber: std({ color: 0x101113, roughness: 0.92 }),
  glass: std({ color: 0x0e1520, roughness: 0.1, metalness: 0, envMapIntensity: 0.6 }),
  lens: std({ color: 0xdfe8f0, roughness: 0.1, transparent: true, opacity: 0.35, depthWrite: false }),
  red: std({ color: 0x8c1612, roughness: 0.35 }),
  seam: std({ color: 0x4a5466, roughness: 0.6 })
};

// GLB malzeme adını kendi malzememize çevirir (emissive değerleri tamamen atılır)
export function materialKey(name, mechanical) {
  if (/^Material\.?(021|022)$/.test(name)) return "glass";
  if (/Translucent_Glass|^\*19|lightwindows/.test(name)) return "lens";
  if (/Chris_Shoe/.test(name)) return "rubber";
  if (/^Material\.?004$/.test(name)) return "polished";
  if (/^Material\.?007$/.test(name)) return "wing";
  if (/^Material\.?(010|002|011|012)$/.test(name)) return "fan";
  if (/^Material\.?(006|008|009)$/.test(name)) return "dark";
  if (/0134_|0133_/.test(name)) return "hot";
  if (/A06|A11|Strobe/.test(name)) return "red";
  if (/^wing1/.test(name)) return "wing";
  if (/LightGray/.test(name) && !mechanical) return "wing";
  if (/LightGray|silver|\*2\.|\*8\.|\*2$|\*8$|fuselaje/.test(name)) return "metal";
  if (/Black|Charcoal|DarkGray|jasd|Color_00[4678]|96,96|\*10/.test(name)) return "dark";
  if (/Material\.?(005|019)$/.test(name)) return "metal";
  return "paint";
}

const highlighted = new Map();
export function highlightOf(mat) {
  let h = highlighted.get(mat);
  if (!h) {
    h = mat.clone();
    h.color.lerp(new THREE.Color(0x1d9bf0), 0.55);
    h.emissive.set(0x0b4f86);
    h.emissiveIntensity = 0.55;
    highlighted.set(mat, h);
  }
  return h;
}
