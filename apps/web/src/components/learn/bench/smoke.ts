import * as THREE from "three";
import type { V3 } from "./geo";
import { paint, rng } from "./materials";

/** A few grey wisps that rise and thin out. `tick` is true until they're gone. */
export function createSmoke(at: V3, size: number) {
  const random = rng(11);
  const group = new THREE.Group();
  group.position.set(...at);
  const map = paint(64, 64, (c) => {
    const soft = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    soft.addColorStop(0, "rgba(255,255,255,.8)");
    soft.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = soft;
    c.fillRect(0, 0, 64, 64);
  });
  const puffs = Array.from({ length: 16 }, (_, i) => {
    const material = new THREE.SpriteMaterial({
      map,
      color: 0x8a847c,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(material);
    group.add(sprite);
    return { sprite, born: i * 0.13, dx: random() - 0.5, dz: random() - 0.5 };
  });
  let t = 0;
  return {
    group,
    tick(dt: number) {
      t += dt;
      for (const { sprite, born, dx, dz } of puffs) {
        const age = t - born;
        if (age < 0 || age > 2.4) {
          sprite.material.opacity = 0;
          continue;
        }
        const curl = Math.sin(age * 3 + born * 2) * age * 0.4;
        sprite.position
          .set(dx * age + curl, age * 2.6, dz * age)
          .multiplyScalar(size);
        sprite.scale.setScalar(size * (0.3 + age * 0.8));
        sprite.material.opacity = 0.34 * Math.sin((age / 2.4) * Math.PI);
      }
      return t < 5;
    },
  };
}
