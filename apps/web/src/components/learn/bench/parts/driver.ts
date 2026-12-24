import * as THREE from "three";
import { box, cyl, lathe, live, mesh, type V3, weld } from "../geo";
import { M } from "../materials";
import { standoff } from "./chassis";
import type { Pins } from "./pin";
import { header, ink, pcb, printed, traces } from "./print";

const { PI } = Math;

/** L298N driver module, 43 x 43 mm: heatsink, screw terminals, bulk capacitors. */
export function driver() {
  const g = pcb(
    4.3,
    4.3,
    "#a3161c",
    [
      [-1.85, -1.85],
      [1.85, -1.85],
      [-1.85, 1.85],
      [1.85, 1.85],
    ],
    (c, px) => {
      traces(c, px, "rgba(210,60,60,.55)", [
        [
          [-1.6, 0.9],
          [-1.2, 0.5],
          [-1.2, -0.6],
        ],
        [
          [-0.9, 1.2],
          [-0.4, 0.7],
          [-0.4, -0.3],
        ],
        [
          [1.6, 0.8],
          [1.1, 0.3],
          [1.1, -0.6],
        ],
        [
          [0.2, 1.5],
          [0.2, 0.4],
          [0.6, 0],
        ],
        [
          [0.6, 1.5],
          [0.6, 0.9],
          [0.9, 0.6],
        ],
        [
          [-1.9, 0.2],
          [-0.9, 0.2],
        ],
        [
          [1.9, -0.2],
          [0.9, -0.2],
        ],
      ]);
      ink(c, px, "L298N", 0.1, 0.62, 0.26);
      ink(c, px, "+12V  GND  +5V", -0.95, 1.18, 0.16);
      ink(c, px, "ENA IN1 IN2 IN3 IN4 ENB", 1.12, 1.2, 0.12);
      for (const [t, x, y] of [
        ["1", -1.22, -0.6],
        ["2", -1.22, -0.1],
        ["3", 1.22, -0.1],
        ["4", 1.22, -0.6],
      ] as const)
        ink(c, px, t, x, y, 0.22);
      ink(c, px, "OUT", -1.22, 0.25, 0.14);
      ink(c, px, "OUT", 1.22, 0.25, 0.14);
    },
  );
  // Heatsink with fins; the chip stands against it.
  const hs = new THREE.Group();
  hs.add(mesh(box(2.4, 2.3, 0.28, 0.02), M.heatsink(), [0, 1.3, 0]));
  for (let i = 0; i < 8; i++)
    hs.add(
      mesh(box(0.1, 2.3, 1.15, 0.02, 1), M.heatsink(), [
        -1.12 + i * 0.32,
        1.3,
        -0.62,
      ]),
    );
  hs.position.z = -0.72;
  g.add(hs);
  g.add(mesh(box(2.0, 1.5, 0.42, 0.03), M.epoxy(), [0, 1.28, -0.36]));
  g.add(
    mesh(box(1.96, 0.5, 0.12, 0.02), M.steel(), [0, 2.1, -0.5]),
    mesh(cyl(0.22, 0.12, 24), M.steel(), [0, 2.05, -0.12], [PI / 2, 0, 0]),
  );
  for (let i = 0; i < 15; i++)
    g.add(
      mesh(box(0.06, 0.42, 0.05, 0), M.tin(), [
        -0.86 + i * 0.123,
        0.34,
        i % 2 ? -0.24 : -0.42,
      ]),
    );
  const term = (n: number, at: V3, ry: number) => {
    const t = new THREE.Group();
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.5;
      t.add(mesh(box(0.495, 1.0, 0.78, 0.03, 1), M.termBlue(), [x, 0.5, 0]));
      t.add(
        mesh(cyl(0.17, 0.05, 20), M.steel(), [x, 1.0, -0.04]),
        mesh(
          box(0.28, 0.02, 0.05, 0),
          M.black(),
          [x, 1.028, -0.04],
          [0, 0.5, 0],
        ),
      );
      t.add(mesh(box(0.3, 0.32, 0.04, 0), M.black(), [x, 0.34, 0.385]));
    }
    t.position.set(...at);
    t.rotation.y = ry;
    g.add(t);
  };
  term(3, [-0.95, 0.16, 1.68], 0);
  term(2, [-1.72, 0.16, -0.35], -PI / 2);
  term(2, [1.72, 0.16, -0.35], PI / 2);
  header(g, 6, [1.08, 0.16, 1.78], "x");
  // Jumper caps on ENA and ENB keep both channels switched on.
  for (const i of [0, 5])
    g.add(
      mesh(box(0.25, 0.62, 0.5, 0), M.black(), [
        1.08 + (i - 2.5) * 0.254,
        0.72,
        1.66,
      ]),
    );
  for (const [x, z] of [
    [-0.75, 0.75],
    [1.5, 0.62],
  ] as const) {
    const c = capacitor(0.4, 0.95, "220µF 35V").group;
    c.position.set(x, 0.16, z);
    g.add(c);
  }
  g.add(mesh(box(0.36, 0.13, 0.24, 0.02), M.epoxy(), [0.42, 0.22, 0.98]));
  const lamp = live(
    mesh(
      box(0.16, 0.08, 0.1, 0.02),
      new THREE.MeshStandardMaterial({
        color: 0xffe9e4,
        emissive: 0xff3a1e,
        emissiveIntensity: 0,
      }),
      [0.42, 0.2, 1.34],
    ),
  );
  g.add(lamp);
  const pins: Pins = {};
  ["+12V", "GND", "+5V"].forEach((k, i) => {
    pins[k] = {
      at: [-1.45 + i * 0.5, 0.5, 2.08],
      dir: [0, 0, 1],
      hold: "screw",
    };
  });
  [
    ["OUT1", -1, -0.6],
    ["OUT2", -1, -0.1],
    ["OUT3", 1, -0.1],
    ["OUT4", 1, -0.6],
  ].forEach(([k, s, z]) => {
    pins[k as string] = {
      at: [(s as number) * 2.12, 0.5, z as number],
      dir: [s as number, 0, 0],
      hold: "screw",
    };
  });
  ["IN1", "IN2", "IN3", "IN4"].forEach((k, i) => {
    pins[k] = {
      at: [1.08 + (i - 1.5) * 0.254, 0.45, 1.78],
      dir: [0, 1, 0],
      hold: "header",
    };
  });
  for (const x of [-1.85, 1.85])
    for (const z of [-1.85, 1.85]) {
      const post = standoff(0.35).group;
      post.position.set(x, -0.35, z);
      g.add(post);
    }
  return {
    group: weld(g),
    pins,
    lamp: lamp.material as THREE.MeshStandardMaterial,
  };
}

/** Radial electrolytic, 10 x 16 mm, with the vent score and minus stripe. */
function capacitor(r: number, h: number, label: string) {
  const g = new THREE.Group();
  const sleeve = printed(
    1024,
    512,
    "#15233f",
    (c) => {
      c.fillStyle = "#c9ced8";
      c.fillRect(60, 0, 130, 512);
      c.fillStyle = "#15233f";
      for (const y of [90, 220, 350, 470]) c.fillRect(92, y, 66, 18);
      c.fillStyle = "#dfe3ea";
      c.font = "700 92px ui-sans-serif, Helvetica, Arial";
      c.save();
      c.translate(520, 470);
      c.rotate(-PI / 2);
      c.fillText(label.split(" ")[0], 0, 0);
      c.fillText(label.split(" ")[1], 0, 110);
      c.font = "500 40px ui-sans-serif, Helvetica, Arial";
      c.fillText("105°C", 0, 180);
      c.restore();
    },
    0.36,
  );
  const body: [number, number][] = [
    [r - 0.03, 0],
    [r, 0.03],
    [r, 0.12],
    [r - 0.035, 0.17],
    [r, 0.22],
    [r, h - 0.05],
    [r - 0.05, h],
  ];
  g.add(mesh(lathe(body, 64), sleeve));
  g.add(
    mesh(cyl(r - 0.045, 0.02, 48), M.metal(0xc9ccd0, 0.42), [0, h - 0.006, 0]),
  );
  for (const a of [0, PI / 2])
    g.add(
      mesh(
        box(r * 1.35, 0.008, 0.025, 0),
        M.steel(),
        [0, h + 0.005, 0],
        [0, a + 0.4, 0],
      ),
    );
  g.add(mesh(cyl(r - 0.04, 0.03, 48), M.rubber(), [0, 0, 0]));
  for (const x of [-0.25, 0.25])
    g.add(mesh(cyl(0.03, 0.9, 10), M.tin(), [x * (r / 0.5), -0.44, 0]));
  return { group: weld(g) };
}
