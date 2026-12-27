/** What a part is, shown in the panel. Facts, never instructions. */
export type Card = {
  title: string;
  does: string;
  /** About this very one. */
  detail?: string;
  /** A resistor's stripes: each colour, and what it says. */
  stripes?: { hex: string; name: string; says: string }[];
  /** Where to read more. */
  more?: { text: string; run: () => void };
};

/** The words of a card, to be read out. */
export const cardText = ({ title, does, stripes = [], detail }: Card) =>
  [
    `${title}.`,
    does,
    stripes.length > 0 &&
      `Stripes: ${stripes.map((s) => `${s.name} ${s.says}`).join(", ")}.`,
    detail,
  ]
    .filter(Boolean)
    .join(" ");
