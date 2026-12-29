import * as THREE from "three";
import { BODY, COLOURS, digits, GOLD } from "@/lib/lab/resistor";
import { lathe, mesh, tube, type V3, weld } from "../geo";
import { M } from "../materials";

const { PI } = Math;

/**
 * Quarter-watt carbon film: 6.3 mm body, 2.3 mm across. `bent`: legs folded
 * down to fit a breadboard, instead of straight as on the tape.
 */
export function resistor(ohms: number, bent = false, reach = 2.6) {
  const g = new THREE.Group();
  const L = 0.63;
  // Bone shape: end caps bulge where the leads are crimped on.
  const rad = (t: number) => {
    const e = Math.abs(t * 2 - 1);
    if (e > 0.985) return 0.055 + (1 - e) * 4.2;
    const cap = 1 / (1 + Math.exp((0.62 - e) * 22));
    return 0.092 + 0.026 * cap - Math.max(0, e - 0.86) ** 2 * 0.9;
  };
  const seg = (a: number, b: number, m: THREE.Material, lift = 0) => {
    const n = Math.max(3, Math.round((b - a) * 40));
    const pts: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const t = a + ((b - a) * i) / n;
      pts.push([rad(t) + lift, (t - 0.5) * L]);
    }
    return mesh(lathe(pts, 26), m, [0, 0, 0], [0, 0, -PI / 2]);
  };
  g.add(seg(0, 1, M.gloss(BODY)));
  const [first, second, third] = digits(ohms).map((d) =>
    M.gloss(COLOURS[d].hex),
  );
  for (const [from, to, paint] of [
    [0.13, 0.2, first],
    [0.33, 0.39, second],
    [0.47, 0.53, third],
    [0.76, 0.82, M.metal(GOLD.hex, 0.38)],
  ] as const)
    g.add(seg(from, to, paint, 0.0016));
  // Bent leads drop into breadboard holes 1.27 cm apart.
  const lead = (s: number): V3[] =>
    bent
      ? [
          [s * 0.29, 0, 0],
          [s * 0.5, 0, 0],
          [s * 0.6, -0.03, 0],
          [s * 0.635, -0.14, 0],
          [s * 0.635, -0.75, 0],
        ]
      : [
          [s * 0.29, 0, 0],
          [s * 0.5, 0, 0],
          [s * reach * 0.7, 0, 0],
          [s * reach, 0, 0],
        ];
  g.add(
    mesh(tube(lead(1), 0.028, 12), M.tin()),
    mesh(tube(lead(-1), 0.028, 12), M.tin()),
  );
  return { group: weld(g) };
}
