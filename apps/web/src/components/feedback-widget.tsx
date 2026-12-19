"use client";

import {
  ChatBubbleIcon,
  Cross2Icon,
  PaperPlaneIcon,
} from "@radix-ui/react-icons";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { Turnstile, useTurnstile } from "@/components/turnstile";
import { Textarea } from "@/components/ui/textarea";
import { siteConfig } from "@/config/site";
import { capture } from "@/lib/analytics";
import {
  COURSE_REASON,
  contextTopic,
  GENERAL_REASONS,
  isReason,
  LESSON_REASON,
  type NudgeTrigger,
  nudgeLine,
  type Reason,
} from "@/lib/feedback-topics";
import {
  markNudged,
  nudgedThisSession,
  readDraft,
  readMemory,
  shouldNudge,
  writeDraft,
  writeMemory,
} from "@/lib/feedback-widget-storage";
import { cn } from "@/lib/utils";

// shouldNudge() decides whether this visitor may be nudged at all; these pick
// when: after 30 s on a page, or an 85% scroll once 15 s have passed (a quick
// flick to the bottom isn't reading). A nudge that can't show yet (typing, a
// background tab, a hidden launcher) tries again after RETRY_MS.
const NUDGE_MS = 30_000;
const SCROLL_TRIGGER = 0.85;
const SCROLL_MIN_MS = 15_000;
const RETRY_MS = 10_000;
// The nudge leaves on its own; that doesn't count as a dismissal.
const NUDGE_SHOW_MS = 8_000;

/** Same rule as the launcher's `max-sm:[body:has([data-no-chat-launcher])_&]:hidden`. */
const launcherHidden = () =>
  window.matchMedia("(width < 40rem)").matches &&
  document.querySelector("[data-no-chat-launcher]") !== null;

type OpenedFrom = "launcher" | "nudge" | "link";

function previewNudge(): NudgeTrigger | null {
  if (window.location.hostname === new URL(siteConfig.url).hostname)
    return null;
  const value = new URLSearchParams(window.location.search).get("nudge");
  if (value === null) return null;
  return value === "end" ? "end" : "time";
}

const markDismissed = () => {
  if (readMemory().status !== "submitted") writeMemory({ status: "dismissed" });
};

/** The panel's first line: about the page when there is one. */
function greeting(topic: Reason | null): string {
  if (topic === LESSON_REASON)
    return "Hey 👋 Anything about this lesson, or something else?";
  if (topic === COURSE_REASON)
    return "Hey 👋 Anything about this course, or something else?";
  return "Hey 👋 What brought you by today?";
}

/** Text entry has focus; a quiz radio or a button doesn't count. */
const isTyping = () =>
  document.activeElement?.matches(
    "textarea, [contenteditable='true'], input:not([type=radio], [type=checkbox], [type=button], [type=submit], [type=reset], [type=range])",
  ) ?? false;

/** My reply once a topic is picked, so the panel reads like a conversation. */
const FOLLOW_UPS: Record<Reason, string> = {
  "Site feedback": "What works, and what doesn't? Bugs are welcome too.",
  "Hiring / collab": "Great! Tell me a bit about the role or project.",
  "Your work / OSS": "Nice. Which project, and what's on your mind?",
  "A blog post": "Which post? Questions and corrections are both welcome.",
  "Just curious": "Happy you're here. Ask me anything.",
  [LESSON_REASON]:
    "Something wrong or unclear? Tell me what you did and what you saw.",
  [COURSE_REASON]: "Something wrong or missing? A broken video or link?",
};

const bubble =
  "w-fit max-w-[85%] rounded-2xl rounded-tl-sm bg-site-bg-secondary px-3.5 py-2.5 text-site-text text-sm leading-relaxed dark:bg-white/5";

/** A slim input with its label inside the box, for the composer's reply-to rows. */
function InlineField({
  id,
  label,
  ...props
}: { id: string; label: string } & React.ComponentProps<"input">) {
  return (
    <div className="flex h-8 items-center gap-2 rounded-lg border border-site-border/70 bg-site-bg px-2.5 transition-colors focus-within:border-site-accent/50 dark:border-white/8 dark:bg-site-bg-secondary">
      <label
        htmlFor={id}
        className="w-11 shrink-0 font-mono text-2xs tracking-[0.6px] text-site-text-tertiary uppercase"
      >
        {label}
      </label>
      <input
        id={id}
        placeholder="optional"
        className="h-full min-w-0 flex-1 bg-transparent text-base text-site-text outline-none placeholder:text-site-text-tertiary/60 sm:text-sm"
        {...props}
      />
    </div>
  );
}

/**
 * Chat-style feedback box. Besides the launcher and its nudge, any element
 * with `data-open-chat` opens it; a value naming a topic picks that topic.
 * On phones, a `data-no-chat-launcher` element (video player, lesson) hides
 * the launcher, and the nudge waits.
 */
export default function FeedbackWidget() {
  // On a lesson or course page, its topic is offered first.
  const pathname = usePathname();
  const pageTopic = contextTopic(pathname);
  const topics = pageTopic ? [pageTopic, ...GENERAL_REASONS] : GENERAL_REASONS;
  const [open, setOpen] = useState(false);
  // Why the nudge showed, which picks its line; null when it isn't showing.
  const [nudge, setNudge] = useState<NudgeTrigger | null>(null);
  const nudging = nudge !== null;
  const [loading, setLoading] = useState(false);
  const [reason, setReason] = useState<Reason | "">("");
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const turnstile = useTurnstile();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  // Where focus goes back on close; null falls back to the launcher.
  const openerRef = useRef<HTMLElement | null>(null);
  const restoreFocusRef = useRef(false);
  const fieldId = useId();
  const openRef = useRef(open);
  openRef.current = open;

  // Restore any in-progress draft from a previous visit.
  useEffect(() => {
    setMessage(readDraft());
  }, []);

  // Nudge once a visit, after a while on a page or near its end. The timers
  // restart on each page; the session flag keeps it to one nudge.
  // biome-ignore lint/correctness/useExhaustiveDependencies: restart per page
  useEffect(() => {
    setNudge(null); // a note from the last page doesn't follow the visitor
    // Off the live site, ?nudge (or ?nudge=end) shows it at once, to review the lines.
    const preview = previewNudge();
    if (preview) {
      const timer = window.setTimeout(() => setNudge(preview), 500);
      return () => window.clearTimeout(timer);
    }
    if (nudgedThisSession() || !shouldNudge(readMemory())) return;

    let timer = 0;
    const startedAt = Date.now();
    const arm = (ms: number) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => fire("time"), ms);
    };
    const onScroll = () => {
      if (Date.now() - startedAt < SCROLL_MIN_MS) return;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      // A page barely taller than the window has no end to read to.
      if (
        max > window.innerHeight / 2 &&
        window.scrollY / max >= SCROLL_TRIGGER
      )
        fire("end");
    };
    const stop = () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
    function fire(trigger: NudgeTrigger) {
      // The chat is open, another tab nudged, or the visitor opted out meanwhile.
      if (openRef.current || nudgedThisSession() || !shouldNudge(readMemory()))
        return stop();
      if (
        launcherHidden() ||
        document.visibilityState !== "visible" ||
        isTyping()
      )
        return arm(RETRY_MS);
      stop();
      markNudged();
      const mem = readMemory();
      writeMemory({ status: mem.status, nudges: mem.nudges + 1 });
      setNudge(trigger);
      capture("feedback_nudged", { trigger });
    }

    arm(NUDGE_MS);
    window.addEventListener("scroll", onScroll, { passive: true });
    return stop;
  }, [pathname]);

  // Let it go after a while; while the pointer or focus is on it, check again later.
  const nudgeRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!nudging) return;
    let timer = 0;
    const check = () => {
      if (nudgeRef.current?.matches(":hover, :focus-within"))
        timer = window.setTimeout(check, 2_000);
      else setNudge(null);
    };
    timer = window.setTimeout(check, NUDGE_SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [nudging]);

  useEffect(() => {
    if (open) {
      textareaRef.current?.focus();
      return;
    }
    if (!restoreFocusRef.current) return;
    restoreFocusRef.current = false;
    const opener = openerRef.current;
    (opener?.isConnected ? opener : launcherRef.current)?.focus();
  }, [open]);

  const openManually = useCallback(
    (from: OpenedFrom, preset?: Reason, opener?: HTMLElement) => {
      // Opening starts the nudge's two-week rest.
      if (readMemory().status !== "submitted") writeMemory({ status: "seen" });
      setNudge(null);
      openerRef.current = opener ?? null;
      // Only a link that names a topic picks one, and never over the visitor's.
      if (preset) setReason((current) => current || preset);
      // Already open: the effect won't rerun, so focus here.
      if (openRef.current) textareaRef.current?.focus();
      setOpen(true);
      capture("feedback_opened", { from });
    },
    [],
  );

  // Delegated, so server-rendered CTAs can open the chat without a client wrapper.
  // Their href is the no-JS fallback.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const trigger = (e.target as Element | null)?.closest<HTMLElement>(
        "[data-open-chat]",
      );
      // A modified click opens a new tab; don't also pop the chat here.
      if (
        !trigger ||
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      )
        return;
      e.preventDefault();
      const preset = trigger.dataset.openChat;
      openManually("link", isReason(preset) ? preset : undefined, trigger);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [openManually]);

  // Only restore focus that was in the panel, so an ignored auto-open moves none.
  const close = useCallback(() => {
    restoreFocusRef.current =
      dialogRef.current?.contains(document.activeElement) ?? false;
    setOpen(false);
  }, []);

  const dismissNudge = useCallback(() => {
    // Focus was on the note's X; put it somewhere that still exists.
    if (nudgeRef.current?.contains(document.activeElement))
      launcherRef.current?.focus();
    markDismissed();
    setNudge(null);
    capture("feedback_dismissed", { from: "nudge" });
  }, []);

  const dismiss = useCallback(() => {
    markDismissed();
    close();
    capture("feedback_dismissed", { from: "panel" });
  }, [close]);

  useEffect(() => {
    if (!open && !nudging) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (open) dismiss();
      else dismissNudge();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, nudging, dismiss, dismissNudge]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Enter submits via requestSubmit(), which skips the disabled button.
    if (loading || !message.trim()) return;
    setLoading(true);
    const check = await turnstile.getToken();
    if (check.error !== undefined) {
      toast.error(check.error);
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          // The path also goes in `path`; here it shows next to the topic.
          reason:
            reason === LESSON_REASON || reason === COURSE_REASON
              ? `${reason}: ${window.location.pathname}`
              : reason,
          name,
          email,
          website,
          turnstileToken: check.token ?? undefined,
          path: window.location.pathname,
          referrer: document.referrer,
        }),
      });
      const data = await res.json();

      if (res.ok) {
        writeMemory({ status: "submitted" });
        writeDraft("");
        capture("feedback_submitted", {
          reason: reason || null,
          has_email: Boolean(email.trim()),
        });
        close();
        setMessage("");
        setReason("");
        setName("");
        setEmail("");
        toast.success(data?.message ?? "Thanks — I read every note 🙏");
      } else {
        toast.error(data?.error ?? "Something went wrong. Please try again.");
      }
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      turnstile.reset();
      setLoading(false);
    }
  };

  return (
    <div className="fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 sm:right-[max(1.5rem,env(safe-area-inset-right))] sm:bottom-[max(1.5rem,env(safe-area-inset-bottom))] installed:bottom-[calc(var(--tab-bar-space)+0.75rem)]">
      {open ? (
        <div
          ref={dialogRef}
          role="dialog"
          aria-label="Message Bhimraj"
          className="relative isolate w-[min(calc(100vw-2rem),23rem)] origin-bottom-right overflow-hidden rounded-2xl border border-site-border/60 bg-site-card shadow-2xl shadow-black/10 duration-200 animate-in fade-in slide-in-from-bottom-2 zoom-in-95 dark:border-white/8 dark:shadow-black/40"
        >
          <span
            aria-hidden
            className="pointer-events-none absolute -top-20 -right-16 -z-10 size-56 rounded-full bg-site-accent-subtle blur-3xl"
          />
          <div className="flex items-center gap-3 px-4 pt-4 pb-3">
            <Image
              src={siteConfig.author.avatar}
              alt=""
              width={40}
              height={40}
              className="relative size-10 shrink-0 rounded-full border border-site-border/60 object-cover dark:border-white/10"
            />
            <div className="min-w-0 flex-1">
              <p className="font-display text-sm font-semibold text-site-text">
                Bhimraj Yadav
              </p>
              <p className="text-xs text-site-text-tertiary">
                I read every message
              </p>
            </div>
            <button
              type="button"
              onClick={dismiss}
              aria-label="Close"
              className="-mr-1 rounded-md p-1.5 text-site-text-tertiary transition-colors hover:bg-site-bg-secondary hover:text-site-text focus-visible:outline-2 focus-visible:outline-site-accent"
            >
              <Cross2Icon className="size-4" />
            </button>
          </div>

          <form onSubmit={submit}>
            <div className="space-y-2.5 px-4 pb-4">
              <p className={bubble}>{greeting(pageTopic)}</p>

              {reason ? (
                <>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setReason("")}
                      aria-label={`Topic: ${reason}. Change topic`}
                      className="group rounded-2xl rounded-tr-sm bg-site-accent px-3.5 py-2 text-sm font-medium text-site-on-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-site-accent"
                    >
                      {reason}
                      <span
                        aria-hidden
                        className="ml-1.5 opacity-60 transition-opacity group-hover:opacity-100"
                      >
                        ×
                      </span>
                    </button>
                  </div>
                  <p className={bubble}>{FOLLOW_UPS[reason]}</p>
                </>
              ) : (
                <fieldset className="flex flex-wrap justify-end gap-1.5 pl-6">
                  <legend className="sr-only">What&apos;s it about?</legend>
                  {topics.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setReason(r)}
                      className="rounded-full border border-site-accent/30 px-3 py-1.5 text-xs font-medium text-site-accent-text transition-colors hover:bg-site-accent-subtle focus-visible:outline-2 focus-visible:outline-site-accent"
                    >
                      {r}
                    </button>
                  ))}
                </fieldset>
              )}
            </div>

            <div className="space-y-2 border-t border-site-border/60 bg-site-bg-secondary/40 p-3 dark:border-white/6 dark:bg-white/2">
              <InlineField
                id={`${fieldId}-name`}
                label="Name"
                type="text"
                name="name"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
              />
              <InlineField
                id={`${fieldId}-email`}
                label="Email"
                type="email"
                name="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                maxLength={254}
                aria-describedby={`${fieldId}-hint`}
              />

              <div className="relative">
                <Textarea
                  ref={textareaRef}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    writeDraft(e.target.value);
                  }}
                  onKeyDown={(e) => {
                    // Enter sends, Shift+Enter adds a line, as in any chat.
                    if (
                      e.key === "Enter" &&
                      !e.shiftKey &&
                      !e.nativeEvent.isComposing
                    ) {
                      e.preventDefault();
                      e.currentTarget.form?.requestSubmit();
                    }
                  }}
                  maxLength={2000}
                  rows={2}
                  required
                  aria-label="Message"
                  placeholder="Write a message…"
                  className="min-h-16 resize-none bg-site-bg pr-12 text-base placeholder:text-site-text-tertiary sm:text-sm dark:bg-site-bg-secondary"
                />
                <button
                  type="submit"
                  disabled={loading || !message.trim()}
                  aria-label={loading ? "Sending" : "Send"}
                  className="absolute right-2 bottom-2 flex size-8 cursor-pointer items-center justify-center rounded-lg bg-site-accent text-site-on-accent transition-colors hover:bg-site-accent/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-site-accent disabled:cursor-default disabled:bg-site-border/60 disabled:text-site-text-tertiary dark:disabled:bg-white/6"
                >
                  <PaperPlaneIcon
                    aria-hidden
                    className={cn("size-3.5", loading && "animate-pulse")}
                  />
                </button>
              </div>

              <p
                id={`${fieldId}-hint`}
                className="px-1 text-2xs text-site-text-tertiary"
              >
                Your email is only used to reply.
              </p>

              <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                className="sr-only"
              />
              <Turnstile state={turnstile} />
            </div>
          </form>
        </div>
      ) : (
        <Launcher
          ref={launcherRef}
          nudging={nudging}
          line={nudge ? nudgeLine(pathname, nudge) : ""}
          nudgeRef={nudgeRef}
          onOpen={(from) => openManually(from)}
          onDismissNudge={dismissNudge}
        />
      )}
    </div>
  );
}

/**
 * My photo as the button, and its nudge: a short note above it, pointing at
 * it, that leaves on its own. It never takes focus; screen readers hear it once.
 */
function Launcher({
  ref,
  nudging,
  line,
  nudgeRef,
  onOpen,
  onDismissNudge,
}: {
  ref: React.Ref<HTMLButtonElement>;
  nudging: boolean;
  line: string;
  nudgeRef: React.Ref<HTMLDivElement>;
  onOpen: (from: OpenedFrom) => void;
  onDismissNudge: () => void;
}) {
  return (
    <div className="relative max-sm:[body:has([data-no-chat-launcher])_&]:hidden">
      {/* Announces only the line, once; the note's buttons stay out of it. */}
      <p aria-live="polite" className="sr-only">
        {nudging ? line : ""}
      </p>
      <div>
        {nudging && (
          <div
            ref={nudgeRef}
            className="absolute right-0 bottom-full mb-3.5 flex w-max max-w-[min(calc(100vw-2rem),15.5rem)] items-start rounded-xl border border-site-border/70 bg-site-card shadow-xl shadow-black/10 duration-300 animate-in fade-in slide-in-from-bottom-1 motion-reduce:animate-none dark:border-white/10 dark:shadow-black/40"
          >
            <button
              type="button"
              onClick={() => onOpen("nudge")}
              className="min-w-0 rounded-xl py-2.5 pl-3.5 text-left text-sm leading-snug text-pretty text-site-text transition-colors hover:text-site-accent-text focus-visible:outline-2 focus-visible:outline-site-accent"
            >
              {line}
            </button>
            <button
              type="button"
              onClick={onDismissNudge}
              aria-label="Dismiss"
              className="m-1 shrink-0 rounded-lg p-1.5 text-site-text-tertiary transition-colors hover:bg-site-bg-secondary hover:text-site-text focus-visible:outline-2 focus-visible:outline-site-accent max-sm:p-2.5 dark:hover:bg-white/5"
            >
              <Cross2Icon className="size-3.5" />
            </button>
            {/* The arrow, over the launcher's centre (24px in). */}
            <span
              aria-hidden
              className="absolute right-4.5 -bottom-1.5 size-3 rotate-45 border-r border-b border-site-border/70 bg-site-card dark:border-white/10"
            />
          </div>
        )}
      </div>
      <button
        ref={ref}
        type="button"
        onClick={() => onOpen("launcher")}
        aria-label="Message Bhimraj"
        className="relative flex size-12 cursor-pointer rounded-full shadow-lg shadow-black/20 transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-site-accent motion-reduce:hover:scale-100"
      >
        <Image
          src={siteConfig.author.avatar}
          alt=""
          width={48}
          height={48}
          className="size-12 rounded-full border-2 border-site-accent object-cover"
        />
        <span className="absolute -right-0.5 -bottom-0.5 flex size-5 items-center justify-center rounded-full bg-site-accent text-site-on-accent ring-2 ring-site-bg">
          <ChatBubbleIcon aria-hidden className="size-2.5" />
        </span>
      </button>
    </div>
  );
}
