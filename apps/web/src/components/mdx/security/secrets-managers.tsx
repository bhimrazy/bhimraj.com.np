import { Card, CardTitle, Label, Note } from "./kit";

const GROUPS = [
  {
    name: "Self-host",
    tools: [
      {
        name: "Infisical",
        note: "MIT-licensed core; free cloud plan for 5 identities.",
      },
      { name: "OpenBao", note: "Open source fork of HashiCorp Vault." },
    ],
    tradeOff: "You run it, update it and back it up.",
  },
  {
    name: "Hosted",
    tools: [
      { name: "Doppler", note: "Free for 3 users." },
      { name: "Bitwarden Secrets Manager", note: "Free for 2 users." },
      { name: "1Password", note: "If you already pay for it." },
    ],
    tradeOff: "Someone else runs it. Check what the free tier covers.",
  },
  {
    name: "Encrypted in the repo",
    tools: [
      { name: "dotenvx", note: "Encrypted .env files." },
      { name: "SOPS", note: "Encrypted YAML, JSON and .env." },
    ],
    tradeOff:
      "No server, but removing a person means a new key and rotating the secrets.",
  },
];

/** Three kinds of secrets manager, with an example or two of each and the cost of choosing it. */
export function SecretsManagers() {
  return (
    <div>
      {/* Subgrid rows keep the trade-off lines level across the three cards. */}
      <ul className="grid gap-3 sm:grid-cols-3">
        {GROUPS.map((group) => (
          <Card
            as="li"
            key={group.name}
            className="grid content-start gap-3 sm:row-span-3 sm:grid-rows-subgrid"
          >
            <CardTitle>{group.name}</CardTitle>
            <ul className="space-y-3">
              {group.tools.map((tool) => (
                <li key={tool.name}>
                  <p className="text-sm font-medium text-site-text">
                    {tool.name}
                  </p>
                  <p className="text-sm leading-relaxed text-site-text-secondary">
                    {tool.note}
                  </p>
                </li>
              ))}
            </ul>
            <div className="border-t border-site-border pt-3">
              <Label>trade-off</Label>
              <p className="mt-1 text-sm leading-relaxed text-site-text">
                {group.tradeOff}
              </p>
            </div>
          </Card>
        ))}
      </ul>
      <Note>
        The tool matters less than the habits: one place, access per person,
        rotate often.
      </Note>
    </div>
  );
}
