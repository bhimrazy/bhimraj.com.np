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

/** A window narrower than this for its height gets the `tall` view. */
const TALL = 1.1;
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
  /** How much of the scene the view takes in, cm. */
  let span = 0;
  const shine = (at: V3) => {
    stage.light(at, span * 0.62);
    stage.pool(at[0], at[2], span * 2.1);
  };
  /** Seconds it has been following. */
  let following = 0;
  const tall = () => camera.aspect < TALL;
  let glide: { t: number; seconds: number; from: Pose; to: Pose } | null = null;

  const here = (): Pose => ({
    eye: camera.position.clone(),
    at: controls.target.clone(),
  });

  return {
    tall,
    look(view: View, { cut = false, seconds = 1 } = {}) {
      following = 0;
      const v = tall() ? { ...view, ...view.tall } : view;
      const at = new THREE.Vector3(...v.at);
      const from = new THREE.Vector3(...v.from);
      let far: number;
      if ("fit" in v) {
        far = reach(at, from, v.fit);
        span = 2 * Math.max(...v.fit.map((q) => at.distanceTo(p.set(...q))));
      } else {
        const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        far = Math.max(v.h / 2 / half, v.w / 2 / (half * camera.aspect));
        span = Math.max(v.w, v.h);
      }
      const eye = from.setLength(far).add(at);
      shine(v.at);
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
      glide = { t: 0, seconds, from: here(), to: { eye, at } };
    },
    /** Goes round what is in the middle by an angle, or nearer to it. */
    nudge(angle: number, closer: number) {
      const from = glide?.to ?? here();
      const arm = from.eye.clone().sub(from.at);
      arm.applyAxisAngle(camera.up, angle);
      arm.setLength(
        THREE.MathUtils.clamp(
          arm.length() / closer,
          controls.minDistance,
          controls.maxDistance,
        ),
      );
      const to = { eye: arm.add(from.at), at: from.at.clone() };
      glide = { t: calm ? 1 : 0, seconds: 0.3, from: here(), to };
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
    /** Keeps up with something that moves, easing towards `eye` and `at`. Without an `eye`, from the side it is on now. */
    chase(at: V3, eye: V3 | null, dt: number) {
      glide = null;
      controls.minDistance = 0;
      following += dt;
      const ease = THREE.MathUtils.smoothstep(following, 0, 0.8);
      const near = (rate: number) => 1 - Math.exp(-dt * rate * ease);
      if (!eye) {
        p.set(...at)
          .sub(controls.target)
          .multiplyScalar(near(4));
        controls.target.add(p);
        camera.position.add(p);
        return shine(controls.target.toArray());
      }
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
