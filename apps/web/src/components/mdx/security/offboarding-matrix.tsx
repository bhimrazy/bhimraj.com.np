"use client";

import { useState } from "react";
import { ControlBar, Segmented } from "@/components/mdx/controls";
import { Narration } from "@/components/mdx/figure";
import { cn } from "@/lib/utils";
import {
  ENVS,
  type Env,
  type Sharing,
  TEAM,
  toRotate,
} from "./field-guide-data";
import { Icon } from "./kit";

const OPTIONS = [
  { value: "pasted", label: "Pasted .env files" },
  { value: "manager", label: "A secrets manager" },
] as const;

const STORY: Record<Sharing, string> = {
  pasted:
    "Nobody knows who copied which .env, so every environment Sam might have seen has to be rotated.",
  manager:
    "Remove Sam once. The manager shows Sam could read dev and staging, so those are the only secrets to rotate.",
};

const joinAnd = (items: readonly string[]) =>
  items.length < 2
    ? items.join("")
    : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

function result(rotate: readonly Env[]) {
  const kept = ENVS.filter((env) => !rotate.includes(env));
  const line = `Rotate ${joinAnd(rotate)}.`;
  if (!kept.length) return line;
  const stays = joinAnd(kept);
  return `${line} ${stays[0]?.toUpperCase()}${stays.slice(1)} ${kept.length > 1 ? "stay" : "stays"}.`;
}

const RESET =
  "block font-mono text-xs font-normal tracking-normal normal-case text-site-text-secondary";

type Cell = "unknown" | "read" | "none" | "rotate";

function Mark({ cell }: { cell: Cell }) {
  if (cell === "rotate")
    return (
      <span className="font-mono text-xs text-site-accent-text">rotate</span>
    );
  if (cell === "read")
    return (
      <>
        <Icon name="check" className="mx-auto text-site-text-secondary" />
        <span className="sr-only">can read</span>
      </>
    );
  if (cell === "none")
    return (
      <>
        <span aria-hidden="true" className="text-site-text-tertiary">
          –
        </span>
        <span className="sr-only">no access</span>
      </>
    );
  return (
    <>
      <span aria-hidden="true" className="font-mono text-site-text-tertiary">
        ?
      </span>
      <span className="sr-only">unknown</span>
    </>
  );
}

/** Who holds which environment's secrets, and what Sam's leaving forces you to rotate. */
export function OffboardingMatrix() {
  const [sharing, setSharing] = useState<Sharing>("pasted");
  const rotate = toRotate(sharing);

  const cell = (person: (typeof TEAM)[number], env: Env): Cell => {
    if (person.leaving && rotate.includes(env)) return "rotate";
    if (sharing === "pasted") return "unknown";
    return person.envs.includes(env) ? "read" : "none";
  };

  return (
    <div>
      <ControlBar className="mb-5">
        <Segmented
          label="How the team shares secrets"
          value={sharing}
          options={OPTIONS}
          onChange={setSharing}
        />
      </ControlBar>

      <div className="overflow-hidden rounded-lg border border-site-border">
        <table className="w-full table-fixed border-collapse">
          <caption className="sr-only">
            Which environments each person can read, and what to rotate when Sam
            leaves
          </caption>
          {/* The post styles tables with unlayered rules (mono, uppercase,
              wide padding). Cells drop that padding with `p-0!`, and an
              inner block sets its own type. */}
          <thead className="bg-site-bg-secondary">
            <tr>
              <th scope="col" className="w-[34%] p-0! text-left">
                <span className={cn(RESET, "px-3 py-2")}>person</span>
              </th>
              {ENVS.map((env) => (
                <th key={env} scope="col" className="p-0!">
                  <span className={cn(RESET, "px-1 py-2")}>{env}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-site-border border-t border-site-border">
            {TEAM.map((person) => (
              <tr
                key={person.name}
                className={cn(person.leaving && "bg-site-accent-subtle")}
              >
                <th scope="row" className="p-0! text-left">
                  <span className={cn(RESET, "px-3 py-2.5")}>
                    <span className="block font-body text-sm font-medium text-site-text">
                      {person.name}
                    </span>
                    <span className="block text-site-text-tertiary">
                      {person.role}
                    </span>
                  </span>
                </th>
                {ENVS.map((env) => (
                  <td key={env} className="p-0! text-center">
                    <span className="flex min-h-14 items-center justify-center px-1">
                      <Mark cell={cell(person, env)} />
                    </span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-4 font-display text-lg text-site-text">
        {result(rotate)}
      </p>
      <Narration>{STORY[sharing]}</Narration>
    </div>
  );
}
