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

type Hop = { name: string; icon: IconName; text: string };

/** Two 2026 chains; `via[i]` is what carried the attack from hop i to hop i+1. */
const CHAINS: readonly {
  when: string;
  hops: readonly Hop[];
  via: readonly string[];
}[] = [
  {
    when: "March 2026",
    hops: [
      {
        name: "Trivy",
        icon: "shield",
        text: "Security scanner. Release and action tags repointed, 19 Mar.",
      },
      {
        name: "LiteLLM's CI",
        icon: "ci",
        text: "Installed Trivy without pinning a version.",
      },
      {
        name: "LiteLLM on PyPI",
        icon: "package",
        text: "Two malicious releases, 24 Mar.",
      },
    ],
    via: ["poisoned scanner reads the PyPI token", ""],
  },
  {
    when: "May 2026",
    hops: [
      {
        name: "TanStack",
        icon: "package",
        text: "84 malicious npm versions, 11 May.",
      },
      {
        name: "Nx Console 18.95.0",
        icon: "laptop",
        text: "On Microsoft's marketplace for 18 minutes, 18 May.",
      },
      {
        name: "GitHub",
        icon: "branch",
        text: "About 3,800 internal repositories, 20 May. GitHub called the attacker's count “directionally consistent”.",
      },
    ],
    via: [
      "GitHub CLI token from an Nx Console developer's machine",
      "reached a GitHub employee's laptop",
    ],
  },
];

/** Two supply-chain chains from 2026, each hop riding on a token from the last. */
export function CompromiseChain() {
  return (
    <div>
      {/* Subgrid rows line the two chains up hop for hop from `sm:` up. */}
      <div className="grid gap-6 sm:grid-cols-2 sm:gap-x-4 sm:gap-y-2">
        {CHAINS.map((chain) => (
          <section
            key={chain.when}
            aria-label={chain.when}
            className="grid gap-2 sm:row-span-6 sm:grid-rows-subgrid"
          >
            <Label>{chain.when}</Label>
            <Flow
              stack
              via={chain.via}
              className="sm:row-span-5 sm:grid-rows-subgrid"
            >
              {chain.hops.map((hop, i) => (
                <Card key={hop.name} highlight={i === chain.hops.length - 1}>
                  <div className="flex items-center gap-2">
                    <Icon
                      name={hop.icon}
                      className={
                        i === chain.hops.length - 1
                          ? "text-site-accent"
                          : "text-site-text-tertiary"
                      }
                    />
                    <CardTitle>{hop.name}</CardTitle>
                  </div>
                  <CardText className="mt-1">{hop.text}</CardText>
                </Card>
              ))}
            </Flow>
          </section>
        ))}
      </div>
      <Note>Each hop used a token stolen in the hop before.</Note>
    </div>
  );
}
