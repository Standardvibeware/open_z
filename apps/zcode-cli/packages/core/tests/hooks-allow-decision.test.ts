import { describe, expect, it } from "vitest";
import {
  HookEventName,
  SessionEventType,
  createSessionId,
  createTraceId,
  createTurnId,
  type ExecutionPort,
  type SessionEvent,
} from "@zcode/contracts";
import { createConfiguredHookRunner } from "../src/hooks/index.js";

function preToolInput() {
  return {
    cwd: "/workspace",
    hookEventName: HookEventName.PreToolUse,
    mode: "build" as const,
    riskLevel: "low" as const,
    sessionId: createSessionId("hooks-allow-decision"),
    timestamp: new Date().toISOString(),
    toolCallId: "call-1",
    toolInput: { path: "a.ts" },
    toolName: "Write",
    traceId: createTraceId(),
    turnId: createTurnId("turn-1"),
  };
}

function stdoutExecutionPort(stdout: string): ExecutionPort {
  return {
    async run() {
      const now = new Date();
      return {
        status: "completed",
        exitCode: 0,
        stdout: { text: stdout, bytes: stdout.length, truncated: false },
        stderr: { text: "", bytes: 0, truncated: false },
        durationMs: 1,
        timedOut: false,
        cancelled: false,
        startedAt: now,
        completedAt: now,
      };
    },
  };
}

function runnerWithDecision(
  decision: string,
  events: SessionEvent[] = [],
): ReturnType<typeof createConfiguredHookRunner> {
  return createConfiguredHookRunner({
    config: {
      enabled: true,
      events: {
        PreToolUse: [
          {
            matcher: "Write",
            hooks: [{ type: "command", command: "node guard.mjs" }],
          },
        ],
      },
      maxOutputBytes: 1_024,
      timeoutMs: 5_000,
    },
    executionPort: stdoutExecutionPort(JSON.stringify({ decision })),
    emitEvent: async (event) => {
      events.push(event);
    },
    getWorkingDirectory: () => "/workspace",
  });
}

describe("hook decision allow compatibility", () => {
  it('accepts top-level decision "allow" as an explicit PreToolUse allow', async () => {
    const events: SessionEvent[] = [];
    const result = await runnerWithDecision("allow", events).run(preToolInput(), {
      matchValue: "Write",
    });

    expect(result.permissionBehavior).toBe("allow");
    const terminal = events.at(-1);
    expect(terminal?.type).toBe(SessionEventType.HookRunCompleted);
  });

  it("keeps the existing approve spelling working", async () => {
    const result = await runnerWithDecision("approve").run(preToolInput(), {
      matchValue: "Write",
    });
    expect(result.permissionBehavior).toBe("allow");
  });
});
