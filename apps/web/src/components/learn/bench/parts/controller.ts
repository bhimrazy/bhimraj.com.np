import * as THREE from "three";
import { box, cyl, live, mesh, tube, weld } from "../geo";
import { M, paint } from "../materials";
import type { Pin } from "./pin";
import { ink, pcb, printed, traces } from "./print";

const { PI } = Math;

/** 170-point breadboard, 47 x 35 mm. */
export function breadboard() {
  const g = new THREE.Group();
  const [w, d] = [4.7, 3.5];
  g.add(mesh(box(w, 0.85, d, 0.05), M.white(), [0, 0.425, 0]));
  const px = 110;
  const map = paint(w * px, d * px, (c) => {
    c.fillStyle = "#efece4";
    c.fillRect(0, 0, w * px, d * px);
    c.fillStyle = "#cfcabd";
    c.fillRect(0, (d / 2 - 0.13) * px, w * px, 0.26 * px);
    for (let i = 0; i < 17; i++)
      for (let k = 0; k < 10; k++) {
        const x = (w / 2 + (i - 8) * 0.254) * px;
        const y =
          (d / 2 +
            (k < 5 ? -0.381 - (4 - k) * 0.254 : 0.381 + (k - 5) * 0.254)) *
          px;
        c.fillStyle = "#8d887c";
        c.fillRect(x - 7, y - 7, 14, 14);
        c.fillStyle = "#26241f";
        c.fillRect(x - 5, y - 4, 10, 9);
      }
  });
  g.add(
    mesh(
      new THREE.PlaneGeometry(w - 0.08, d - 0.08),
      new THREE.MeshStandardMaterial({ map, roughness: 0.55 }),
      [0, 0.8515, 0],
      [-PI / 2, 0, 0],
    ),
  );
  return { group: weld(g) };
}

/** Breadboard hole: column from the middle, row A to E counted out from the gap, front or back half. */
export const breadboardHole = (
  col: number,
  row: number,
  side: 1 | -1 = 1,
): Pin => ({
  at: [col * 0.254, 0.86, side * (0.381 + row * 0.254)],
  dir: [0, 1, 0],
  hold: "hole",
});

const FRONT = [
  "D13",
  "3V3",
  "REF",
  "A0",
  "A1",
  "A2",
  "A3",
  "A4",
  "A5",
  "A6",
  "A7",
  "5V",
  "RST",
  "GND",
  "VIN",
];
const BACK = [
  "D12",
  "D11",
  "D10",
  "D9",
  "D8",
  "D7",
  "D6",
  "D5",
  "D4",
  "D3",
  "D2",
  "GND2",
  "RST2",
  "RX",
  "TX",
];

/**
 * Controller pushed into a breadboard. A 0.6 inch board can't sit centred on
 * 0.1 inch rows, so it is half a pitch back, leaving three free holes in front
 * and two behind each pin. Wires go in those holes.
 */
export function brain(usb = false) {
  const g = new THREE.Group();
  const c = controller();
  c.group.position.set(0, 1.1, -0.127);
  g.add(breadboard().group, c.group);
  const used: Record<string, number> = {};
  /** The next free hole beside a pin. */
  const pin = (name: string): Pin => {
    const n = used[name] ?? 0;
    used[name] = n + 1;
    const f = FRONT.indexOf(name);
    return f >= 0
      ? breadboardHole(f - 7, 2 + Math.min(n, 2), 1)
      : breadboardHole(BACK.indexOf(name) - 7, 3 + Math.min(n, 1), -1);
  };
  const cable = new THREE.Group();
  if (usb) {
    const y = 1.46;
    cable.add(
      mesh(box(1.5, 0.62, 1.0, 0.12), M.black(), [-3.35, y, -0.127]),
      mesh(box(0.5, 0.26, 0.62, 0), M.steel(), [-2.5, y, -0.127]),
    );
    cable.add(
      mesh(
        tube(
          [
            [-4.0, y, -0.127],
            [-5.0, y - 0.1, -0.2],
            [-6.6, 0.4, -0.9],
            [-9.5, 0.22, -2.6],
            [-16, 0.22, -4.5],
          ],
          0.17,
          40,
          10,
        ),
        M.rubber(),
      ),
    );
    c.lamp.emissiveIntensity = 3;
    g.add(weld(cable));
  }
  return { group: g, pin, lamp: c.lamp, cable };
}

/** Nano-size controller board, 45 x 18 mm. */
function controller() {
  const g = pcb(
    4.5,
    1.8,
    "#0d4f7c",
    [
      [-2.08, -0.72],
      [2.08, -0.72],
      [-2.08, 0.72],
      [2.08, 0.72],
    ],
    (c, px) => {
      traces(c, px, "rgba(70,150,195,.55)", [
        [
          [-1.5, -0.55],
          [-1.1, -0.2],
          [-0.5, -0.2],
        ],
        [
          [-1.0, 0.55],
          [-0.7, 0.2],
        ],
        [
          [0.6, 0.55],
          [0.4, 0.25],
        ],
        [
          [1.3, -0.5],
          [0.8, -0.1],
          [0.4, -0.1],
        ],
        [
          [1.6, 0.5],
          [1.2, 0.1],
        ],
      ]);
      for (const [row, y] of [
        [FRONT, 0.5],
        [BACK, -0.5],
      ] as const)
        for (const [i, name] of row.entries()) {
          // The board prints GND and RST on both sides.
          const text = name.replace(/^(GND|RST)2$/, "$1");
          ink(c, px, text, (i - 7) * 0.254, y, 0.1, PI / 2);
        }
    },
  );
  for (const z of [-0.762, 0.762])
    for (let i = 0; i < 15; i++) {
      const x = (i - 7) * 0.254;
      g.add(mesh(box(0.24, 0.24, 0.24, 0.02, 1), M.black(), [x, -0.12, z]));
      g.add(
        mesh(box(0.064, 0.06, 0.064, 0), M.gold(), [x, 0.19, z]),
        mesh(box(0.064, 0.6, 0.064, 0), M.gold(), [x, -0.5, z]),
      );
    }
  // The chip: 7 x 7 mm, legs on all four sides, dot at pin 1.
  const chip = new THREE.Group();
  chip.add(mesh(box(0.7, 0.12, 0.7, 0.02), M.epoxy(), [0, 0.09, 0]));
  const mark = printed(
    256,
    256,
    "#1b1b1d",
    (c) => {
      c.fillStyle = "#a9a8a2";
      c.font = "600 40px ui-monospace, Menlo, monospace";
      c.fillText("MEGA328P", 28, 112);
      c.fillText("AU 2614", 28, 164);
      c.beginPath();
      c.arc(36, 220, 11, 0, 7);
      c.fill();
    },
    0.7,
  );
  chip.add(
    mesh(
      new THREE.PlaneGeometry(0.66, 0.66),
      mark,
      [0, 0.1515, 0],
      [-PI / 2, 0, 0],
    ),
  );
  for (let k = 0; k < 4; k++)
    for (let i = 0; i < 8; i++) {
      const o = (i - 3.5) * 0.08;
      const a = (k * PI) / 2;
      chip.add(
        mesh(
          box(0.1, 0.03, 0.035, 0),
          M.tin(),
          [
            Math.cos(a) * 0.4 - Math.sin(a) * o,
            0.03,
            -Math.sin(a) * 0.4 - Math.cos(a) * o,
          ],
          [0, a, 0],
        ),
      );
    }
  chip.position.set(-0.05, 0.16, 0);
  chip.rotation.y = PI / 4;
  g.add(chip);
  const usb = new THREE.Group();
  usb.add(
    mesh(box(0.92, 0.39, 0.76, 0.06), M.steel(), [0, 0.2, 0]),
    mesh(box(0.05, 0.26, 0.6, 0), M.black(), [-0.446, 0.2, 0]),
  );
  usb.position.set(-1.95, 0.16, 0);
  g.add(usb);
  g.add(
    mesh(box(0.36, 0.16, 0.36, 0.03), M.steel(), [1.08, 0.24, 0]),
    mesh(cyl(0.09, 0.12, 20), M.white(), [1.08, 0.36, 0]),
  );
  g.add(mesh(box(0.5, 0.13, 0.2, 0.03), M.steel(), [0.72, 0.22, 0.12]));
  for (const [x, z] of [
    [-1.15, 0.2],
    [-1.15, -0.2],
    [0.65, -0.25],
    [1.5, 0.25],
  ])
    g.add(mesh(box(0.2, 0.08, 0.12, 0.01), M.plastic(0xb79a6a), [x, 0.2, z]));
  const lamp = live(
    mesh(
      box(0.14, 0.07, 0.09, 0.02),
      new THREE.MeshStandardMaterial({
        color: 0xeafff0,
        emissive: 0x2cff6a,
        emissiveIntensity: 0,
      }),
      [1.5, 0.2, -0.2],
    ),
  );
  g.add(lamp);
  return { group: weld(g), lamp: lamp.material as THREE.MeshStandardMaterial };
}
