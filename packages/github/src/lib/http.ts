import { Effect } from "effect";
import type { z } from "zod";

const DEFAULT_TIMEOUT_MS = 5000;

export class HttpError extends Error {
  readonly retryable: boolean;
  readonly status?: number;

  constructor(
    message: string,
    options: { retryable?: boolean; status?: number } = {},
  ) {
    super(message);
    this.name = "HttpError";
    this.retryable = options.retryable ?? false;
    this.status = options.status;
  }
}

export function isRetryableHttpError(error: HttpError) {
  return error.retryable;
}

function toHttpError(error: unknown) {
  return error instanceof HttpError
    ? error
    : new HttpError("Request failed", { retryable: true });
}

// Headers that tell a rate limit from a permission or SSO 403.
const DIAGNOSTIC_HEADERS = [
  "x-ratelimit-remaining",
  "x-ratelimit-resource",
  "x-github-sso",
  "x-accepted-github-permissions",
];
const MAX_MESSAGE_LENGTH = 200;

// The status alone ("403") hides why GitHub refused. Add its message and the
// headers above to the error for 4xx responses. Never reads request headers,
// so the token can't leak.
async function describeFailure(res: Response) {
  let detail = "";
  try {
    const body: unknown = await res.json();
    const message =
      body && typeof body === "object" && "message" in body
        ? (body as { message: unknown }).message
        : undefined;
    if (typeof message === "string") {
      detail = `: ${message.slice(0, MAX_MESSAGE_LENGTH)}`;
    }
  } catch {
    // Body isn't JSON; the status and headers still help.
  }

  const headers = DIAGNOSTIC_HEADERS.flatMap((name) => {
    const value = res.headers.get(name);
    return value === null ? [] : [`${name}=${value.slice(0, 100)}`];
  });
  return `Request returned ${res.status}${detail}${
    headers.length > 0 ? ` (${headers.join(", ")})` : ""
  }`;
}

export function fetchEffect(
  url: URL | string,
  init: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT_MS,
) {
  return Effect.tryPromise({
    try: async () => {
      const res = await fetch(url, init);
      if (res.ok) return res;

      const message =
        res.status >= 400 && res.status < 500
          ? await describeFailure(res)
          : `Request returned ${res.status}`;

      throw new HttpError(message, {
        // GitHub answers a tripped secondary rate limit with 403, not 429 —
        // the sync fans several fetchers out at once and does hit it. Retrying
        // a genuine permission 403 costs two backed-off attempts and still
        // ends in the same failure, so treat the whole status as retryable.
        retryable:
          res.status === 403 ||
          res.status === 408 ||
          res.status === 429 ||
          res.status >= 500,
        status: res.status,
      });
    },
    catch: toHttpError,
  }).pipe(
    Effect.timeoutOrElse({
      duration: `${timeoutMs} millis`,
      orElse: () => Effect.fail(new HttpError("Request timed out")),
    }),
  );
}

export function jsonEffect<T>(
  res: Response,
  schema: z.ZodType<T>,
): Effect.Effect<T, HttpError> {
  return Effect.tryPromise({
    try: async () => {
      const json = await res.json();
      const parsed = schema.safeParse(json);
      if (parsed.success) return parsed.data;

      throw new HttpError("Invalid response");
    },
    catch: toHttpError,
  });
}
