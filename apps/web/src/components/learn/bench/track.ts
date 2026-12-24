import * as THREE from "three";
import { pointOn } from "@/lib/lab/robot";
import { track } from "@/lib/lab/run";
import { box, mesh, type V3 } from "./geo";
import { paint, rng } from "./materials";

/** The track as scene points: metres to centimetres, y left to z right. */
export function centreline(n = 1400) {
  return Array.from({ length: n }, (_, i) => {
    const [x, y] = pointOn(track, (i / n) * track.length);
    return [x * 100, -y * 100] as [number, number];
  });
}

/** The line's smallest and largest x, then z. */
export const bounds = (line: [number, number][]) =>
  [0, 1].map((k) => {
    const all = line.map((p) => p[k]);
    return [Math.min(...all), Math.max(...all)];
  });
export const middle = (line: [number, number][]) =>
  bounds(line).map(([a, b]) => (a + b) / 2) as [number, number];

export function createTrack(line: [number, number][], tape = 1.9) {
  const g = new THREE.Group();
  const r = rng(3);
  const map = paint(1024, 853, (c) => {
    c.fillStyle = "#f3f0e9";
    c.fillRect(0, 0, 1024, 853);
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = `rgba(${r() > 0.5 ? "120,110,95" : "255,255,255"},${r() * 0.05})`;
      c.fillRect(r() * 1024, r() * 720, 1 + r() * 3, 1 + r() * 2);
    }
    for (let i = 0; i < 26; i++) {
      c.strokeStyle = `rgba(110,100,90,${0.03 + r() * 0.05})`;
      c.beginPath();
      const [x, y] = [r() * 1024, r() * 720];
      c.moveTo(x, y);
      c.quadraticCurveTo(
        x + r() * 90 - 45,
        y + r() * 60 - 30,
        x + r() * 180 - 90,
        y + r() * 120 - 60,
      );
      c.stroke();
    }
  });
  const board = mesh(
    box(192, 0.5, 160, 0.12),
    new THREE.MeshStandardMaterial({ map, roughness: 0.55 }),
    [middle(line)[0], -0.25, middle(line)[1]] as V3,
  );
  board.castShadow = false;
  g.add(board);
  // Black tape: a flat ribbon following the line, crisp at any zoom.
  const pos: number[] = [];
  const idx: number[] = [];
  const n = line.length;
  for (let i = 0; i <= n; i++) {
    const [x, z] = line[i % n];
    const [ax, az] = line[(i - 1 + n) % n];
    const [bx, bz] = line[(i + 1) % n];
    const l = Math.hypot(bx - ax, bz - az);
    const [nx, nz] = [-(bz - az) / l, (bx - ax) / l];
    pos.push(
      x + (nx * tape) / 2,
      0.012,
      z + (nz * tape) / 2,
      x - (nx * tape) / 2,
      0.012,
      z - (nz * tape) / 2,
    );
    if (i < n)
      idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const rib = new THREE.BufferGeometry();
  rib.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  rib.setIndex(idx);
  rib.computeVertexNormals();
  const tapeMesh = new THREE.Mesh(
    rib,
    new THREE.MeshStandardMaterial({
      color: 0x17171a,
      roughness: 0.8,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  tapeMesh.receiveShadow = true;
  g.add(tapeMesh);
  return g;
}
