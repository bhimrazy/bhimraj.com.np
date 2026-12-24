import * as THREE from "three";
import { ROBOT, type Wire } from "@/lib/lab/circuit";
import { live, type V3, weld } from "./geo";
import { createLoom, type Port } from "./loom";
import { caster, chassis, standoff } from "./parts/chassis";
import { brain as createBrain } from "./parts/controller";
import { ttMotor, wheel } from "./parts/drive";
import { driver } from "./parts/driver";
import { battery, rocker } from "./parts/power";
import { sensorBar } from "./parts/sensor-bar";

const PLATE = 4.7;
export const AXLE_X = -5.2;

type Piece = { group: THREE.Object3D; size: THREE.Box3 };

/**
 * The whole robot. x is forward. `ahead`: sensor bar in front of the axle, cm.
 * `skip`: wires left out, for a step that wants to handle them itself.
 */
export function createRobot(
  ahead = 8,
  skip: (w: Wire) => boolean = () => false,
) {
  const root = new THREE.Group();
  const pieces: Record<string, Piece> = {};
  const piece = (key: string, group: THREE.Object3D, home: V3) => {
    group.position.set(...home);
    root.add(group);
    pieces[key] = { group, size: new THREE.Box3() };
    return group;
  };

  piece("chassis", chassis().group, [0, 4.4, 0]);

  const pins: Record<string, (name: string) => Port> = {};
  const motor = ttMotor();
  const tyre = wheel().group;
  const wheels = [-1, 1].map((s) => {
    const body = motor.group.clone();
    const holder = new THREE.Group();
    // Mounted turned round on the left: the same turn of the shaft rolls the other way.
    body.rotation.x = s < 0 ? Math.PI : 0;
    holder.add(body);
    piece(s < 0 ? "motorL" : "motorR", holder, [AXLE_X + 0.95, 3.25, s * 4.05]);
    pins[s < 0 ? "left" : "right"] = (n) => ({ on: body, pin: motor.pins[n] });
    const spin = new THREE.Group();
    const w = tyre.clone();
    if (s < 0) w.rotation.y = Math.PI;
    spin.add(w);
    piece(s < 0 ? "wheelL" : "wheelR", spin, [AXLE_X, 3.25, s * 6.55]);
    return spin;
  });

  const front = new THREE.Group();
  const post = standoff(2.72).group;
  post.position.y = 1.68;
  front.add(caster().group, post);
  // Between two of the places the sensors can go.
  piece("caster", front, [4.6, 0, 0]);

  const pack = battery();
  piece("battery", pack.group, [-5.6, PLATE, 0]);
  pins.bat = (n) => ({ on: pack.group, pin: pack.pins[n] });

  const sw = rocker();
  piece("switch", sw.group, [-0.5, PLATE, -4.05]);
  pins.sw = (n) => ({ on: sw.group, pin: sw.pins[n] });

  const drv = driver();
  drv.group.rotation.y = -Math.PI / 2;
  drv.lamp.emissiveIntensity = 3;
  piece("driver", drv.group, [2.1, PLATE + 0.35, 0]);
  pins.drv = (n) => ({ on: drv.group, pin: drv.pins[n] });

  const brain = createBrain();
  brain.group.rotation.y = Math.PI / 2;
  brain.lamp.emissiveIntensity = 3;
  piece("controller", brain.group, [7.7, PLATE, 0]);
  pins.nano = (n) => ({ on: brain.group, pin: brain.pin(n) });

  const bar = sensorBar();
  const nose = new THREE.Group();
  bar.group.position.y = 1.32;
  nose.add(bar.group);
  for (const z of [-1, 1]) {
    const st = standoff(2.92).group;
    st.position.set(-0.62, 1.48, z * (bar.w / 2 - 0.3));
    nose.add(st);
  }
  piece("sensors", nose, [AXLE_X + ahead, 0, 0]);
  pins.sens = (n) => ({ on: bar.group, pin: bar.pins[n] });

  const port = (id: string): Port => {
    const i = id.indexOf(".");
    return pins[id.slice(0, i)](id.slice(i + 1));
  };
  const loom = createLoom(root);
  // Paths only; the ends come from the pins.
  const path = (w: Wire): V3[] | undefined => {
    const [a, b] = [w.from, w.to];
    if (a.startsWith("left") || a.startsWith("right"))
      return around(a.startsWith("left") ? -1 : 1, a.endsWith(".a") ? 0 : 1);
    if (a === "bat.+")
      return [
        [-0.9, 6.3, -1.9],
        [-2.2, 6.1, -2.7],
      ];
    if (a === "sw.out")
      return [
        [1.5, 5.6, -3.6],
        [0.4, 6.4, -2.5],
        [-0.9, 5.9, -1.7],
      ];
    if (b.startsWith("nano.5V") || b.startsWith("nano.GND2")) {
      const s = b.endsWith("2") ? 0 : 0.35;
      return [
        [-0.6, 6.7 + s, -2.7 - s],
        [3.4, 7.2 + s, -3.4 - s],
      ];
    }
    if (b.startsWith("drv.IN")) {
      const i = Number(b.slice(-1));
      return [
        [4.6, 8.7 + i * 0.1, 1.2 + i * 0.2],
        [1.4, 8.5 + i * 0.1, 1.5 + i * 0.22],
      ];
    }
    return undefined;
  };
  for (const w of ROBOT)
    if (!skip(w) && !w.from.startsWith("sens"))
      loom.join(port(w.from), port(w.to), w.hex, path(w));
  const ribbon = ROBOT.filter((w) => w.from.startsWith("sens")).map((w, i) => ({
    i,
    ...loom.join(port(w.from), port(w.to), w.hex),
  }));

  const place = (cm: number) => {
    const x = AXLE_X + cm;
    nose.position.x = x;
    for (const r of ribbon) {
      const z = (r.i - 3) * 0.26;
      r.redraw([
        [Math.min(x + 2.2, 10), 2.7, z * 1.2 + 0.6],
        [11.3, 3.4, z + 0.9],
        [11.6, 5.4, z + 0.6],
        [10.6, 6.9, z * 0.9],
      ]);
    }
  };
  place(ahead);

  // Parts are found by their outline, so all that stays still can be joined into a few draws.
  root.updateMatrixWorld(true);
  for (const p of Object.values(pieces)) p.size.setFromObject(p.group);
  for (const spin of wheels) live(spin);
  for (const r of ribbon) live(r.group);
  live(weld(nose));
  weld(root);
  const v = new THREE.Vector3();
  const local = new THREE.Ray();
  const inside = new THREE.Matrix4();
  return {
    root,
    pieces,
    /** The middle of a part, where it is now. */
    spot: (key: string) =>
      root.localToWorld(pieces[key].size.getCenter(new THREE.Vector3())),
    /** How far along a ray the nearest of these parts is. Their outlines stand in for them, since they are joined. */
    hit:
      (...keys: string[]) =>
      (ray: THREE.Ray) => {
        local.copy(ray).applyMatrix4(inside.copy(root.matrixWorld).invert());
        const far = keys.flatMap((key) =>
          local.intersectBox(pieces[key].size, v)
            ? v.distanceTo(local.origin)
            : [],
        );
        return far.length > 0 ? Math.min(...far) : null;
      },
    wheels,
    nose,
    place,
    port,
    loom,
    sensorLamps: bar.lamps,
    power: (on: boolean) => {
      sw.set(on);
      drv.lamp.emissiveIntensity = brain.lamp.emissiveIntensity = on ? 3 : 0;
    },
  };
}

/** Motor leads come up through the plate's cable holes. */
export const around = (s: number, k: number): V3[] => [
  [1.5, 3.4 - k * 0.3, s * (4.2 + k * 0.15)],
  [2.6, 4.6, s * (4.1 + k * 0.2)],
  [2.6 + k * 0.3, 6.1 + k * 0.2, s * (4.3 + k * 0.1)],
];
