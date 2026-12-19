"use client";

import { useId, useRef, useState } from "react";
import { toast } from "sonner";
import { submitSubscription } from "@/components/newsletter/subscribe";
import { Turnstile, useTurnstile } from "@/components/turnstile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Newsletter sign-up form — the only interactive leaf of the contact section. */
export default function NewsletterForm() {
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const statusId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const turnstile = useTurnstile(formRef);

  const subscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setStatus(null);
    const check = await turnstile.getToken();
    if (check.error !== undefined) {
      setStatus(check.error);
      toast.error(check.error);
      setLoading(false);
      return;
    }
    const { ok, message } = await submitSubscription({
      email,
      website,
      turnstileToken: check.token,
    });
    turnstile.reset();
    if (ok) setEmail("");
    setStatus(message);
    (ok ? toast.success : toast.error)(message);
    setLoading(false);
  };

  return (
    <form
      ref={formRef}
      onSubmit={subscribe}
      aria-busy={loading}
      aria-describedby={statusId}
      className="flex flex-col gap-3"
    >
      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
          type="email"
          name="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Your email address"
          required
          aria-label="Email for newsletter"
          className="h-10 rounded-lg border border-site-border bg-site-bg text-base text-site-text placeholder:text-site-text-tertiary focus-visible:border-site-accent/50 focus-visible:ring-site-accent/20 sm:flex-1 sm:text-sm dark:border-white/8 dark:bg-site-bg-secondary"
          // readOnly rather than disabled, so the field keeps focus while submitting.
          readOnly={loading}
        />
        {/* Honeypot: invisible to people, filled in by naive bots. The name is
            deliberately meaningless so browser autofill never touches it. */}
        <div aria-hidden="true" className="sr-only">
          <input
            type="text"
            name="hp-leave-empty"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </div>
        <Button
          type="submit"
          aria-disabled={loading}
          variant="outline"
          className="h-10 cursor-pointer rounded-lg px-5 font-semibold text-site-text focus-visible:ring-2 focus-visible:ring-site-accent aria-disabled:opacity-60"
        >
          {loading ? "Subscribing…" : "Subscribe"}
        </Button>
      </div>
      <Turnstile state={turnstile} />
      {/* Inline status for people who miss the toast (and for screen readers). */}
      <p
        id={statusId}
        aria-live="polite"
        className="min-h-5 text-xs text-site-text-secondary"
      >
        {status}
      </p>
    </form>
  );
}
