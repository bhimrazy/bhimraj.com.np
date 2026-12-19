import { Card, CardText, CardTitle, Flow, Label, Note, StepBadge } from "./kit";

const STEPS = [
  {
    when: "Done for you",
    title: "Connections",
    text: "SSH on OpenSSH 9.0 or later. HTTPS on Vercel and Cloudflare.",
  },
  {
    when: "Check",
    title: "Old servers and runtimes",
    text: "Ubuntu 22.04 ships OpenSSH 8.9. Node.js 20 or older. The APIs you call.",
    highlight: true,
  },
  {
    when: "Later",
    title: "Keys and certificates",
    text: "Post-quantum SSH keys are stable in OpenSSH 10.6. Public certificates are expected in 2027.",
  },
];

/** What post-quantum crypto asks of you: done, to check, and later. */
export function PostQuantum() {
  return (
    <div>
      <Flow>
        {STEPS.map((step, i) => (
          <Card key={step.title} highlight={step.highlight}>
            <div className="flex items-center gap-2">
              <StepBadge n={i + 1} highlight={step.highlight} />
              <Label className={step.highlight ? "text-site-accent-text" : ""}>
                {step.when}
              </Label>
            </div>
            <CardTitle className="mt-3">{step.title}</CardTitle>
            <CardText className="mt-1">{step.text}</CardText>
          </Card>
        ))}
      </Flow>
      <Note>Keep things updated, and migrate where needed.</Note>
    </div>
  );
}
