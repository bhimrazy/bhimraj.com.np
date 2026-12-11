import type { ReactNode } from "react";
import { Figure } from "@/components/mdx/figure";
import { Caption } from "./caption";
import { tokenizeViews } from "./model";
import { TokenizeDemoView } from "./tokenize-demo-view";

/** Text → pieces → ids, by words and by a tiny BPE trained on the same text. */
export function TokenizeDemo({
  text = "the cat sat on the mat",
  label = "What a tokenizer does",
  caption = "A tiny byte-pair encoder, trained on this one sentence. It merges a pair only when it appears at least twice. Real tokenizers learn tens of thousands of pieces from far more text.",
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
