import { cn } from "@/lib/utils";
import { Card, CardText, Flow, Label } from "./kit";

const ROWS = [
  {
    name: "Stored token",
    steps: [
      "Token saved in CI secrets",
      "Works for months, until someone revokes it",
      "Anyone who reads it can deploy",
    ],
  },
  {
    name: "OIDC",
    steps: [
      "GitHub job",
      "Signed ID token: repo, branch, environment",
      "Your cloud checks its policy",
      "Access token for this job only; expires in minutes",
    ],
    highlight: true,
  },
];

/** A long-lived token in CI secrets vs a short-lived one minted per job. */
export function OidcVsToken() {
  return (
    <div className="space-y-3">
      {ROWS.map((row) => (
        <section
          key={row.name}
          aria-label={row.name}
          className={cn(
            "rounded-xl border p-3",
            row.highlight
              ? "border-site-accent bg-site-accent-subtle"
              : "border-site-border",
          )}
        >
          <Label
            className={cn("mb-2", row.highlight && "text-site-accent-text")}
          >
            {row.name}
          </Label>
          <Flow>
            {row.steps.map((step) => (
              <Card key={step} className="sm:p-3">
                <CardText className="text-site-text">{step}</CardText>
              </Card>
            ))}
          </Flow>
        </section>
      ))}
    </div>
  );
}
