import {
  Card,
  CardText,
  CardTitle,
  Flow,
  Icon,
  type IconName,
  Label,
  Note,
} from "./kit";

const STEPS: readonly {
  name: string;
  icon: IconName;
  /** Config the step depends on, shown in mono. */
  setting?: string;
  text?: string;
}[] = [
  { name: "Pull request", icon: "branch" },
  { name: "Review", icon: "user", text: "A ruleset requires it." },
  { name: "main", icon: "lock", text: "Protected branch." },
  {
    name: "Deploy job",
    icon: "server",
    setting: "environment: production",
    text: "Holds the prod secrets.",
  },
];

/** The one path to production secrets, and the path that a stolen login can't take. */
export function ProdGate() {
  return (
    <div>
      <Flow>
        {STEPS.map((step, i) => {
          const last = i === STEPS.length - 1;
          return (
            <Card key={step.name} highlight={last} className="sm:p-3">
              <Icon
                name={step.icon}
                className={
                  last ? "text-site-accent" : "text-site-text-tertiary"
                }
              />
              <CardTitle className="mt-2">{step.name}</CardTitle>
              {step.setting ? (
                <Label className="mt-1 text-site-accent-text">
                  {step.setting}
                </Label>
              ) : null}
              {step.text ? (
                <CardText className="mt-1">{step.text}</CardText>
              ) : null}
            </Card>
          );
        })}
      </Flow>

      {/* Phones put the cross beside both lines; wider screens read left to right. */}
      <div className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 rounded-lg border border-dashed border-site-border-hover p-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center">
        <p className="col-start-2 row-start-1 text-sm text-site-text sm:col-start-1">
          A workflow pushed to any other branch
        </p>
        <span className="col-start-1 row-span-2 row-start-1 flex size-6 items-center justify-center rounded-full border border-site-border-hover sm:col-start-2 sm:row-span-1">
          <Icon name="cross" className="size-3.5 text-site-text-secondary" />
          <span className="sr-only">is blocked:</span>
        </span>
        <p className="col-start-2 row-start-2 text-sm text-site-text-secondary sm:col-start-3 sm:row-start-1">
          can't use the production environment, so it can't read its secrets.
        </p>
      </div>

      <Note>
        One stolen login shouldn't be enough to ship code to production.
      </Note>
    </div>
  );
}
