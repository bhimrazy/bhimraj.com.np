import { cn } from "@/lib/utils";
import { Card, CardText, CardTitle, Label, Note, StepBadge } from "./kit";

/** Simplest first; the DOM keeps that order and the ladder draws it bottom up. */
const RUNGS = [
  { title: "Gitignored .env file", text: "Solo work, no real users." },
  {
    title: "Encrypted file in Git",
    text: "SOPS or dotenvx; the key becomes the secret.",
  },
  { title: "References from a manager", text: "Values injected at run time." },
  { title: "One identity per app", text: "Audit logs and rotation." },
  {
    title: "No stored secret",
    text: "OIDC in CI, SSO for cloud CLIs, SSH certificates.",
  },
];

// One step of indent per rung, so the list reads as a staircase.
const INDENT = [
  "",
  "ml-4 sm:ml-[7%]",
  "ml-8 sm:ml-[14%]",
  "ml-12 sm:ml-[21%]",
  "ml-16 sm:ml-[28%]",
];

/** Ways to store secrets, from the simplest to the safest. */
export function SecretsLadder() {
  return (
    <div>
      <Label className="text-right">
        safest <span aria-hidden="true">↑</span>
      </Label>
      <ol className="mt-2 flex flex-col-reverse gap-2">
        {RUNGS.map((rung, i) => (
          <Card
            as="li"
            key={rung.title}
            className={cn("flex items-start gap-3 sm:p-3", INDENT[i])}
          >
            <StepBadge n={i + 1} />
            <div className="min-w-0">
              <CardTitle>{rung.title}</CardTitle>
              <CardText>{rung.text}</CardText>
            </div>
          </Card>
        ))}
      </ol>
      <Label className="mt-2">simplest</Label>
      <Note>
        Most teams use two or three rungs at once. Climb one at a time.
      </Note>
    </div>
  );
}
