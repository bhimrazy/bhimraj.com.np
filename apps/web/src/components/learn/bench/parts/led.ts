import * as THREE from "three";
import { box, cyl, lathe, live, mesh, slab, weld } from "../geo";
import { M, paint } from "../materials";

const { PI } = Math;

/** 5 mm LED. `glow(1)` is its full rated light, more is too much; `burn()` leaves it dark and smoked. */
export function led(hex = 0xff2a1a) {
  const g = new THREE.Group();
  const [unlit, lit, white] = [
    new THREE.Color(0x64120d),
    new THREE.Color(hex),
    new THREE.Color(0xfff0e6),
  ];
  const lens = new THREE.MeshStandardMaterial({
    color: unlit,
    roughness: 0.22,
    transparent: true,
    opacity: 0.72,
    emissive: new THREE.Color(hex).multiply(new THREE.Color(1, 0.12, 0.12)),
    emissiveIntensity: 0,
  });
  const dome: [number, number][] = [
    [0, 0],
    [0.25, 0],
    [0.25, 0.6],
  ];
  for (let i = 1; i <= 12; i++)
    dome.push([
      0.25 * Math.cos((i / 12) * PI * 0.5),
      0.6 + 0.25 * Math.sin((i / 12) * PI * 0.5),
    ]);
  const d = live(mesh(lathe(dome, 48), lens));
  g.add(d);
  // The rim has a flat on the short-leg (minus) side.
  const rim = new THREE.Shape();
  rim.absarc(0, 0, 0.29, -PI + 0.52, PI - 0.52, false);
  rim.closePath();
  g.add(live(mesh(slab(rim, 0.1, 0.012, 32), lens)));
  const core = live(
    mesh(
      new THREE.SphereGeometry(0.1, 16, 12),
      new THREE.MeshBasicMaterial({
        color: 0xff5038,
        transparent: true,
        opacity: 0,
      }),
      [0, 0.52, 0],
    ),
  );
  core.castShadow = false;
  g.add(core);
  // Inside: anvil with its cup, and the thinner post.
  g.add(
    mesh(box(0.14, 0.24, 0.05, 0.01), M.steel(), [-0.05, 0.36, 0]),
    mesh(cyl(0.06, 0.05, 20, 0.08), M.steel(), [-0.04, 0.5, 0]),
  );
  g.add(mesh(box(0.05, 0.3, 0.05, 0.01), M.steel(), [0.09, 0.36, 0]));
  g.add(
    mesh(box(0.05, 2.5, 0.05, 0), M.tin(), [-0.127, -1.2, 0]),
    mesh(box(0.05, 2.8, 0.05, 0), M.tin(), [0.127, -1.35, 0]),
  );
  const light = new THREE.PointLight(hex, 0, 14, 1.6);
  light.position.y = 1.7;
  g.add(live(light));
  const halo = live(
    new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: paint(128, 128, (c) => {
          const q = c.createRadialGradient(64, 64, 2, 64, 64, 64);
          q.addColorStop(0, "rgba(255,255,255,1)");
          q.addColorStop(0.25, "rgba(255,255,255,.35)");
          q.addColorStop(1, "rgba(255,255,255,0)");
          c.fillStyle = q;
          c.fillRect(0, 0, 128, 128);
        }),
        color: hex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0,
      }),
    ),
  );
  halo.position.y = 0.52;
  halo.scale.setScalar(3);
  g.add(halo);
  return {
    group: weld(g),
    light,
    glow(v: number) {
      const over = Math.min(1, Math.max(0, v - 1) / 2.5);
      lens.color.lerpColors(unlit, lit, Math.min(1, v * 1.4));
      lens.emissiveIntensity = v * 0.9;
      lens.opacity = 0.72 + 0.2 * Math.min(1, v);
      const c = core.material as THREE.MeshBasicMaterial;
      c.color.setHex(0xff5038).lerp(white, over);
      c.opacity = Math.min(1, v * 0.9);
      light.intensity = v * 7;
      const h = halo.material as THREE.SpriteMaterial;
      h.color.lerpColors(lit, white, over * 0.45);
      h.opacity = Math.min(0.95, v * 0.7);
      halo.scale.setScalar(1.6 + v * 1.9);
    },
    burn() {
      lens.color.setHex(0x2a1512);
      lens.emissiveIntensity = 0;
      lens.opacity = 0.9;
      (core.material as THREE.MeshBasicMaterial).opacity = 0;
      light.intensity = 0;
      (halo.material as THREE.SpriteMaterial).opacity = 0;
    },
  };
}
