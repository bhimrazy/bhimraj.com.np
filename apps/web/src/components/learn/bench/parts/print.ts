import * as THREE from "three";
import { box, hole, mesh, plate, slab, type V3 } from "../geo";
import { M, paint } from "../materials";

const { PI } = Math;

/** A label or board print, drawn on a canvas. */
export function printed(
  w: number,
  h: number,
  bg: string,
  draw: (c: CanvasRenderingContext2D) => void,
  rough = 0.5,
) {
  return new THREE.MeshStandardMaterial({
    map: paint(w, h, (c) => {
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);
      draw(c);
    }),
    roughness: rough,
  });
}

/** A row of pins in black housings. */
export const header = (
  g: THREE.Group,
  n: number,
  at: V3,
  dir: "x" | "z",
  h = 0.85,
) => {
  for (let i = 0; i < n; i++) {
    const o = (i - (n - 1) / 2) * 0.254;
    const p: V3 =
      dir === "x" ? [at[0] + o, at[1], at[2]] : [at[0], at[1], at[2] + o];
    g.add(
      mesh(box(0.24, 0.25, 0.24, 0.03, 1), M.black(), [
        p[0],
        p[1] + 0.125,
        p[2],
      ]),
    );
    g.add(
      mesh(box(0.064, h, 0.064, 0), M.gold(), [
        p[0],
        p[1] + h / 2 - 0.02,
        p[2],
      ]),
    );
  }
};

/** A circuit board with its print and plated holes. `art` draws in cm from the middle. */
export function pcb(
  w: number,
  d: number,
  hex: string,
  holes: [number, number][],
  art: (c: CanvasRenderingContext2D, px: number) => void,
) {
  const g = new THREE.Group();
  const px = 90;
  const s = plate(w, d, 0.12);
  for (const [x, z] of holes) hole(s, x, -z, 0.16);
  g.add(
    mesh(
      slab(s, 0.16, 0.006, 14),
      M.gloss(new THREE.Color(hex).multiplyScalar(0.9).getHex()),
    ),
  );
  const top = new THREE.ShapeGeometry(s, 14);
  top.rotateX(-PI / 2);
  const uv = top.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, uv.getX(i) / w + 0.5, uv.getY(i) / d + 0.5);
  const map = paint(w * px, d * px, (c) => {
    c.fillStyle = hex;
    c.fillRect(0, 0, w * px, d * px);
    c.translate((w * px) / 2, (d * px) / 2);
    art(c, px);
  });
  g.add(
    mesh(
      top,
      new THREE.MeshStandardMaterial({ map, roughness: 0.36 }),
      [0, 0.1625, 0],
    ),
  );
  for (const [x, z] of holes) {
    const ring = new THREE.RingGeometry(0.16, 0.27, 28);
    ring.rotateX(-PI / 2);
    g.add(mesh(ring, M.gold(), [x, 0.164, z]));
  }
  return g;
}

export const traces = (
  c: CanvasRenderingContext2D,
  px: number,
  col: string,
  list: [number, number][][],
) => {
  c.strokeStyle = col;
  c.lineWidth = px * 0.05;
  c.lineJoin = "round";
  for (const l of list) {
    c.beginPath();
    for (const [x, y] of l) c.lineTo(x * px, y * px);
    c.stroke();
  }
};
export const ink = (
  c: CanvasRenderingContext2D,
  px: number,
  t: string,
  x: number,
  y: number,
  size = 0.2,
  rot = 0,
  align: CanvasTextAlign = "center",
) => {
  c.save();
  c.translate(x * px, y * px);
  c.rotate(rot);
  c.fillStyle = "rgba(245,245,240,.95)";
  c.font = `600 ${size * px}px ui-sans-serif, Helvetica, Arial`;
  c.textAlign = align;
  c.textBaseline = "middle";
  c.fillText(t, 0, 0);
  c.restore();
};
