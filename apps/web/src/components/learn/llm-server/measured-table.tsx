import { MEASURED, stepMs } from "@/lib/llm-server/cost";
import { count, seconds } from "@/lib/llm-server/format";

type Row = { what: string; rule: number; real: readonly number[] };

const pause = MEASURED.pause.find((p) => p.piece === 128);
const rows: Row[] = [
  ...MEASURED.write.map((w) => ({
    what: `Write one word for ${w.people === 1 ? "one person" : `${w.people} people`}`,
    rule: stepMs(w.people),
    real: [w.ms],
  })),
  ...MEASURED.read
    .filter((r) => r.tokens === 64 || r.tokens === 512)
    .map((r) => ({
      what: `Read ${r.tokens} tokens`,
      rule: stepMs(r.tokens),
      real: [r.ms],
    })),
  ...MEASURED.reread.toReversed().map((r) => ({
    what: `Read ${count(r.tokens)} tokens of a second prompt`,
    rule: stepMs(r.tokens),
    real: r.ms,
  })),
  ...(pause
    ? [
        {
          what: "Pause while someone's report is read 128 tokens at a time",
          rule: stepMs(pause.piece + 1),
          real: pause.ms,
        },
      ]
    : []),
];

const short = (ms: number) => (ms < 100 ? `${Math.round(ms)} ms` : seconds(ms));

/** "4.2–4.5 s", or one time when both ends round to the same. */
function range(ms: readonly number[]) {
  const ends = [...new Set(ms.map(short))];
  return ends.length === 2
    ? `${ends[0].replace(/ m?s$/, "")}–${ends[1]}`
    : ends[0];
}

/** What the labs' rule says beside what the machine did. */
export function MeasuredTable() {
  return (
    <table className="w-full border-collapse text-left text-sm">
      <caption className="mb-3 text-left text-xs leading-relaxed text-pretty text-site-text-tertiary">
        Qwen3-4B (Q4_K_M) with llama.cpp on an Apple M4 with 24 GB, 24 December
        2026. Other programs were running, so a single time can be off by 10%.
      </caption>
      <thead>
        <tr className="text-xs text-site-text-secondary">
          <th scope="col" className="py-2 pr-4 font-medium">
            What the server does
          </th>
          <th scope="col" className="py-2 pr-4 text-right font-medium">
            The rule
          </th>
          <th scope="col" className="py-2 text-right font-medium">
            Measured
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr
            key={r.what}
            className="border-t border-site-border dark:border-white/8"
          >
            <th
              scope="row"
              className="py-2 pr-4 font-normal text-pretty text-site-text"
            >
              {r.what}
            </th>
            <td className="py-2 pr-4 text-right font-mono text-xs whitespace-nowrap text-site-text-secondary tabular-nums">
              {short(r.rule)}
            </td>
            <td className="py-2 text-right font-mono text-xs whitespace-nowrap text-site-text tabular-nums">
              {range(r.real)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
