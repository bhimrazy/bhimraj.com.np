import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  mergeGeometries,
  toCreasedNormals,
} from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type V3 = [number, number, number];

export function mesh(
  g: THREE.BufferGeometry,
  m: THREE.Material | THREE.Material[],
  at: V3 = [0, 0, 0],
  rot: V3 = [0, 0, 0],
) {
  const o = new THREE.Mesh(g, m);
  o.position.set(...at);
  o.rotation.set(...rot);
  o.castShadow = o.receiveShadow = true;
  return o;
}

export const box = (w: number, h: number, d: number, r = 0.04, seg = 2) =>
  r > 0 && Math.min(w, h, d) > 0.3
    ? new RoundedBoxGeometry(
        w,
        h,
        d,
        seg,
        Math.min(r, w / 2.01, h / 2.01, d / 2.01),
      )
    : new THREE.BoxGeometry(w, h, d);

export const cyl = (r: number, h: number, seg = 32, r2 = r) =>
  new THREE.CylinderGeometry(r2, r, h, seg);

/** Turned shape from [radius, height] pairs, bottom to top. */
export const lathe = (pts: [number, number][], seg = 48, sweep = Math.PI * 2) =>
  new THREE.LatheGeometry(
    pts.map(([r, y]) => new THREE.Vector2(r, y)),
    seg,
    0,
    sweep,
  );

export function tube(
  pts: V3[],
  r = 0.05,
  seg = 24,
  radial = 10,
  tension = 0.5,
) {
  const curve = new THREE.CatmullRomCurve3(
    pts.map((p) => new THREE.Vector3(...p)),
    false,
    "catmullrom",
    tension,
  );
  return new THREE.TubeGeometry(curve, seg, r, radial);
}

/** Round-cornered plate outline, centred, for extrusion. */
export function plate(w: number, d: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -d / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + d - r);
  s.absarc(x + w - r, y + d - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + d);
  s.absarc(x + r, y + d - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

export function hole(s: THREE.Shape, x: number, y: number, r: number) {
  const p = new THREE.Path();
  p.absarc(x, y, r, 0, Math.PI * 2, true);
  s.holes.push(p);
}

export function slot(
  s: THREE.Shape,
  x: number,
  y: number,
  w: number,
  d: number,
) {
  const p = new THREE.Path();
  const r = Math.min(w, d) / 2 - 0.001;
  const [a, b] = [x - w / 2, y - d / 2];
  p.moveTo(a + r, b);
  p.lineTo(a + w - r, b);
  p.absarc(a + w - r, b + r, r, -Math.PI / 2, 0, false);
  p.lineTo(a + w, b + d - r);
  p.absarc(a + w - r, b + d - r, r, 0, Math.PI / 2, false);
  p.lineTo(a + r, b + d);
  p.absarc(a + r, b + d - r, r, Math.PI / 2, Math.PI, false);
  p.lineTo(a, b + r);
  p.absarc(a + r, b + r, r, Math.PI, Math.PI * 1.5, false);
  s.holes.push(p);
}

/** Extrudes a shape upward (y) by `h`. */
export function slab(
  s: THREE.Shape,
  h: number,
  bevel = 0.02,
  curve = 14,
  round = 2,
) {
  // Extrusions come out flat-shaded; smooth everything but real corners.
  const g = toCreasedNormals(
    new THREE.ExtrudeGeometry(s, {
      depth: h - bevel * 2,
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: round,
      curveSegments: curve,
    }),
    0.5,
  );
  g.rotateX(-Math.PI / 2);
  g.translate(0, bevel, 0);
  return g;
}

/**
 * Joins the still meshes of a part that share a material, so a board with
 * sixty pins costs a handful of draw calls. Objects flagged `live` (they
 * turn, light up or get picked) stay separate.
 */
export function weld(root: THREE.Group) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const by = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const gone: THREE.Mesh[] = [];
  const walk = (o: THREE.Object3D) => {
    if (o.userData.live) return;
    if (o instanceof THREE.Mesh && !Array.isArray(o.material)) {
      const g = o.geometry.index
        ? o.geometry.toNonIndexed()
        : o.geometry.clone();
      for (const k of Object.keys(g.attributes))
        if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k);
      g.applyMatrix4(inv.clone().multiply(o.matrixWorld));
      by.set(o.material, [...(by.get(o.material) ?? []), g]);
      gone.push(o);
    }
    for (const ch of o.children) walk(ch);
  };
  for (const ch of root.children) walk(ch);
  for (const o of gone) if (o.children.length === 0) o.removeFromParent();
  for (const [m, list] of by) {
    const o = mesh(mergeGeometries(list), m);
    if (m.transparent) o.castShadow = false;
    root.add(o);
  }
  return root;
}

export const live = <T extends THREE.Object3D>(o: T) => {
  o.userData.live = true;
  return o;
};
