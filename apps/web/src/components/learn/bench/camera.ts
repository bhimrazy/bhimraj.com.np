import * as THREE from "three";
import type { V3 } from "./geo";
import type { createStage } from "./stage";

/** What stays in frame whatever the window's shape: an area in cm, or a set of points. */
type Frame = { w: number; h: number } | { fit: V3[] };
export type View = {
  at: V3;
  from: V3;
  /** What differs in a portrait window. */
  tall?: { at?: V3; from?: V3; w?: number; h?: number };
} & Frame;

/** How much of the window the points of a `fit` may fill. */
const FILL = 0.9;

/** Frames each view and flies between them. `calm` cuts instead. */
export function createCamera(
  stage: ReturnType<typeof createStage>,
  calm: boolean,
) {
  const { camera, controls } = stage;
  type Pose = { eye: THREE.Vector3; at: THREE.Vector3 };
  const p = new THREE.Vector3();

  /** The nearest distance from which every point is in the picture. */
  function reach(at: THREE.Vector3, from: THREE.Vector3, points: V3[]) {
    const probe = new THREE.PerspectiveCamera(camera.fov, camera.aspect);
    let [near, far] = [1, 2000];
    while (far - near > 0.5) {
      const d = (near + far) / 2;
      probe.position.copy(from).setLength(d).add(at);
      probe.lookAt(at);
      probe.updateMatrixWorld();
      const seen = points.every((q) => {
        p.set(...q).project(probe);
        return Math.max(Math.abs(p.x), Math.abs(p.y)) < FILL;
      });
      if (seen) far = d;
      else near = d;
    }
    return far;
  }
  /** Seconds it has been following. */
  let following = 0;
  let glide: { t: number; seconds: number; from: Pose; to: Pose } | null = null;

  return {
    look(view: View, { cut = false, seconds = 1 } = {}) {
      following = 0;
      const v = camera.aspect < 0.9 ? { ...view, ...view.tall } : view;
      const at = new THREE.Vector3(...v.at);
      const from = new THREE.Vector3(...v.from);
      let far: number;
      let span: number;
      if ("fit" in v) {
        far = reach(at, from, v.fit);
        span = 2 * Math.max(...v.fit.map((q) => at.distanceTo(p.set(...q))));
      } else {
        const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        far = Math.max(v.h / 2 / half, v.w / 2 / (half * camera.aspect));
        span = Math.max(v.w, v.h);
      }
      const eye = from.setLength(far).add(at);
      stage.light(v.at, span * 0.62);
      stage.pool(v.at[0], v.at[2], span * 2.1);
      stage.haze(far);
      controls.minDistance = far * 0.35;
      controls.maxDistance = far * 1.8;
      // Near enough for both ends of the flight.
      const now =
        cut || calm ? far : camera.position.distanceTo(controls.target);
      camera.near = Math.max(0.1, Math.min(now, far) * 0.06);
      camera.far = far * 8;
      camera.updateProjectionMatrix();
      if (cut || calm) {
        camera.position.copy(eye);
        controls.target.copy(at);
        glide = null;
        return;
      }
      const start = {
        eye: camera.position.clone(),
        at: controls.target.clone(),
      };
      glide = { t: 0, seconds, from: start, to: { eye, at } };
    },
    /** True while still flying. */
    fly(dt: number) {
      if (!glide) return false;
      const { from, to } = glide;
      glide.t = Math.min(1, glide.t + dt / glide.seconds);
      const k = THREE.MathUtils.smoothstep(glide.t, 0, 1);
      camera.position.lerpVectors(from.eye, to.eye, k);
      controls.target.lerpVectors(from.at, to.at, k);
      camera.lookAt(controls.target);
      if (glide.t === 1) glide = null;
      return !!glide;
    },
    /** Keeps up with something that moves, easing towards `eye` and `at`. */
    chase(at: V3, eye: V3, dt: number) {
      glide = null;
      controls.minDistance = 0;
      following += dt;
      const ease = THREE.MathUtils.smoothstep(following, 0, 0.8);
      const near = (rate: number) => 1 - Math.exp(-dt * rate * ease);
      camera.position.lerp(p.set(...eye), near(3));
      controls.target.lerp(p.set(...at), near(9));
      stage.light(at, 24);
    },
    /** The learner took hold of the camera. */
    stop() {
      glide = null;
    },
  };
}
