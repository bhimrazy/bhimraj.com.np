import * as THREE from "three";
import { box, cyl, live, mesh, weld } from "../geo";
import { M, paint } from "../materials";
import type { Pins } from "./pin";
import { printed } from "./print";

const { PI } = Math;

/** Two 18650 cells in a holder, 77 x 41 mm. */
export function battery() {
  const g = new THREE.Group();
  g.add(mesh(box(7.7, 0.25, 4.1, 0.06), M.black(), [0, 0.125, 0]));
  for (const x of [-3.72, 3.72])
    g.add(mesh(box(0.26, 1.9, 4.1, 0.08), M.black(), [x, 0.95, 0]));
  for (const z of [-2.0, 0, 2.0])
    g.add(
      mesh(box(7.5, z ? 1.25 : 0.75, 0.14, 0.04), M.black(), [
        0,
        z ? 0.62 : 0.38,
        z,
      ]),
    );
  const wrap = printed(
    1024,
    512,
    "#2f9e8f",
    (c) => {
      c.fillStyle = "rgba(255,255,255,.93)";
      c.font = "700 92px ui-sans-serif, Helvetica, Arial";
      c.fillText("18650  3.7V", 210, 170);
      c.font = "500 54px ui-sans-serif, Helvetica, Arial";
      c.fillText("Li-ion 2600mAh", 210, 250);
      c.fillText("Li-ion 2600mAh", 210, 480);
      c.font = "700 110px ui-sans-serif, Helvetica, Arial";
      c.fillText("+", 910, 180);
      c.fillText("–", 60, 180);
    },
    0.32,
  );
  for (const [z, flip] of [
    [-1.0, 0],
    [1.0, 1],
  ] as const) {
    const c = new THREE.Group();
    const tubeG = new THREE.CylinderGeometry(0.92, 0.92, 6.4, 56, 1, true);
    // Text runs along the cell: swap the wrap's axes.
    const uv = tubeG.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), -uv.getX(i) * 2);
    tubeG.rotateY(0.9);
    if (wrap.map) wrap.map.wrapT = THREE.RepeatWrapping;
    c.add(
      mesh(tubeG, wrap),
      mesh(cyl(0.86, 0.04, 40), M.white(), [0, 3.2, 0]),
      mesh(cyl(0.34, 0.16, 28), M.steel(), [0, 3.26, 0]),
    );
    c.add(
      mesh(cyl(0.88, 0.04, 40), M.steel(), [0, -3.2, 0]),
      mesh(
        new THREE.TorusGeometry(0.885, 0.035, 10, 56),
        wrap,
        [0, 3.2, 0],
        [PI / 2, 0, 0],
      ),
      mesh(
        new THREE.TorusGeometry(0.885, 0.035, 10, 56),
        wrap,
        [0, -3.2, 0],
        [PI / 2, 0, 0],
      ),
    );
    c.rotation.z = flip ? PI / 2 : -PI / 2;
    c.position.set(0, 1.2, z);
    g.add(c);
  }
  // In series: a strap joins the cells at the far end, both leads leave at this one.
  g.add(mesh(box(0.05, 0.7, 2.7, 0), M.steel(), [-3.56, 1.2, 0]));
  for (const z of [-1, 1])
    g.add(
      mesh(box(0.05, 0.7, 0.7, 0), M.steel(), [3.56, 1.2, z]),
      mesh(box(0.34, 0.3, 0.12, 0), M.brass(), [3.98, 1.2, z]),
    );
  const pins: Pins = {
    "+": { at: [4.12, 1.2, -1], dir: [1, 0, 0], hold: "tab" },
    "-": { at: [4.12, 1.2, 1], dir: [1, 0, 0], hold: "tab" },
  };
  return { group: weld(g), pins };
}

/** Switch in the battery's red lead. O is off, I is on. */
export function rocker() {
  const g = new THREE.Group();
  g.add(
    mesh(box(2.0, 0.9, 1.3, 0.05), M.black(), [0, 0.45, 0]),
    mesh(box(2.2, 0.14, 1.5, 0), M.black(), [0, 0.93, 0]),
  );
  for (const s of [-1, 1])
    g.add(mesh(box(0.3, 0.06, 0.32, 0), M.brass(), [s * 1.1, 0.45, 0]));
  const top = live(new THREE.Group());
  const face = paint(150, 90, (c) => {
    c.fillStyle = "#c0201a";
    c.fillRect(0, 0, 150, 90);
    c.strokeStyle = "#fff";
    c.lineWidth = 7;
    c.beginPath();
    c.arc(32, 45, 15, 0, 7);
    c.moveTo(118, 28);
    c.lineTo(118, 62);
    c.stroke();
  });
  top.add(
    mesh(box(1.5, 0.5, 0.95, 0.06), M.plastic(0xb01c17), [0, 0, 0]),
    mesh(
      new THREE.PlaneGeometry(1.42, 0.86),
      new THREE.MeshStandardMaterial({ map: face, roughness: 0.4 }),
      [0, 0.252, 0],
      [-PI / 2, 0, 0],
    ),
  );
  top.position.y = 0.98;
  g.add(top);
  const pins: Pins = {
    in: { at: [-1.25, 0.45, 0], dir: [-1, 0, 0], hold: "tab" },
    out: { at: [1.25, 0.45, 0], dir: [1, 0, 0], hold: "tab" },
  };
  const set = (on: boolean) => {
    top.rotation.z = on ? -0.17 : 0.17;
  };
  set(false);
  return { group: weld(g), pins, set };
}
