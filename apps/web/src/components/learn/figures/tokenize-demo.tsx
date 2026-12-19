import type { ReactNode } from "react";
import { Figure } from "@/components/mdx/figure";
import { Caption } from "./caption";
import { FIGURES } from "./captions";
import { DEMO_SENTENCE, tokenizeViews } from "./model";
import { TokenizeDemoView } from "./tokenize-demo-view";

/** Text → pieces → ids, by words and by the course's BPE after lesson 1.6's four merges. */
export function TokenizeDemo({
  text = DEMO_SENTENCE,
  label = FIGURES.TokenizeDemo.label,
  caption = FIGURES.TokenizeDemo.caption,
}: {
  text?: string;
  label?: string;
  caption?: ReactNode;
}) {
  return (
    <Figure label={label} caption={<Caption>{caption}</Caption>}>
      <TokenizeDemoView text={text} views={tokenizeViews(text)} />
    </Figure>
  );
}
