/** Colour bands on a resistor: two digits, how many zeros, and how far off it may be. */
export const COLOURS = [
  { name: "black", hex: 0x17130f },
  { name: "brown", hex: 0x6a3413 },
  { name: "red", hex: 0xc4201c },
  { name: "orange", hex: 0xe8681a },
  { name: "yellow", hex: 0xf0c419 },
  { name: "green", hex: 0x1f8a43 },
  { name: "blue", hex: 0x1f55b5 },
  { name: "violet", hex: 0x7a3fa0 },
  { name: "grey", hex: 0x86878a },
  { name: "white", hex: 0xf2f1ec },
];
export const GOLD = { name: "gold", hex: 0xc79a3a };
/** The coat the bands are painted on. */
export const BODY = 0xd9b98a;

export const css = (hex: number) => `#${hex.toString(16).padStart(6, "0")}`;

type Digits = [number, number, number];

/** 220 → [2, 2, 1]. For 10 Ω and up. */
export function digits(ohms: number): Digits {
  const zeros = Math.floor(Math.log10(ohms)) - 1;
  const two = Math.round(ohms / 10 ** zeros);
  return [Math.floor(two / 10), two % 10, zeros];
}
/** [4, 7, 1] → 470 */
export const toOhms = ([a, b, zeros]: Digits) => (a * 10 + b) * 10 ** zeros;

const UNITS: [number, string][] = [
  [1e9, "GΩ"],
  [1e6, "MΩ"],
  [1000, "kΩ"],
];
/** 2200 → "2.2 kΩ" */
export function ohms(value: number) {
  const [size, unit] = UNITS.find(([least]) => value >= least) ?? [1, "Ω"];
  return `${Number((value / size).toPrecision(3))} ${unit}`;
}

/** 10000 → "10,000 Ω" */
export const inOhms = (value: number) => `${value.toLocaleString("en")} Ω`;

/** 1 → "1 zero" */
export const zeros = (n: number) => `${n || "no"} zero${n === 1 ? "" : "s"}`;

/** Each band's colour, and what it says. */
export function bands(value: number) {
  const [a, b, end] = digits(value);
  const band = (digit: number, says: string) => ({
    name: COLOURS[digit].name,
    hex: css(COLOURS[digit].hex),
    says,
  });
  return [
    band(a, String(a)),
    band(b, String(b)),
    band(end, zeros(end)),
    { name: GOLD.name, hex: css(GOLD.hex), says: "±5%" },
  ];
}
