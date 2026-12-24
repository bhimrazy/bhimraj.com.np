import * as THREE from "three";
import { paint, rng } from "./materials";

/** Pale oak bench: long wavy fibres, pores and plank seams. */
export function oak() {
  const S = 1024;
  const r = rng(7);
  const draw = (bump: boolean) => (c: CanvasRenderingContext2D) => {
    c.fillStyle = bump ? "#808080" : "#b59a78";
    c.fillRect(0, 0, S, S);
    // Boards of different widths and tones, two to a row, with staggered joints.
    const rows = [0, 0.27, 0.47, 0.76, 1];
    for (let b = 0; b < 8; b++) {
      const p = b >> 1;
      const y0 = rows[p] * S;
      const ph = (rows[p + 1] - rows[p]) * S;
      const [j, k] = [
        [0.12, 0.68],
        [0.4, 0.93],
        [0.22, 0.79],
        [0.05, 0.52],
      ][p].map((q) => q * S);
      const board: [number, number][] =
        b % 2
          ? [[j, k]]
          : [
              [0, j],
              [k, S],
            ];
      c.save();
      c.beginPath();
      for (const [x0, x1] of board) c.rect(x0, y0, x1 - x0, ph);
      c.clip();
      if (!bump) {
        c.fillStyle = [
          "#b89c79",
          "#bfa583",
          "#ae9271",
          "#b99d79",
          "#b49671",
          "#bca17f",
          "#b1967a",
          "#bc9f7a",
        ][b];
        c.fillRect(0, y0, S, ph);
      }
      const phase = r() * 9;
      for (let i = 0; i < 150; i++) {
        const y = y0 + r() * ph;
        const a = 2 + r() * 9;
        const dark = r() > 0.42;
        c.strokeStyle = bump
          ? `rgba(${dark ? "40,40,40" : "190,190,190"},${0.05 + r() * 0.14})`
          : dark
            ? `rgba(92,68,44,${0.04 + r() * 0.13})`
            : `rgba(224,204,174,${0.05 + r() * 0.16})`;
        c.lineWidth = 0.5 + r() * 2.4;
        c.beginPath();
        // Whole periods across the tile, so it repeats without a seam.
        for (let x = 0; x <= S; x += 32) {
          const t = (x / S) * Math.PI * 2;
          const yy =
            y +
            Math.sin(t + phase + y * 0.012) * a +
            Math.sin(t * 3 + y * 0.03) * a * 0.25;
          x ? c.lineTo(x, yy) : c.moveTo(x, yy);
        }
        c.stroke();
      }
      for (let i = 0; i < 300; i++) {
        c.fillStyle = bump ? "rgba(20,20,20,.35)" : "rgba(84,54,28,.28)";
        c.fillRect(r() * S, y0 + r() * ph, 2 + r() * 6, 0.8);
      }
      c.restore();
      c.fillStyle = bump ? "#101010" : "rgba(58,36,18,.8)";
      c.fillRect(0, y0, S, 1.6);
      // The picture is stretched along the grain, so a joint is drawn thin.
      c.fillRect(b % 2 ? j : k, y0, 0.6, ph);
    }
  };
  const map = paint(S, S, draw(false));
  const bumpMap = paint(S, S, draw(true), false);
  for (const t of [map, bumpMap]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
  }
  return { map, bumpMap };
}
