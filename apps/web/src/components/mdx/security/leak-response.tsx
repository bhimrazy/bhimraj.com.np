import { Card, CardText, CardTitle, Flow, Icon, StepBadge } from "./kit";

const STEPS = [
  { title: "Revoke and rotate", text: "At the provider, first." },
  { title: "Check the logs", text: "Any use since the leak." },
  { title: "Clean up copies", text: "Git history, chat, docs, CI logs." },
  {
    title: "Fix the cause",
    text: "Move it to a manager, add a scanner rule.",
  },
];

/** What to do when a secret leaks, in order. */
export function LeakResponse() {
  return (
    <div>
      <Flow>
        {STEPS.map((step, i) => (
          <Card key={step.title} highlight={i === 0} className="sm:p-3">
            <StepBadge n={i + 1} highlight={i === 0} />
            <CardTitle className="mt-2">{step.title}</CardTitle>
            <CardText className="mt-1">{step.text}</CardText>
          </Card>
        ))}
      </Flow>
      <div className="mt-3 flex items-start gap-2 rounded-lg border border-site-border bg-site-bg-secondary p-3">
        <Icon name="alert" className="text-site-text-secondary" />
        <p className="text-sm leading-relaxed text-site-text">
          Malware still on the machine? Isolate the machine before you revoke
          tokens.
        </p>
      </div>
    </div>
  );
}
