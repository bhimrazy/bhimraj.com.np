import * as THREE from "three";
import { box, cyl, hole, lathe, live, mesh, plate, slab, weld } from "../geo";
import { M } from "../materials";
import type { Pins } from "./pin";

const { PI } = Math;

/** The yellow "TT" gear motor: 1:48, 70 x 22.5 x 18.8 mm, shaft out both sides. */
export function ttMotor() {
  const g = new THREE.Group();
  const s = plate(4.1, 2.25, 0.42);
  hole(s, -1.55, 0.86, 0.15);
  hole(s, -1.55, -0.86, 0.15);
  const gear = slab(s, 1.88, 0.05);
  gear.rotateX(PI / 2);
  gear.translate(0, 0, -0.94);
  g.add(mesh(gear, M.yellow()));
  // Moulding line, screws and locating stub.
  g.add(mesh(box(4.0, 2.16, 0.025, 0), M.plastic(0xa87c02, 0.6), [0, 0, 0.05]));
  for (const [x, y] of [
    [1.65, 0.8],
    [1.65, -0.8],
    [-0.35, 0.82],
  ]) {
    g.add(mesh(cyl(0.16, 0.05, 20), M.steel(), [x, y, 0.95], [PI / 2, 0, 0]));
    g.add(
      mesh(box(0.2, 0.035, 0.02, 0), M.black(), [x, y, 0.978], [0, 0, 0.6]),
    );
  }
  g.add(mesh(cyl(0.2, 0.24, 20), M.yellow(), [0.1, 0, 0.99], [PI / 2, 0, 0]));
  // Can: 20 mm across with two flats, then the white end cap.
  const can = new THREE.Shape();
  const f = Math.asin(0.75);
  can.absarc(0, 0, 1.0, -f, f, false);
  can.absarc(0, 0, 1.0, PI - f, PI + f, false);
  can.closePath();
  const canG = slab(can, 1.9, 0.05, 28);
  canG.rotateZ(-PI / 2);
  canG.rotateX(PI / 2);
  g.add(mesh(canG, M.steel(), [2.0, 0, 0]));
  g.add(mesh(cyl(0.72, 0.36, 36), M.white(), [4.02, 0, 0], [0, 0, PI / 2]));
  g.add(mesh(cyl(0.2, 0.16, 20), M.steel(), [4.24, 0, 0], [0, 0, PI / 2]));
  for (const y of [-0.42, 0.42])
    g.add(mesh(box(0.26, 0.05, 0.2, 0.01), M.brass(), [4.28, y, 0]));
  // Clear strap that holds the can.
  g.add(
    mesh(box(0.3, 1.62, 2.06, 0.05), M.plastic(0xe8e6df, 0.4), [2.75, 0, 0]),
  );
  const shaft = live(new THREE.Group());
  const sh = plate(0.54, 0.37, 0.12);
  const shg = slab(sh, 3.7, 0.02);
  shg.rotateX(PI / 2);
  shg.translate(0, 0, -1.85);
  shaft.add(mesh(shg, M.white()));
  shaft.position.x = -0.95;
  g.add(shaft);
  const pins: Pins = {
    a: { at: [4.4, 0.42, 0], dir: [1, 0, 0], hold: "tab" },
    b: { at: [4.4, -0.42, 0], dir: [1, 0, 0], hold: "tab" },
  };
  return { group: weld(g), shaft, pins };
}

/** 65 mm wheel: treaded tyre on a yellow five-spoke hub. Axle along z. */
export function wheel() {
  const g = new THREE.Group();
  const w = 1.3;
  const prof: [number, number][] = [
    [2.62, -w],
    [2.95, -w],
    [3.14, -w + 0.1],
    [3.22, -w + 0.32],
    [3.25, -0.4],
    [3.25, 0.4],
    [3.22, w - 0.32],
    [3.14, w - 0.1],
    [2.95, w],
    [2.62, w],
  ];
  g.add(mesh(lathe(prof, 72), M.rubber(), [0, 0, 0], [PI / 2, 0, 0]));
  const lug = box(0.16, 0.12, 1.0, 0);
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * PI * 2;
    for (const z of [-0.62, 0.62]) {
      const o = a + (z > 0 ? PI / 40 : 0);
      g.add(
        mesh(
          lug,
          M.rubber(),
          [Math.cos(o) * 3.23, Math.sin(o) * 3.23, z],
          [0, 0, o + PI / 2],
        ),
      );
    }
  }
  const hub = new THREE.Shape();
  hub.absarc(0, 0, 2.55, 0, PI * 2, false);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2;
    const p = new THREE.Path();
    p.absarc(0, 0, 2.3, a + 0.17, a + PI * 0.4 - 0.17, false);
    p.absarc(0, 0, 0.85, a + PI * 0.4 - 0.32, a + 0.32, true);
    p.closePath();
    hub.holes.push(p);
  }
  const hg = slab(hub, 0.5, 0.04, 20, 1);
  hg.rotateX(PI / 2);
  g.add(mesh(hg, M.yellow(), [0, 0, 0.3]));
  // Rim barrel, closed ring so the tyre's inside never shows.
  g.add(
    mesh(
      lathe(
        [
          [2.5, -1.22],
          [2.72, -1.22],
          [2.72, 1.22],
          [2.5, 1.22],
          [2.5, -1.22],
        ],
        64,
      ),
      M.yellow(),
      [0, 0, 0],
      [PI / 2, 0, 0],
    ),
  );
  // White tape across the tyre, so you can see the wheel turn. Starts at the top.
  const tape = prof.map(([r, z]): [number, number] => [r + 0.13, z * 1.02]);
  g.add(mesh(lathe(tape, 4, 0.2), M.white(), [0, 0, 0], [PI / 2, PI, 0]));
  g.add(mesh(cyl(0.62, 1.5, 32), M.yellow(), [0, 0, 0.1], [PI / 2, 0, 0]));
  g.add(mesh(cyl(0.2, 0.06, 20), M.steel(), [0, 0, 0.87], [PI / 2, 0, 0]));
  return { group: weld(g) };
}

/** Wooden stand that holds a motor up, so its wheel can turn. */
export function cradle() {
  const g = new THREE.Group();
  const wood = M.plastic(0x6b4a2f, 0.7);
  for (const x of [-0.2, 1.6])
    g.add(
      mesh(box(0.7, 3.0, 2.6, 0.08), wood, [x, 1.5, 0]),
      mesh(box(0.7, 1.1, 0.34, 0.06), wood, [x, 3.5, -1.12]),
      mesh(box(0.7, 1.1, 0.34, 0.06), wood, [x, 3.5, 1.12]),
    );
  g.add(mesh(box(3.2, 0.4, 3.4, 0.08), wood, [0.7, 0.2, 0]));
  return { group: weld(g) };
}
