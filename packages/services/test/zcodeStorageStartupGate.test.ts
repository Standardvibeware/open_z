import { afterEach, describe, expect, it, vi } from "vitest";
import { ZCodeStorageStartupGate } from "../src/zcode-agent/zcodeStorageStartupGate.js";

function frame(overrides: {
  attemptId?: string;
  databaseId?: string;
  errorCode?: string;
  phase: "checking" | "waiting_for_lock" | "migrating" | "committing" | "ready" | "failed";
  sequence: number;
}) {
  return {
    schemaVersion: 1,
    attemptId: "attempt-a",
    databaseId: "db-a",
    databaseKind: "session",
    sequence: 1,
    phase: "checking",
    elapsedMs: 0,
    ...(overrides.phase === "failed" ? { errorCode: overrides.errorCode ?? "io_error" } : {}),
    ...overrides,
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("ZCodeStorageStartupGate timeout recovery", () => {
  it("超时后同 attempt 的迟到 ready 帧解除 latch，后续请求不再失败", async () => {
    vi.useFakeTimers();
    const gate = new ZCodeStorageStartupGate(true, 30_000);
    const phases: string[] = [];
    gate.onDidChange((state) => phases.push(state.phase));

    const timedOut = gate.wait().then(
      () => undefined,
      (error: unknown) => error,
    );
    await vi.advanceTimersByTimeAsync(30_000);
    expect(await timedOut).toBeInstanceOf(Error);
    expect(gate.snapshot?.phase).toBe("failed");
    expect(gate.snapshot?.errorCode).toBe("startup_status_timeout");
    expect(gate.isWaiting).toBe(true);

    expect(gate.accept(frame({ phase: "migrating", sequence: 1 }))).toBe(true);
    expect(gate.snapshot?.phase).toBe("migrating");
    expect(gate.isWaiting).toBe(true);

    expect(gate.accept(frame({ phase: "ready", sequence: 2 }))).toBe(true);
    expect(gate.snapshot?.phase).toBe("ready");
    expect(gate.isWaiting).toBe(false);
    await expect(gate.wait()).resolves.toBeUndefined();
    expect(phases).toEqual(["failed", "migrating", "ready"]);
  });

  it("超时后可接受新的 attempt 恢复", async () => {
    vi.useFakeTimers();
    const gate = new ZCodeStorageStartupGate(true, 30_000);
    const timedOut = gate.wait().then(
      () => undefined,
      (error: unknown) => error,
    );
    await vi.advanceTimersByTimeAsync(30_000);
    await timedOut;

    expect(gate.accept(frame({ attemptId: "attempt-retry", phase: "checking", sequence: 1 }))).toBe(
      true,
    );
    expect(gate.accept(frame({ attemptId: "attempt-retry", phase: "ready", sequence: 2 }))).toBe(
      true,
    );
    expect(gate.snapshot?.phase).toBe("ready");
    expect(gate.isWaiting).toBe(false);
  });

  it("超时后拒绝同 attempt 倒退或重复序号的帧", async () => {
    vi.useFakeTimers();
    const gate = new ZCodeStorageStartupGate(true, 30_000);
    const timedOut = gate.wait().then(
      () => undefined,
      (error: unknown) => error,
    );
    await vi.advanceTimersByTimeAsync(30_000);
    await timedOut;

    expect(gate.accept(frame({ phase: "checking", sequence: 3 }))).toBe(true);
    expect(gate.accept(frame({ phase: "waiting_for_lock", sequence: 3 }))).toBe(false);
    expect(gate.accept(frame({ phase: "migrating", sequence: 2 }))).toBe(false);
    expect(gate.accept(frame({ phase: "ready", sequence: 4 }))).toBe(true);
    expect(gate.snapshot?.phase).toBe("ready");
  });

  it("真实 failed 帧仍是终态，后续 ready 不能复活", async () => {
    const gate = new ZCodeStorageStartupGate(true, 30_000);
    expect(gate.accept(frame({ phase: "checking", sequence: 1 }))).toBe(true);
    const failed = gate.wait().then(
      () => undefined,
      (error: unknown) => error,
    );
    expect(
      gate.accept(frame({ phase: "failed", sequence: 2, errorCode: "permission_denied" })),
    ).toBe(true);
    await failed;
    expect(gate.snapshot?.errorCode).toBe("permission_denied");
    expect(gate.isWaiting).toBe(true);
    expect(gate.accept(frame({ phase: "ready", sequence: 3 }))).toBe(false);
    expect(gate.accept(frame({ attemptId: "attempt-b", phase: "ready", sequence: 1 }))).toBe(false);
    expect(gate.snapshot?.phase).toBe("failed");
  });
});
