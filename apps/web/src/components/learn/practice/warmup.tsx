import { Children, isValidElement, type ReactNode } from "react";
import { WarmupFrame } from "./warmup-frame";

/** `<Warmup>` around up to two `<Quiz>` from earlier lessons. */
export function Warmup({ children }: { children: ReactNode }) {
  const count = Children.toArray(children).filter(isValidElement).length;
  return <WarmupFrame count={count}>{children}</WarmupFrame>;
}
