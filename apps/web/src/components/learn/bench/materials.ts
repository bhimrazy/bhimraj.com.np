import * as THREE from "three";

type P = THREE.MeshStandardMaterialParameters;
const cache = new Map<string, THREE.Material>();
/** Materials used by many parts, kept from one step, and one bench, to the next. */
export const shared = new Set<THREE.Material>();
const mk = (key: string, p: P) => {
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial(p);
    cache.set(key, m);
    shared.add(m);
  }
  return m as THREE.MeshStandardMaterial;
};

export const M = {
  tin: () => mk("tin", { color: 0xd6d8da, metalness: 1, roughness: 0.28 }),
  steel: () => mk("steel", { color: 0xb9bcc0, metalness: 1, roughness: 0.34 }),
  brass: () => mk("brass", { color: 0xd9b25a, metalness: 1, roughness: 0.3 }),
  gold: () => mk("gold", { color: 0xf2cd76, metalness: 1, roughness: 0.25 }),
  black: () => mk("black", { color: 0x232326, roughness: 0.5 }),
  epoxy: () => mk("epoxy", { color: 0x26262a, roughness: 0.66 }),
  rubber: () => mk("rubber", { color: 0x232326, roughness: 0.86 }),
  yellow: () => mk("yellow", { color: 0xf0a800, roughness: 0.42 }),
  white: () => mk("white", { color: 0xf1efe9, roughness: 0.5 }),
  termBlue: () => mk("termBlue", { color: 0x1f66c4, roughness: 0.45 }),
  heatsink: () =>
    mk("heatsink", { color: 0x3a3c41, metalness: 0.7, roughness: 0.42 }),
  acrylic: () =>
    mk("acrylic", {
      color: 0xdfeef2,
      roughness: 0.06,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    }),
  acrylicEdge: () =>
    mk("acrylicEdge", {
      color: 0xbfe0e6,
      roughness: 0.2,
      transparent: true,
      opacity: 0.62,
    }),
  plastic: (hex: number, rough = 0.45) =>
    mk(`pl${hex}-${rough}`, { color: hex, roughness: rough }),
  gloss: (hex: number) => mk(`gl${hex}`, { color: hex, roughness: 0.34 }),
  metal: (hex: number, rough = 0.3) =>
    mk(`me${hex}-${rough}`, { color: hex, metalness: 1, roughness: rough }),
  wire: (hex: number) => mk(`wi${hex}`, { color: hex, roughness: 0.48 }),
};

export function paint(
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D) => void,
  srgb = true,
) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  const c = el.getContext("2d");
  if (c) draw(c);
  const t = new THREE.CanvasTexture(el);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
