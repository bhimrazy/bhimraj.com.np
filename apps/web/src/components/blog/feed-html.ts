import { MDXContent } from "@content-collections/mdx/react";
import { createElement, Fragment, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  type ChapterId,
  CHAPTERS,
  type Level,
  levelLabel,
  TRY_IT,
} from "@/components/mdx/security/guide-data";

const nothing = () => null;

/**
 * A post's compiled MDX as static HTML for feed readers, rendered at build
 * time (Next won't bundle react-dom/server into a route). Interactive figures
 * can't run in a reader, so each becomes its caption plus a link to the post;
 * a code walkthrough keeps its code and step text. A component missing here
 * fails the build, so new figures must be listed.
 */
export function feedHtml(mdx: string, postPath: string): string {
  // Caption-less figures (chapter markers) carry nothing a reader needs.
  const onSite = ({ caption }: { caption?: ReactNode }) =>
    caption == null
      ? null
      : createElement(
          "p",
          null,
          createElement(
            "em",
            null,
            caption,
            " ",
            createElement(
              "a",
              { href: postPath },
              "See the interactive figure on the site.",
            ),
          ),
        );
  const passThrough = ({ children }: { children?: ReactNode }) =>
    createElement(Fragment, null, children);
  const step = ({ title, children }: { title: string; children?: ReactNode }) =>
    createElement(Fragment, null, createElement("h4", null, title), children);
  // The security guide's blocks, reduced to their text.
  const level = ({ of }: { of: Level }) =>
    createElement("p", null, createElement("em", null, levelLabel(of)));
  const chapterStart = ({
    chapter,
    children,
  }: {
    chapter: ChapterId;
    children?: ReactNode;
  }) =>
    createElement(
      Fragment,
      null,
      children,
      createElement("p", null, CHAPTERS.find((c) => c.id === chapter)?.doing),
    );
  const tryIt = ({ next = false }: { next?: boolean }) =>
    createElement(
      "ol",
      null,
      (next ? TRY_IT.next : TRY_IT.first).map((s) =>
        createElement(
          "li",
          { key: s.title },
          createElement("a", { href: `${postPath}${s.href}` }, s.title),
          `. ${s.line}`,
          s.command && " ",
          s.command && createElement("code", null, s.command),
          s.where && ` in ${s.where}`,
        ),
      ),
    );
  const html = renderToStaticMarkup(
    createElement(MDXContent, {
      code: mdx,
      components: {
        Figure: onSite,
        CodeWalkthrough: passThrough,
        Step: step,
        Shape: nothing,
        UNetExplorer: nothing,
        UNetTrace: nothing,
        RequestVsEvent: nothing,
        AttackPath: nothing,
        BlastRadius: nothing,
        KeyTheft: nothing,
        EnvOnDisk: nothing,
        CveByYear: nothing,
        CooldownWindow: nothing,
        TagVsSha: nothing,
        LethalTrifecta: nothing,
        CompromiseChain: nothing,
        RuleMap: nothing,
        NetworkFilter: nothing,
        SecretsLadder: nothing,
        SecretsManagers: nothing,
        OffboardingMatrix: nothing,
        AgentRules: nothing,
        WorkflowPermissions: nothing,
        ProdGate: nothing,
        OidcVsToken: nothing,
        TanStackSequence: nothing,
        PostQuantum: nothing,
        LeakResponse: nothing,
        Level: level,
        UseThisGuide: nothing,
        ChapterStart: chapterStart,
        TryIt: tryIt,
      },
    }),
  );
  // Feed readers have no CSS or JS: take the reference list out of its "Show
  // all" fold and open the authored "More detail" ones.
  return html
    .replace(
      /<details class="ref-more"[^>]*><summary>.*?<\/summary>(.*?)<\/details>/gs,
      "$1",
    )
    .replace(/<details(?![^>]*\sopen)/g, '<details open=""');
}
