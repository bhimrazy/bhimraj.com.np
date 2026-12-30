import * as THREE from "three";
import { box, cyl, live, mesh, weld } from "../geo";
import { M } from "../materials";
import type { Pins } from "./pin";
import { header, ink, pcb, traces } from "./print";

const { PI } = Math;

/** Reflectance strip: `n` lamp and detector pairs looking down, 9.5 mm apart. */
export function sensorBar(n = 5, pitch = 0.95) {
  const w = (n - 1) * pitch + 1.9;
  const g = pcb(
    1.9,
    w,
    "#14181c",
    [
      [-0.62, -w / 2 + 0.3],
      [-0.62, w / 2 - 0.3],
    ],
    (c, px) => {
      for (let i = 0; i < n; i++)
        ink(c, px, `S${i + 1}`, -0.35, (i - (n - 1) / 2) * pitch, 0.2, PI / 2);
      traces(c, px, "rgba(90,105,115,.6)", [
        [
          [0.05, -w / 2 + 0.7],
          [0.05, w / 2 - 0.7],
        ],
      ]);
    },
  );
  const lamps: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < n; i++) {
    const z = (i - (n - 1) / 2) * pitch;
    g.add(mesh(box(0.98, 0.62, 0.56, 0.05), M.black(), [-0.1, -0.31, z]));
    g.add(
      mesh(cyl(0.18, 0.1, 20), M.plastic(0x2f4a86, 0.2), [-0.33, -0.64, z]),
      mesh(cyl(0.18, 0.1, 20), M.plastic(0x0b0b0d, 0.2), [0.13, -0.64, z]),
    );
    const m = new THREE.MeshStandardMaterial({
      color: 0x5a1712,
      emissive: 0xff2b14,
      emissiveIntensity: 0,
      roughness: 0.3,
    });
    lamps.push(m);
    g.add(live(mesh(box(0.24, 0.1, 0.2, 0), m, [0.02, 0.21, z])));
  }
  header(g, n + 2, [0.68, 0.16, 0], "z", 0.75);
  const pins: Pins = {};
  ["VCC", "GND", ...Array.from({ length: n }, (_, i) => `S${i + 1}`)].forEach(
    (k, i) => {
      pins[k] = {
        at: [0.68, 0.4, (i - (n + 1) / 2) * 0.254],
        dir: [0, 1, 0],
        hold: "header",
      };
    },
  );
  return { group: weld(g), lamps, pins, w };
}
