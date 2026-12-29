import { FEWER_WAYS_IN, type Fix, type Habit, HABITS } from "./guide-data";
import { Card, CardText, CardTitle, Icon, type IconName } from "./kit";

const HABIT_ICON: Record<Habit["id"], IconName> = {
  disk: "file",
  short: "clock",
  human: "user",
};

function FixLink({ fix }: { fix: Fix }) {
  return (
    <a
      href={fix.href}
      className="rounded-sm text-site-accent-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-site-accent"
    >
      {fix.title}
    </a>
  );
}

/** The guide's one rule, the three habits that follow from it, and the fixes for each. */
export function RuleMap() {
  return (
    <div>
      <p className="font-display text-xl font-medium text-balance text-site-text">
        Assume something you run gets compromised.
      </p>
      <p className="mt-1 font-display text-lg text-balance text-site-text-secondary">
        Give it little to steal, and make keys expire quickly.
      </p>

      <ul className="mt-5 grid gap-3 sm:grid-cols-3">
        {HABITS.map((habit) => (
          <Card as="li" key={habit.id} className="flex flex-col">
            <Icon
              name={HABIT_ICON[habit.id]}
              className="text-site-text-tertiary"
            />
            <CardTitle className="mt-3">{habit.title}</CardTitle>
            <CardText className="mt-1">{habit.line}</CardText>
            <ul className="mt-3 space-y-2 border-t border-site-border pt-3 text-sm leading-snug">
              {habit.fixes.map((fix) => (
                <li key={fix.id}>
                  <FixLink fix={fix} />
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </ul>

      <Card className="mt-3">
        <div className="flex items-center gap-2">
          <Icon name="shield" className="text-site-text-tertiary" />
          <CardTitle>Fewer ways in</CardTitle>
        </div>
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm leading-snug">
          {FEWER_WAYS_IN.map((fix) => (
            <li key={fix.id}>
              <FixLink fix={fix} />
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
