import * as THREE from "three";
import { cyl, hole, lathe, live, mesh, plate, slab, slot, weld } from "../geo";
import { M } from "../materials";

/** A steel ball in a cup: rolls any way it is pushed. */
export function caster() {
  const g = new THREE.Group();
  g.add(
    mesh(cyl(1.0, 0.16, 36), M.steel(), [0, 1.6, 0]),
    mesh(
      lathe(
        [
          [0.62, 0.62],
          [0.92, 0.7],
          [0.98, 1.0],
          [0.98, 1.55],
        ],
        40,
      ),
      M.steel(),
    ),
  );
  g.add(
    live(
      mesh(
        new THREE.SphereGeometry(0.75, 32, 16),
        M.metal(0xe3e5e8, 0.12),
        [0, 0.75, 0],
      ),
    ),
  );
  return { group: weld(g) };
}

/** Clear acrylic plate with the usual slots and a grid of mounting holes. */
export function chassis() {
  const g = new THREE.Group();
  const s = plate(21, 10.2, 1.6);
  slot(s, -5.2, 3.9, 4.6, 0.55);
  slot(s, -5.2, -3.9, 4.6, 0.55);
  slot(s, 6.6, 0, 0.55, 5.4);
  for (const x of [-9, -7, 2.4, 4.6, 9])
    for (const y of [-3.4, 0, 3.4]) hole(s, x, y, 0.16);
  for (const y of [-4.2, 4.2]) hole(s, 2.6, y, 0.42);
  const top = mesh(slab(s, 0.3, 0.03, 9, 1), [M.acrylic(), M.acrylicEdge()]);
  top.castShadow = true;
  top.renderOrder = 2;
  g.add(live(top));
  return { group: g };
}

/** Brass spacer with a screw on top. */
export function standoff(h: number) {
  const g = new THREE.Group();
  g.add(
    mesh(cyl(0.29, h, 6), M.brass(), [0, h / 2, 0]),
    mesh(cyl(0.27, 0.16, 24), M.steel(), [0, h + 0.38, 0]),
  );
  return { group: weld(g) };
}
