/**
 * The guide's structure: chapters, levels and its fixes. Each fix is an H3
 * in the post with a `<Level>` tag above it; a test keeps this list and the
 * post's headings in step.
 */

export type Level = "start" | "level-up" | "advanced";

export const LEVELS: readonly { id: Level; label: string }[] = [
  { id: "start", label: "Start here" },
  { id: "level-up", label: "Level up" },
  { id: "advanced", label: "Advanced" },
];

export const levelLabel = (level: Level) =>
  LEVELS.find((l) => l.id === level)?.label ?? level;

export type ChapterId =
  "device" | "secrets" | "agents" | "deps" | "ci" | "servers";

export const CHAPTERS: readonly {
  id: ChapterId;
  name: string;
  href: string;
  /** One line under the chapter heading: what the reader will do. */
  doing: string;
}[] = [
  {
    id: "device",
    name: "Your device",
    href: "#1-your-device",
    doing:
      "Make what sits on your laptop worth less to a thief: lock your SSH key, protect the accounts that publish, and trim extensions.",
  },
  {
    id: "secrets",
    name: "Secrets",
    href: "#2-secrets",
    doing:
      "Find the secrets already on your machine, move them into a manager, and know what to rotate when someone leaves.",
  },
  {
    id: "agents",
    name: "AI agents",
    href: "#3-ai-agents-and-mcp-servers",
    doing:
      "Write down the rules your agent follows, keep approvals on, and keep secrets out of its reach.",
  },
  {
    id: "deps",
    name: "Dependencies",
    href: "#4-dependencies",
    doing:
      "Wait a few days before installing new versions, and install exactly what your lockfile says.",
  },
  {
    id: "ci",
    name: "GitHub and CI",
    href: "#5-github-and-ci",
    doing:
      "Pin what your workflows run, give them little permission, and put a review in front of production.",
  },
  {
    id: "servers",
    name: "Servers",
    href: "#6-servers-and-production",
    doing:
      "Allow keys only, patch automatically, and give server access an end date.",
  },
];

export type Fix = {
  /** Short name, for picking fixes in the figures below. */
  id: string;
  chapter: ChapterId;
  level: Level;
  /** Same text as the H3 in the post. */
  title: string;
  href: string;
};

const fix = (
  chapter: ChapterId,
  level: Level,
  id: string,
  title: string,
  href: string,
): Fix => ({ id, chapter, level, title, href: `#${href}` });

export const FIXES: readonly Fix[] = [
  fix(
    "device",
    "start",
    "ssh-passphrase",
    "Put a passphrase on your SSH keys",
    "put-a-passphrase-on-your-ssh-keys",
  ),
  fix(
    "device",
    "start",
    "device-basics",
    "Turn on disk encryption, updates and a screen lock",
    "turn-on-disk-encryption-updates-and-a-screen-lock",
  ),
  fix(
    "device",
    "start",
    "passkeys",
    "Use passkeys for the accounts that publish",
    "use-passkeys-for-the-accounts-that-publish",
  ),
  fix(
    "device",
    "start",
    "extension-updates",
    "Turn off automatic extension updates",
    "turn-off-automatic-extension-updates",
  ),
  fix(
    "device",
    "level-up",
    "hardware-keys",
    "Keep SSH keys in hardware",
    "keep-ssh-keys-in-hardware",
  ),
  fix(
    "device",
    "level-up",
    "signed-commits",
    "Sign your commits",
    "sign-your-commits",
  ),
  fix(
    "device",
    "level-up",
    "cloud-sso",
    "Use cloud logins that expire",
    "use-cloud-logins-that-expire",
  ),
  fix(
    "device",
    "level-up",
    "old-tokens",
    "Clean out old tokens",
    "clean-out-old-tokens",
  ),
  fix(
    "device",
    "level-up",
    "network-filter",
    "See which apps connect to the internet",
    "see-which-apps-connect-to-the-internet",
  ),
  fix(
    "device",
    "advanced",
    "throwaway-machine",
    "Open unfamiliar code in a throwaway machine",
    "open-unfamiliar-code-in-a-throwaway-machine",
  ),

  fix(
    "secrets",
    "start",
    "scan-machine",
    "Find the secrets already on your machine",
    "find-the-secrets-already-on-your-machine",
  ),
  fix(
    "secrets",
    "start",
    "secrets-manager",
    "Pick a secrets manager",
    "pick-a-secrets-manager",
  ),
  fix(
    "secrets",
    "start",
    "secret-references",
    "Commit references, not values",
    "commit-references-not-values",
  ),
  fix(
    "secrets",
    "start",
    "pre-commit-scan",
    "Scan before you commit",
    "scan-before-you-commit",
  ),
  fix(
    "secrets",
    "start",
    "scoped-logins",
    "Scope each login to one project",
    "scope-each-login-to-one-project",
  ),
  fix(
    "secrets",
    "level-up",
    "offboarding",
    "Know what to rotate when someone leaves",
    "know-what-to-rotate-when-someone-leaves",
  ),
  fix(
    "secrets",
    "level-up",
    "app-identity",
    "Give each app its own identity",
    "give-each-app-its-own-identity",
  ),
  fix(
    "secrets",
    "level-up",
    "client-containers",
    "Run client projects in their own container",
    "run-client-projects-in-their-own-container",
  ),
  fix(
    "secrets",
    "advanced",
    "client-bundles",
    "Keep real keys out of client bundles",
    "keep-real-keys-out-of-client-bundles",
  ),

  fix(
    "agents",
    "start",
    "agent-rules",
    "Write the safety rules down",
    "write-the-safety-rules-down",
  ),
  fix(
    "agents",
    "start",
    "agent-approvals",
    "Keep the approvals on",
    "keep-the-approvals-on",
  ),
  fix(
    "agents",
    "level-up",
    "agent-sandbox",
    "Sandbox the agent",
    "sandbox-the-agent",
  ),
  fix(
    "agents",
    "level-up",
    "mcp-servers",
    "Treat MCP servers like dependencies",
    "treat-mcp-servers-like-dependencies",
  ),
  fix(
    "agents",
    "level-up",
    "agent-review",
    "Point the agent at your own code",
    "point-the-agent-at-your-own-code",
  ),
  fix(
    "agents",
    "advanced",
    "agents-in-ci",
    "Limit agents in CI",
    "limit-agents-in-ci",
  ),

  fix(
    "deps",
    "start",
    "cooldown",
    "Cooldown period: wait a few days",
    "cooldown-period-wait-a-few-days",
  ),
  fix(
    "deps",
    "start",
    "lockfiles",
    "Install exactly what the lockfile says",
    "install-exactly-what-the-lockfile-says",
  ),
  fix(
    "deps",
    "level-up",
    "install-scripts",
    "Block install scripts you didn't approve",
    "block-install-scripts-you-didnt-approve",
  ),
  fix(
    "deps",
    "level-up",
    "package-exists",
    "Check that a package exists before you install it",
    "check-that-a-package-exists-before-you-install-it",
  ),
  fix(
    "deps",
    "level-up",
    "patch-fast",
    "Patch known vulnerabilities fast",
    "patch-known-vulnerabilities-fast",
  ),
  fix(
    "deps",
    "advanced",
    "dependency-review",
    "Scan new dependencies in review",
    "scan-new-dependencies-in-review",
  ),

  fix(
    "ci",
    "start",
    "pin-actions",
    "Pin actions to a full commit SHA",
    "pin-actions-to-a-full-commit-sha",
  ),
  fix(
    "ci",
    "start",
    "no-permissions",
    "Start every workflow with no permissions",
    "start-every-workflow-with-no-permissions",
  ),
  fix(
    "ci",
    "level-up",
    "prod-gate",
    "Protect production deploys",
    "protect-production-deploys",
  ),
  fix(
    "ci",
    "level-up",
    "oidc",
    "Use OIDC instead of stored cloud keys",
    "use-oidc-instead-of-stored-cloud-keys",
  ),
  fix(
    "ci",
    "level-up",
    "no-prt",
    "Avoid pull_request_target",
    "avoid-pull_request_target",
  ),
  fix(
    "ci",
    "level-up",
    "workflow-linter",
    "Run a workflow linter",
    "run-a-workflow-linter",
  ),
  fix(
    "ci",
    "advanced",
    "trusted-publishing",
    "Publish without tokens",
    "publish-without-tokens",
  ),

  fix(
    "servers",
    "start",
    "ssh-keys-only",
    "Allow SSH with keys only",
    "allow-ssh-with-keys-only",
  ),
  fix(
    "servers",
    "start",
    "auto-updates",
    "Turn on automatic security updates",
    "turn-on-automatic-security-updates",
  ),
  fix(
    "servers",
    "start",
    "vps-ready",
    "Harden a fresh server with vps-ready",
    "harden-a-fresh-server-with-vps-ready",
  ),
  fix(
    "servers",
    "level-up",
    "key-expiry",
    "Give server keys an end date",
    "give-server-keys-an-end-date",
  ),
  fix(
    "servers",
    "level-up",
    "close-ssh",
    "Close the SSH port",
    "close-the-ssh-port",
  ),
  fix(
    "servers",
    "level-up",
    "platform-keys",
    "Cap the keys you leave on platforms",
    "cap-the-keys-you-leave-on-platforms",
  ),
  fix(
    "servers",
    "level-up",
    "post-quantum",
    "Post-quantum: migrate where needed",
    "post-quantum-migrate-where-needed",
  ),
  fix(
    "servers",
    "advanced",
    "image-digests",
    "Pin images by digest",
    "pin-images-by-digest",
  ),
];

const fixById = (id: string) => {
  const found = FIXES.find((f) => f.id === id);
  if (!found) throw new Error(`Unknown fix: ${id}`);
  return found;
};

export type Habit = {
  id: "disk" | "short" | "human";
  title: string;
  line: string;
  fixes: Fix[];
};

/** The rule's three habits, each with the fixes that serve it most directly. */
export const HABITS: readonly Habit[] = [
  {
    id: "disk",
    title: "Fewer secrets on disk",
    line: "A stolen copy holds little.",
    fixes: ["ssh-passphrase", "scan-machine", "secret-references"].map(fixById),
  },
  {
    id: "short",
    title: "Short-lived access",
    line: "What is stolen stops working soon.",
    fixes: ["cloud-sso", "oidc", "key-expiry"].map(fixById),
  },
  {
    id: "human",
    title: "A human before prod",
    line: "One stolen login isn't enough to ship.",
    fixes: ["prod-gate", "agent-approvals", "trusted-publishing"].map(fixById),
  },
];

/** Fixes that make a compromise less likely in the first place. */
export const FEWER_WAYS_IN: readonly Fix[] = [
  "cooldown",
  "pin-actions",
  "passkeys",
].map(fixById);

type TryStep = {
  title: string;
  line: string;
  href: string;
  command?: string;
  /** Where the command goes, when it's a config line. */
  where?: string;
};

const hrefOf = (id: string) => fixById(id).href;

/** The first three steps, and the project-level ones that come after. */
export const TRY_IT: { first: TryStep[]; next: TryStep[] } = {
  first: [
    {
      title: "Put a passphrase on your SSH key",
      line: "A copied key file then needs the passphrase too.",
      command: "ssh-keygen -p -f ~/.ssh/id_ed25519",
      href: hrefOf("ssh-passphrase"),
    },
    {
      title: "Find live secrets on your laptop",
      line: "Rotate each one at the provider, then delete the local copy.",
      command: "trufflehog filesystem ~ --results=verified",
      href: hrefOf("scan-machine"),
    },
    {
      title: "Add a package cooldown",
      line: "New versions wait a few days before you install them.",
      command: "min-release-age=3",
      where: ".npmrc",
      href: hrefOf("cooldown"),
    },
  ],
  next: [
    {
      title: "Pin GitHub Actions to a full commit SHA",
      line: "A moved tag can't change what your workflow runs.",
      command: "pinact run",
      href: hrefOf("pin-actions"),
    },
    {
      title: "Start every workflow with no permissions",
      line: "Grant each job only what it needs.",
      command: "permissions: {}",
      href: hrefOf("no-permissions"),
    },
    {
      title: "Protect production deploys",
      line: "With this in place, only reviewed code on main can use the production secrets.",
      command: "environment: production",
      href: hrefOf("prod-gate"),
    },
  ],
};
