import { Card, CardText, Code, Label, Note } from "./kit";

function Heading({ children }: { children: string }) {
  return <p className="font-mono text-sm text-site-text">{children}</p>;
}

const WRITE_ALL = [
  "push commits",
  "create releases",
  "comment on issues and pull requests",
  "request an OIDC token",
];

const JOBS = [
  {
    name: "test",
    grants: [{ scope: "contents: read", does: "read the code" }],
  },
  {
    name: "deploy",
    grants: [
      { scope: "contents: read", does: "read the code" },
      { scope: "id-token: write", does: "request an OIDC token for this job" },
    ],
  },
];

/** What a compromised step can do with the workflow's GITHUB_TOKEN, broad vs per-job grants. */
export function WorkflowPermissions() {
  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Card>
          <Heading>permissions: write-all</Heading>
          <Label className="mt-3">a compromised step's GITHUB_TOKEN can</Label>
          <ul className="mt-2 space-y-1.5">
            {WRITE_ALL.map((can) => (
              <li key={can} className="flex gap-2">
                <span
                  aria-hidden="true"
                  className="mt-2.5 h-px w-2 shrink-0 bg-site-text-tertiary"
                />
                <CardText>{can}</CardText>
              </li>
            ))}
          </ul>
        </Card>

        <Card highlight>
          <Heading>{"permissions: {}"}</Heading>
          <Label className="mt-3">and one grant per job</Label>
          <ul className="mt-2 space-y-2">
            {JOBS.map((job) => (
              <li
                key={job.name}
                className="rounded-md border border-site-border bg-site-card p-3"
              >
                <p className="font-mono text-xs text-site-text-secondary">
                  job: {job.name}
                </p>
                <ul className="mt-2 space-y-2">
                  {job.grants.map((g) => (
                    <li key={g.scope}>
                      <Code>{g.scope}</Code>
                      <CardText className="mt-0.5">{g.does}</CardText>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <Note>A compromised step can only do what its job was granted.</Note>
    </div>
  );
}
