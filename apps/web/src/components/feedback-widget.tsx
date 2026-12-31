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
import { useNudge } from "@/components/use-nudge";
import { siteConfig } from "@/config/site";
import { capture } from "@/lib/analytics";
import {
  emailTopic,
  followUp,
  greeting,
  type Thread,
  threadFrom,
} from "@/lib/feedback-chat";
import { closeNudges } from "@/lib/feedback-nudge";
import {
  contextTopic,
  GENERAL_REASONS,
  isReason,
  type Reason,
} from "@/lib/feedback-topics";
import {
  readDraft,
  writeDraft,
  writeMemory,
} from "@/lib/feedback-widget-storage";
import { cn } from "@/lib/utils";

type OpenedFrom = "launcher" | "nudge" | "link";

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
 * with `data-open-chat` opens it; a value naming a topic picks that topic, and
 * `data-chat-from` says what the chat continues from.
 * On phones, either way up, a `data-no-chat-launcher` element (video player,
 * lesson) hides the launcher, and the nudge waits.
 */
export default function FeedbackWidget() {
  // On a lesson, a course page or a post, its topic is offered first.
  const pathname = usePathname();
  const pageTopic = contextTopic(pathname);
  const topics: Reason[] = pageTopic
    ? [pageTopic, ...GENERAL_REASONS.filter((r) => r !== pageTopic)]
    : [...GENERAL_REASONS];
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [reason, setReason] = useState<Reason | "">("");
  // What they clicked to get here, when the chat should continue from it.
  const [thread, setThread] = useState<Thread | null>(null);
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

  // "This lesson" and an answer to it are about the page they were left on.
  const lastPath = useRef(pathname);
  useEffect(() => {
    const left = contextTopic(lastPath.current);
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    setThread(null);
    if (left) setReason((r) => (r === left || thread?.said ? "" : r));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a page change resets it.
  }, [pathname]);

  const {
    note,
    noteRef,
    hide: hideNudge,
    shown: fromNote,
  } = useNudge(pathname, () => openRef.current);
  const nudging = note !== null;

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
    (
      from: OpenedFrom,
      {
        preset,
        thread: next,
        opener,
      }: { preset?: Reason; thread?: Thread; opener?: HTMLElement } = {},
    ) => {
      const shown = from === "nudge" ? fromNote() : null;
      closeNudges("seen");
      hideNudge();
      openerRef.current = opener ?? null;
      if (next) setThread(next);
      else if (from === "link") setThread(null);
      // A thread picks its topic; a link's topic alone never replaces the visitor's.
      if (preset) setReason((current) => (next ? preset : current || preset));
      // Already open: the effect won't rerun, so focus here.
      if (openRef.current) textareaRef.current?.focus();
      setOpen(true);
      capture("feedback_opened", { from, ...shown });
    },
    [hideNudge, fromNote],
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
      const { openChat, chatFrom } = trigger.dataset;
      const from = threadFrom(chatFrom);
      const preset = from?.topic ?? openChat;
      openManually("link", {
        preset: isReason(preset) ? preset : undefined,
        thread: from ?? undefined,
        opener: trigger,
      });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [openManually]);

  // Only restore focus that was in the panel.
  const close = useCallback(() => {
    restoreFocusRef.current =
      dialogRef.current?.contains(document.activeElement) ?? false;
    setOpen(false);
  }, []);

  const dismissNudge = useCallback(() => {
    // Focus was on the note's X; put it somewhere that still exists.
    if (noteRef.current?.contains(document.activeElement))
      launcherRef.current?.focus();
    const shown = fromNote();
    closeNudges("dismissed");
    hideNudge();
    capture("feedback_dismissed", { from: "nudge", ...shown });
  }, [noteRef, hideNudge, fromNote]);

  const dismiss = useCallback(() => {
    closeNudges("dismissed");
    close();
    capture("feedback_dismissed", { from: "panel" });
  }, [close]);

  useEffect(() => {
    if (!open && !nudging) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (open) dismiss();
      // Escape elsewhere (closing a menu, say) only hides the note.
      else if (noteRef.current?.contains(document.activeElement))
        dismissNudge();
      else hideNudge();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, nudging, dismiss, dismissNudge, hideNudge, noteRef]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Enter submits via requestSubmit(), which skips the disabled button.
    if (loading || !message.trim()) return;
    setLoading(true);
    const check = await turnstile.getToken();
    if (check.error !== undefined) {
      capture("feedback_failed", { at: "check" });
      toast.error(check.error);
      setLoading(false);
      return;
    }

    let status: number | undefined;
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          reason: emailTopic(reason, thread, window.location.pathname),
          name,
          email,
          website,
          turnstileToken: check.token ?? undefined,
          path: window.location.pathname,
          referrer: document.referrer,
        }),
      });
      status = res.status;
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
        setThread(null);
        setName("");
        setEmail("");
        toast.success(data?.message ?? "Thanks — I read every note 🙏");
      } else {
        capture("feedback_failed", { at: "server", status });
        toast.error(data?.error ?? "Something went wrong. Please try again.");
      }
    } catch {
      // A status with an unreadable body is the server's failure, not the network's.
      capture("feedback_failed", { at: status ? "server" : "network", status });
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
              <p className={bubble}>{thread?.hello ?? greeting(pathname)}</p>

              {reason ? (
                <>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setReason("");
                        setThread(null);
                      }}
                      aria-label={`${thread?.said ? `You said: ${thread.said}` : `Topic: ${reason}`}. Change topic`}
                      className="group rounded-2xl rounded-tr-sm bg-site-accent px-3.5 py-2 text-sm font-medium text-site-on-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-site-accent"
                    >
                      {thread?.said ?? reason}
                      <span
                        aria-hidden
                        className="ml-1.5 opacity-60 transition-opacity group-hover:opacity-100"
                      >
                        ×
                      </span>
                    </button>
                  </div>
                  <p className={bubble}>
                    {thread?.followUp ?? followUp(reason, pathname)}
                  </p>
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
          line={note?.line ?? null}
          noteRef={noteRef}
          onOpen={(from) =>
            openManually(
              from,
              from === "nudge" && note ? { thread: { hello: note.line } } : {},
            )
          }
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
  line,
  noteRef,
  onOpen,
  onDismissNudge,
}: {
  ref: React.Ref<HTMLButtonElement>;
  line: string | null;
  noteRef: React.Ref<HTMLDivElement>;
  onOpen: (from: OpenedFrom) => void;
  onDismissNudge: () => void;
}) {
  return (
    <div className="relative max-sm:[body:has([data-no-chat-launcher])_&]:hidden short:[body:has([data-no-chat-launcher])_&]:hidden">
      {/* Announces only the line, once; the note's buttons stay out of it. */}
      <p aria-live="polite" className="sr-only">
        {line ?? ""}
      </p>
      {line !== null && (
        <div
          ref={noteRef}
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
