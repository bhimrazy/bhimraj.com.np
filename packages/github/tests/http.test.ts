import { Effect } from "effect";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchEffect, HttpError, isRetryableHttpError } from "../src/lib/http";

describe("HttpError", () => {
  it("defaults to non-retryable with no status", () => {
    const error = new HttpError("boom");
    expect(error.name).toBe("HttpError");
    expect(error.retryable).toBe(false);
    expect(error.status).toBeUndefined();
  });

  it("carries the retryable flag and status when provided", () => {
    const error = new HttpError("warming", { retryable: true, status: 202 });
    expect(error.retryable).toBe(true);
    expect(error.status).toBe(202);
  });
});

describe("isRetryableHttpError", () => {
  it("is true only for errors flagged retryable", () => {
    expect(isRetryableHttpError(new HttpError("x", { retryable: true }))).toBe(
      true,
    );
    expect(isRetryableHttpError(new HttpError("x"))).toBe(false);
  });
});

describe("fetchEffect", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const failure = (effect: ReturnType<typeof fetchEffect>) =>
    Effect.runPromise(Effect.flip(effect));

  it("fails with a non-retryable HttpError when the request times out", async () => {
    vi.stubGlobal("fetch", () => new Promise(() => {}));
    const error = await failure(fetchEffect("https://example.test", {}, 10));
    expect(error).toBeInstanceOf(HttpError);
    expect(error.message).toBe("Request timed out");
    expect(error.retryable).toBe(false);
  });

  it("marks 429 as retryable and 404 as not", async () => {
    vi.stubGlobal("fetch", async () => new Response(null, { status: 429 }));
    const limited = await failure(fetchEffect("https://example.test"));
    expect(limited.status).toBe(429);
    expect(limited.retryable).toBe(true);

    vi.stubGlobal("fetch", async () => new Response(null, { status: 404 }));
    const missing = await failure(fetchEffect("https://example.test"));
    expect(missing.status).toBe(404);
    expect(missing.retryable).toBe(false);
  });

  it("adds GitHub's message and diagnostic headers to a 4xx error", async () => {
    vi.stubGlobal(
      "fetch",
      async () =>
        new Response(JSON.stringify({ message: "Resource not accessible" }), {
          status: 403,
          headers: {
            "x-ratelimit-remaining": "42",
            "x-ratelimit-resource": "core",
            "x-secret-ish": "ignored",
          },
        }),
    );
    const error = await failure(fetchEffect("https://example.test"));
    expect(error.status).toBe(403);
    expect(error.message).toBe(
      "Request returned 403: Resource not accessible (x-ratelimit-remaining=42, x-ratelimit-resource=core)",
    );
  });

  it("truncates a long message and tolerates a non-JSON body", async () => {
    vi.stubGlobal(
      "fetch",
      async () =>
        new Response(JSON.stringify({ message: "x".repeat(500) }), {
          status: 403,
        }),
    );
    const long = await failure(fetchEffect("https://example.test"));
    expect(long.message).toBe(`Request returned 403: ${"x".repeat(200)}`);

    vi.stubGlobal("fetch", async () => new Response("<html>", { status: 404 }));
    const html = await failure(fetchEffect("https://example.test"));
    expect(html.message).toBe("Request returned 404");
  });
});
