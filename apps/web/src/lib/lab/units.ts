/** Keeps a number and its unit on one line: "20 mA". */
export const keepUnits = (text: string) =>
  text.replace(/(\d) (?=(?:m?A|V|[GMk]?Ω|cm|mm|s)(?![a-z]))/g, "$1\u00a0");
