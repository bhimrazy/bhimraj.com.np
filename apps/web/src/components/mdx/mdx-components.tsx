import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils";
import { CodeWalkthrough, Step } from "./code-walkthrough";
import { CopyButton } from "./copy-button";
import { RequestVsEvent } from "./events/request-vs-event";
import { Figure } from "./figure";
import { AgentRules } from "./security/agent-rules";
import { AttackPath } from "./security/attack-path";
import { BlastRadius } from "./security/blast-radius";
import { CompromiseChain } from "./security/compromise-chain";
import { CooldownWindow } from "./security/cooldown-window";
import { CveByYear } from "./security/cve-by-year";
import { EnvOnDisk } from "./security/env-on-disk";
import { ChapterStart, Level, TryIt, UseThisGuide } from "./security/guide";
import { KeyTheft } from "./security/key-theft";
import { LeakResponse } from "./security/leak-response";
import { LethalTrifecta } from "./security/lethal-trifecta";
import { NetworkFilter } from "./security/network-filter";
import { OffboardingMatrix } from "./security/offboarding-matrix";
import { OidcVsToken } from "./security/oidc-vs-token";
import { PostQuantum } from "./security/post-quantum";
import { ProdGate } from "./security/prod-gate";
import { RuleMap } from "./security/rule-map";
import { SecretsLadder } from "./security/secrets-ladder";
import { SecretsManagers } from "./security/secrets-managers";
import { TagVsSha } from "./security/tag-vs-sha";
import { TanStackSequence } from "./security/tanstack-sequence";
import { WorkflowPermissions } from "./security/workflow-permissions";
import { UNetExplorer } from "./unet/unet-explorer";
import { Shape, UNetTrace } from "./unet/unet-trace";

/** Code blocks get a copy button. */
function Pre({
  className,
  children,
  ...props
}: ComponentPropsWithoutRef<"pre">) {
  return (
    <pre className={cn("group relative", className)} {...props}>
      {children}
      <CopyButton />
    </pre>
  );
}

/** Components available by name inside blog `.mdx` posts. */
export const mdxComponents = {
  pre: Pre,
  Figure,
  CodeWalkthrough,
  Step,
  UNetExplorer,
  UNetTrace,
  Shape,
  RequestVsEvent,
  AttackPath,
  BlastRadius,
  KeyTheft,
  EnvOnDisk,
  CveByYear,
  CooldownWindow,
  TagVsSha,
  LethalTrifecta,
  CompromiseChain,
  RuleMap,
  NetworkFilter,
  SecretsLadder,
  SecretsManagers,
  OffboardingMatrix,
  AgentRules,
  WorkflowPermissions,
  ProdGate,
  OidcVsToken,
  TanStackSequence,
  PostQuantum,
  LeakResponse,
  Level,
  UseThisGuide,
  ChapterStart,
  TryIt,
};
