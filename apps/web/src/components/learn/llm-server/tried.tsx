import { cn } from "@/lib/utils";

export type Try = {
  /** Sorts the rows, and marks the one now set. */
  key: number;
  setting: string;
  values: { text: string; ok: boolean }[];
};

// The article's table styles are unlayered, so undoing them takes `!`.
const cell = "py-1.5! pr-3! pl-0! text-left";
const words = "font-body! text-xs! tracking-normal! normal-case!";

/** Every setting tried so far, side by side, so the trade shows. */
export function Tried({
  columns,
  tries,
  current,
}: {
  columns: string[];
  tries: Try[];
  current: number;
}) {
  if (tries.length < 2) return null;
  return (
    <table className="w-full border-collapse text-left text-sm">
      <caption className="mb-1 text-left text-xs text-site-text-tertiary">
        What you tried
      </caption>
      <thead className="bg-transparent!">
        <tr>
          {columns.map((c) => (
            <th key={c} scope="col" className={cn(cell, words)}>
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {tries
          .toSorted((a, b) => b.key - a.key)
          .map((t) => (
            <tr
              key={t.key}
              className="border-t border-site-border dark:border-white/8"
            >
              <th
                scope="row"
                className={cn(
                  cell,
                  words,
                  t.key === current ? "text-site-text!" : "font-normal!",
                )}
              >
                {t.setting}
              </th>
              {t.values.map((v, i) => (
                <td
                  key={columns[i + 1]}
                  className={cn(
                    cell,
                    "font-mono text-xs tabular-nums",
                    v.ok ? "text-site-text" : "text-site-danger",
                  )}
                >
                  {v.text}
                  <span className="sr-only">
                    {v.ok ? ", kept" : ", broken"}
                  </span>
                </td>
              ))}
            </tr>
          ))}
      </tbody>
    </table>
  );
}
