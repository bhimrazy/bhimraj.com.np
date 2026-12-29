import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { oak } from "./oak";

export const EXPOSURE = 0.86;
const ROOM = 0x2f271e;

/**
 * A dark photo studio to reflect: one big soft box overhead, a strip each
 * side, a warm floor. High contrast is what makes metal read as metal.
 */
function studio() {
  const s = new THREE.Scene();
  const room = new THREE.Mesh(
    new THREE.BoxGeometry(20, 12, 20),
    [0x8d8780, 0x7d7973, 0xb5b0a8, 0x9c9286, 0x96908a, 0x6f6b66].map(
      (color) => new THREE.MeshBasicMaterial({ color, side: THREE.BackSide }),
    ),
  );
  room.position.y = 5;
  s.add(room);
  const panel = (
    w: number,
    h: number,
    power: number,
    tint: number,
    at: [number, number, number],
  ) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(tint).multiplyScalar(power),
        side: THREE.DoubleSide,
      }),
    );
    m.position.set(...at);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  panel(9, 5, 7, 0xfff7ee, [-3, 9.5, -2]);
  panel(2, 8, 7, 0xfff1e2, [-9, 4, 3]);
  panel(1.4, 7, 6, 0xdbe8ff, [9, 4, -4]);
  panel(6, 1.2, 4, 0xffffff, [2, 5, 9.5]);
  return s;
}

export function createStage(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "low-power",
  });
  // 1.5 on phones costs about 40% less than 2 and is hard to tell apart there.
  renderer.setPixelRatio(
    Math.min(devicePixelRatio, innerWidth < 900 ? 1.5 : 2),
  );
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = EXPOSURE;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(ROOM);
  const fog = new THREE.Fog(ROOM, 1, 2);
  scene.fog = fog;
  const haze = (d: number) => {
    fog.near = d * 1.35;
    fog.far = d * 3.4;
  };
  /** The picture everything reflects. Lives on the graphics card, so it is made again if that is lost. */
  let env: THREE.WebGLRenderTarget;
  const reflect = () => {
    const pm = new THREE.PMREMGenerator(renderer);
    const room = studio();
    env = pm.fromScene(room, 0.02);
    room.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        for (const m of [o.material].flat()) m.dispose();
      }
    });
    pm.dispose();
    scene.environment = env.texture;
  };
  reflect();
  scene.environmentIntensity = 0.62;

  const sun = new THREE.DirectionalLight(0xfff1e0, 2.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 5;
  scene.add(sun, sun.target);
  const rim = new THREE.DirectionalLight(0xa9c8ff, 0.5);
  rim.position.set(40, 30, -50);
  scene.add(rim);

  // The bench is lit like a workshop at night: a pool of light that falls off
  // into the room, so the scene has no hard edge.
  const wood = oak();
  const N = 48;
  const benchG = new THREE.PlaneGeometry(2, 2, N, N);
  benchG.rotateX(-Math.PI / 2);
  const shade = new Float32Array((N + 1) ** 2 * 3);
  const spot = benchG.attributes.position;
  for (let i = 0; i < spot.count; i++) {
    const d = Math.min(1, Math.hypot(spot.getX(i), spot.getZ(i)));
    // Red: how much lamp reaches it. Green: how much of it there is before the room takes over.
    shade[i * 3] = 1 - 0.5 * THREE.MathUtils.smoothstep(d, 0.12, 0.55);
    shade[i * 3 + 1] = 1 - THREE.MathUtils.smoothstep(d, 0.4, 0.96);
  }
  benchG.setAttribute("color", new THREE.BufferAttribute(shade, 3));
  const benchM = new THREE.MeshStandardMaterial({
    ...wood,
    bumpScale: 0.8,
    roughness: 0.62,
    vertexColors: true,
  });
  // The falloff has to dim reflections too, not only the wood's own colour.
  benchM.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <color_fragment>", "")
      .replace(
        "#include <opaque_fragment>",
        "outgoingLight *= vColor.r;\n#include <opaque_fragment>",
      )
      .replace(
        "#include <fog_fragment>",
        "#include <fog_fragment>\ngl_FragColor.rgb = mix(fogColor, gl_FragColor.rgb, vColor.g);",
      );
  };
  const bench = new THREE.Mesh(benchG, benchM);
  bench.receiveShadow = true;
  scene.add(bench);
  const pool = (x: number, z: number, r: number) => {
    bench.scale.set(r, 1, r);
    bench.position.set(x, 0, z);
    for (const t of [wood.map, wood.bumpMap])
      t.repeat.set((r * 2) / 120, (r * 2) / 34);
  };

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 600);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.enablePan = false;

  const light = ([x, y, z]: [number, number, number], span: number) => {
    sun.target.position.set(x, y, z);
    sun.position.set(x - span * 0.9, y + span * 1.9, z + span * 0.55);
    const c = sun.shadow.camera;
    c.left = c.bottom = -span;
    c.right = c.top = span;
    c.near = 0.1;
    c.far = span * 5;
    c.updateProjectionMatrix();
  };

  const resize = () => {
    const w = Math.max(1, canvas.parentElement?.clientWidth ?? 0);
    const h = Math.max(1, canvas.parentElement?.clientHeight ?? 0);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const destroy = () => {
    controls.dispose();
    env.dispose();
    sun.shadow.map?.dispose();
    benchG.dispose();
    benchM.dispose();
    wood.map.dispose();
    wood.bumpMap.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
  return {
    renderer,
    scene,
    camera,
    controls,
    pool,
    haze,
    light,
    reflect,
    resize,
    destroy,
  };
}
