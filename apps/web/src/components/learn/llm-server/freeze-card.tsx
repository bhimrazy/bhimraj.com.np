import { seconds } from "@/lib/llm-server/format";
import { judge, SPAN } from "@/lib/llm-server/pieces";
import { longestPause } from "@/lib/llm-server/run";
import { cn } from "@/lib/utils";
import { surface } from "../../surface";
import { lanesOf } from "./pieces-lanes";
import { Ribbon } from "./ribbon";

/** Course home: the last lab's two endings, drawn by the same simulation. */
export function FreezeCard() {
  return (
    <figure className={cn(surface, "space-y-6 p-5")}>
      <Case
        title="Someone pastes a long report, and your answer stops"
        piece={2048}
      />
      <Case title="The same report, read in small pieces" piece={128} />
      <figcaption className="text-xs leading-relaxed text-pretty text-site-text-tertiary">
        Amber marks are your words arriving. Blue is the server reading the
        report. In the last lab you find a size that works.
      </figcaption>
    </figure>
  );
}

function Case({ title, piece }: { title: string; piece: number }) {
  const { result } = judge(piece);
  return (
    <div>
      <p className="text-sm leading-snug font-medium text-pretty text-site-text">
        {title}
      </p>
      <p className="mt-0.5 mb-3 font-mono text-2xs text-site-text-secondary">
        longest pause {seconds(longestPause(result.people[0]))}
      </p>
      <Ribbon lanes={lanesOf(result).slice(0, 2)} span={SPAN} now={SPAN} />
    </div>
  );
}
