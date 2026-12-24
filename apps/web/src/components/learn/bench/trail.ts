import * as THREE from "three";

/** Enough for one lap. */
const MOST = 1200;

/** A line left behind by something that moves. `layer`: which lies on top. */
export function createTrail({
  color,
  width,
  layer,
  height,
}: {
  color: number;
  width: number;
  layer: number;
  height: number;
}) {
  const shape = new THREE.BufferGeometry();
  const at = new THREE.BufferAttribute(new Float32Array(MOST * 6), 3);
  shape.setAttribute("position", at);
  shape.setIndex(
    Array.from({ length: MOST - 1 }, (_, i) => i * 2).flatMap((a) => [
      a,
      a + 2,
      a + 1,
      a + 1,
      a + 2,
      a + 3,
    ]),
  );
  const mesh = new THREE.Mesh(
    shape,
    new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      depthWrite: false,
    }),
  );
  mesh.frustumCulled = false;
  // Trails lie on each other, so the order they are drawn in decides.
  mesh.renderOrder = layer;
  let n = 0;
  let last = [0, 0];
  const reach = (count: number) => {
    n = count;
    shape.setDrawRange(0, Math.max(0, n - 1) * 6);
    at.needsUpdate = true;
  };
  reach(0);
  return {
    mesh,
    count: () => n,
    points: at.array,
    reset: () => reach(0),
    /** `turn`: the way it is heading. */
    add(x: number, z: number, turn: number) {
      if (n >= MOST || (n && Math.hypot(x - last[0], z - last[1]) < 0.5))
        return;
      last = [x, z];
      const [a, b] = [Math.sin(turn), Math.cos(turn)].map(
        (k) => (k * width) / 2,
      );
      at.setXYZ(n * 2, x + a, height, z + b);
      at.setXYZ(n * 2 + 1, x - a, height, z - b);
      reach(n + 1);
    },
    copy(from: { points: THREE.TypedArray; count: () => number }) {
      at.array.set(from.points);
      reach(from.count());
    },
  };
}
