import * as THREE from "three";
import { box, cyl, mesh, type V3 } from "./geo";
import { M } from "./materials";
import type { Pin } from "./parts/pin";

export type Port = { on: THREE.Object3D; pin: Pin };
type End = { p: THREE.Vector3; d: THREE.Vector3; hold: Pin["hold"] | "loose" };

/** Wires between ports. Every end comes from a part's pin, never from typed coordinates. */
export function createLoom(space: THREE.Object3D) {
  const ends = (port: Port): End => {
    space.updateWorldMatrix(true, true);
    const p = space.worldToLocal(
      port.on.localToWorld(new THREE.Vector3(...port.pin.at)),
    );
    const q = space.worldToLocal(
      port.on.localToWorld(
        new THREE.Vector3(...port.pin.at).add(
          new THREE.Vector3(...port.pin.dir),
        ),
      ),
    );
    return { p, d: q.sub(p).normalize(), hold: port.pin.hold };
  };
  /** The bit in your fingers: a jumper housing with its pin, or a tinned end for a screw terminal. */
  const tip = (e: End, hex: number) => {
    const g = new THREE.Group();
    if (e.hold === "screw")
      g.add(mesh(cyl(0.075, 0.5, 10), M.tin(), [0, -0.05, 0]));
    else if (e.hold === "tab")
      g.add(mesh(new THREE.SphereGeometry(0.11, 12, 8), M.tin()));
    else {
      g.add(
        mesh(box(0.23, 1.15, 0.23, 0), M.black(), [
          0,
          e.hold === "header" ? 0.45 : 0.62,
          0,
        ]),
      );
      if (e.hold !== "header")
        g.add(mesh(box(0.055, 0.5, 0.055, 0), M.gold(), [0, -0.1, 0]));
    }
    if (e.hold === "loose")
      g.add(mesh(cyl(0.12, 0.2, 10), M.wire(hex), [0, 1.2, 0]));
    g.position.copy(e.p);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), e.d);
    return g;
  };
  const out = { screw: 0.2, tab: 0.05, hole: 1.15, header: 1.0, loose: 1.2 };

  function draw(
    group: THREE.Group,
    a: End,
    b: End,
    hex: number,
    via: V3[] = [],
    thick = 0.075,
  ) {
    for (const o of group.children)
      o.traverse((m) => m instanceof THREE.Mesh && m.geometry.dispose());
    group.clear();
    const at = (e: End, more = 0) =>
      e.p.clone().addScaledVector(e.d, out[e.hold] + more);
    const span = a.p.distanceTo(b.p);
    const reach = Math.min(0.9, 0.25 + span * 0.08);
    const pts = [at(a), at(a, reach)];
    if (via.length) pts.push(...via.map((v) => new THREE.Vector3(...v)));
    else {
      const mid = at(a, reach).lerp(at(b, reach), 0.5);
      mid.y = Math.max(mid.y, 0.15) + Math.min(2.2, span * 0.16);
      pts.push(mid);
    }
    pts.push(at(b, reach), at(b));
    const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
    group.add(
      mesh(
        new THREE.TubeGeometry(curve, 16 + pts.length * 7, thick, 7),
        M.wire(hex),
      ),
      tip(a, hex),
      tip(b, hex),
    );
    return curve;
  }

  return {
    join(from: Port, to: Port, hex: number, via?: V3[]) {
      const g = new THREE.Group();
      space.add(g);
      const redraw = (v = via) => draw(g, ends(from), ends(to), hex, v);
      redraw();
      return { group: g, redraw };
    },
    /** A wire fixed at one end; the other end is wherever the learner leaves it. */
    lead(
      from: Port,
      hex: number,
      rest: { at: V3; dir: V3 },
      via?: (to: THREE.Vector3) => V3[] | undefined,
    ) {
      const g = new THREE.Group();
      space.add(g);
      let now: End = {
        p: new THREE.Vector3(...rest.at),
        d: new THREE.Vector3(...rest.dir).normalize(),
        hold: "loose",
      };
      /** Counts moves, so one that was overtaken stops. */
      let move = 0;
      const redraw = () => draw(g, ends(from), now, hex, via?.(now.p));
      let curve = redraw();
      return {
        group: g,
        tip: () =>
          space.localToWorld(
            now.p
              .clone()
              .addScaledVector(now.d, now.hold === "loose" ? 0.6 : 0.4),
          ),
        /** Halfway along, clear of whatever the end is in. */
        middle: () => space.localToWorld(curve.getPointAt(0.5)),
        drop() {
          move++;
          now = {
            p: new THREE.Vector3(...rest.at),
            d: new THREE.Vector3(...rest.dir).normalize(),
            hold: "loose",
          };
          curve = redraw();
        },
        carry(world: THREE.Vector3) {
          move++;
          now = {
            p: space.worldToLocal(world.clone()),
            d: new THREE.Vector3(0, 1, 0.35).normalize(),
            hold: "loose",
          };
          curve = redraw();
        },
        /** Into a port as `k` goes from 0 to 1. */
        plug(port: Port) {
          const mine = ++move;
          const { p, d } = now;
          const to = ends(port);
          return (k: number) => {
            if (mine !== move) return;
            now =
              k < 1
                ? {
                    p: p.clone().lerp(to.p, k * k),
                    d: d.clone().lerp(to.d, k).normalize(),
                    hold: "loose",
                  }
                : to;
            curve = redraw();
          };
        },
      };
    },
  };
}
