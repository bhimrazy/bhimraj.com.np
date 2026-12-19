import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createRunSession,
  meansStop,
  type RunnerState,
} from "@/components/learn/run-session";
import type { RunResult } from "@/components/learn/runner/playground";

type Pending = { resolve: (r: RunResult) => void; aborted: boolean };

/** A runner whose requests finish when the test says so. */
function fakeRunners() {
  const requests: Pending[] = [];
  const made: { cooldownMs: number }[] = [];
  const makeRunner = (opts: { cooldownMs: number }) => {
    made.push(opts);
    let current: Pending | null = null;
    return {
      run: () =>
        new Promise<RunResult>((resolve) => {
          const p: Pending = {
            aborted: false,
            resolve: (r) => resolve(p.aborted ? { kind: "cancelled" } : r),
          };
          current = p;
          requests.push(p);
        }),
      cancel: () => {
        if (current) {
          current.aborted = true;
          current.resolve({ kind: "cancelled" });
        }
      },
    };
  };
  return { requests, made, makeRunner };
}

const ok = (stdout = "hi\n"): RunResult => ({
  kind: "success",
  stdout,
  stderr: "",
});
const ctx = { learnerLines: 3 };
const request = { code: "fn main() {}", tests: false };

function setup(fresh = false) {
  const runners = fakeRunners();
  let t = 0;
  const states: RunnerState[] = [];
  const session = createRunSession({
    fresh,
    onChange: (s) => states.push(s),
    makeRunner: runners.makeRunner,
    now: () => Date.now(),
    // Every request takes a second unless a test says otherwise.
    clock: () => (t += 1000),
    online: () => true,
  });
  return { session, states, ...runners };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("createRunSession", () => {
  it("shows a result as stale when the code changed while it ran", async () => {
    const { session, requests } = setup();
    const done = session.run(request, ctx, { mode: "run", code: "a" });
    session.edited("b");
    requests[0].resolve(ok());
    await done;
    expect(session.state.last?.code).toBe("a");
    expect(session.state.stale).toBe(true);
    // Back to the code that ran: current again.
    session.edited("a");
    expect(session.state.stale).toBe(false);
  });

  it("an unchanged run lands as current", async () => {
    const { session, requests } = setup();
    const done = session.run(request, ctx, { mode: "run", code: "a" });
    requests[0].resolve(ok());
    const outcome = await done;
    expect(outcome?.status).toBe("Ran in 1 s");
    expect(session.state).toMatchObject({ running: null, stale: false });
  });

  it("Stop during a fresh block's wait sends nothing", async () => {
    const { session, requests } = setup(true);
    const first = session.run(request, ctx, { mode: "run", code: "a" });
    requests[0].resolve(ok());
    await first;
    // The next run waits out the cooldown before it sends.
    const second = session.run(request, ctx, { mode: "run", code: "a" });
    expect(session.state.running).not.toBeNull();
    session.stop();
    expect(session.state.running).toBeNull();
    await vi.runAllTimersAsync();
    expect(await second).toBeNull();
    expect(requests).toHaveLength(1);
  });

  it("a cancelled run can't clear the run that replaced it", async () => {
    const { session, requests } = setup();
    const first = session.run(request, ctx, { mode: "run", code: "a" });
    session.stop();
    const second = session.run(request, ctx, { mode: "check", code: "a" });
    expect(await first).toBeNull();
    expect(session.state.running?.mode).toBe("check");
    await vi.runAllTimersAsync();
    requests.at(-1)?.resolve(ok());
    expect(await second).not.toBeNull();
    expect(session.state.running).toBeNull();
  });

  it("one request at a time", async () => {
    const { session, requests } = setup();
    session.run(request, ctx, { mode: "run", code: "a" });
    expect(
      await session.run(request, ctx, { mode: "run", code: "a" }),
    ).toBeNull();
    expect(requests).toHaveLength(1);
  });

  it("says so when the same code gives the same result", async () => {
    const runners = fakeRunners();
    const session = createRunSession({
      onChange: () => {},
      makeRunner: runners.makeRunner,
      clock: () => 0,
    });
    const done = session.run(request, ctx, { mode: "run", code: "a" });
    runners.requests[0].resolve(ok());
    const outcome = await done;
    expect(outcome?.status).toBe("Ran. Nothing changed since the last run.");
    expect(session.state.last).toMatchObject({ reused: true, seq: 1 });
  });

  it("a recorded output is shown without a request", async () => {
    const { session, requests } = setup();
    const outcome = await session.run(request, ctx, {
      mode: "run",
      code: "a",
      recorded: {
        rustVersion: "1.92.0",
        success: true,
        stdout: "hi\n",
        stderr: "",
      },
    });
    expect(outcome?.recorded).toBe("Recorded on Rust 1.92.0");
    expect(requests).toHaveLength(0);
  });

  it("reports a run the Playground failed, and only that", async () => {
    const runners = fakeRunners();
    const failures: string[] = [];
    const session = createRunSession({
      onChange: () => {},
      onFailure: (reason) => failures.push(reason),
      makeRunner: runners.makeRunner,
      online: () => true,
    });
    const first = session.run(request, ctx, { mode: "run", code: "a" });
    runners.requests[0].resolve({
      kind: "unreachable",
      reason: "rate-limited",
    });
    await first;
    await vi.runAllTimersAsync();
    const second = session.run(request, ctx, { mode: "run", code: "b" });
    await vi.runAllTimersAsync();
    runners.requests[1].resolve({
      kind: "compile-error",
      stdout: "",
      stderr: "error[E0384]: cannot assign twice",
    });
    await second;
    expect(failures).toEqual(["rate-limited"]);
  });

  it("nothing lands after dispose", async () => {
    const { session, requests, states } = setup();
    const done = session.run(request, ctx, { mode: "run", code: "a" });
    session.dispose();
    requests[0].resolve(ok());
    expect(await done).toBeNull();
    expect(states.at(-1)?.last).toBeNull();
  });
});

describe("meansStop", () => {
  it("ignores the second click of a double-click and a too-quick click", () => {
    expect(meansStop({ detail: 2, at: 5000 }, 0)).toBe(false);
    expect(meansStop({ detail: 1, at: 200 }, 0)).toBe(false);
    expect(meansStop({ detail: 1, at: 600 }, 0)).toBe(true);
    // Keyboard activation has detail 0.
    expect(meansStop({ detail: 0, at: 600 }, 0)).toBe(true);
  });
});
