import { describe, expect, it, vi } from "vitest";
import {
  WORKFLOW_TERMINAL_NOTIFICATION_INPUT_KIND,
  createRootTraceContext,
  createSessionId,
  type MessageWithParts,
  type SessionInputRecord,
} from "@zcode/contracts";
import type { AgentRuntimeInternal } from "../src/runtime/internal.js";
import { restoreWorkflowTerminalNotifications } from "../src/runtime/methods/workflow-terminal-notifications.js";

const sessionId = createSessionId("workflow-terminal-restore");
const traceContext = createRootTraceContext({ sessionId });

function outboxRow(overrides: Partial<SessionInputRecord> = {}): SessionInputRecord {
  return {
    id: "workflow-terminal:run-1:row",
    sessionID: sessionId,
    kind: WORKFLOW_TERMINAL_NOTIFICATION_INPUT_KIND,
    delivery: "queue",
    payload: {
      text: "",
      runId: "run-1",
      status: "completed",
      name: "Run One",
      toolCallId: "tool-call-1",
    },
    admittedSequence: 0,
    status: "admitted",
    time: { created: 1, updated: 1 },
    ...overrides,
  };
}

function runtimeFor(rows: SessionInputRecord[], snapshot?: Record<string, unknown>) {
  const listSessionInputs = vi.fn(async () => rows);
  const markSessionInputPromoted = vi.fn(async () => {});
  const settleSessionInput = vi.fn(async () => {});
  const addUser = vi.fn();
  const persistSyntheticUserNoticeForSession = vi.fn(async () => {});
  const getTask = vi.fn(async () => snapshot);
  const runtime = {
    sessionId,
    workingDirectory: "/workspace",
    messageHistory: { addUser },
    persistSyntheticUserNoticeForSession,
    sessionStore: {
      listSessionInputs,
      markSessionInputPromoted,
      settleSessionInput,
    },
    dynamicWorkflowRunPort: { getTask },
    logger: { info: vi.fn(), warn: vi.fn() },
  } as unknown as AgentRuntimeInternal;
  return {
    runtime,
    listSessionInputs,
    markSessionInputPromoted,
    settleSessionInput,
    addUser,
    persistSyntheticUserNoticeForSession,
    getTask,
  };
}

describe("restoreWorkflowTerminalNotifications", () => {
  it("turns an admitted workflow terminal outbox row into a model-only notification message", async () => {
    const row = outboxRow();
    const snapshot = {
      taskId: "run-1",
      runId: "run-1",
      status: "completed",
      runStatus: "completed",
      name: "Run One",
      description: "Run One",
      startedAt: new Date(1),
      completedAt: new Date(2),
      output: "finished",
    };
    const ctx = runtimeFor([row], snapshot);

    await restoreWorkflowTerminalNotifications.call(ctx.runtime, [], traceContext);

    expect(ctx.getTask).toHaveBeenCalledWith("run-1");
    expect(ctx.addUser).toHaveBeenCalledTimes(1);
    expect(ctx.persistSyntheticUserNoticeForSession).toHaveBeenCalledTimes(1);
    const persisted = ctx.persistSyntheticUserNoticeForSession.mock.calls[0]?.[0] as {
      metadata: { inputPresentation: string; originMeta: { workId: string; workflowNotification: { kind: string } } };
      source: string;
      text: string;
      visibility: string;
    };
    expect(persisted.source).toBe("background_task");
    expect(persisted.visibility).toBe("model-only");
    expect(persisted.text).toContain("<task-id>run-1</task-id>");
    expect(persisted.text).toContain("finished");
    expect(persisted.metadata.inputPresentation).toBe("task_notification");
    expect(persisted.metadata.originMeta.workId).toBe("run-1");
    expect(persisted.metadata.originMeta.workflowNotification.kind).toBe("terminal");
    expect(ctx.markSessionInputPromoted).toHaveBeenCalledWith({
      id: row.id,
      sessionID: sessionId,
      promotedMessageID: expect.any(String),
    });
  });

  it("does not duplicate a notification already present in the transcript", async () => {
    const row = outboxRow();
    const existing = {
      info: {
        id: "existing-message-id",
        metadata: {
          originMeta: {
            backgroundSource: "workflow",
            title: "Run One",
            workId: "run-1",
            workflowNotification: { kind: "terminal", status: "completed", summary: "done" },
          },
        },
      },
      parts: [],
    } as unknown as MessageWithParts;
    const ctx = runtimeFor([row]);

    await restoreWorkflowTerminalNotifications.call(ctx.runtime, [existing], traceContext);

    expect(ctx.persistSyntheticUserNoticeForSession).not.toHaveBeenCalled();
    expect(ctx.addUser).not.toHaveBeenCalled();
    expect(ctx.markSessionInputPromoted).toHaveBeenCalledWith({
      id: row.id,
      sessionID: sessionId,
      promotedMessageID: "existing-message-id",
    });
  });

  it("discards superseded outbox rows without producing a notification", async () => {
    const row = outboxRow();
    row.payload = { ...row.payload, status: "stopped", stopReason: "superseded" };
    const ctx = runtimeFor([row], {
      taskId: "run-1",
      runId: "run-1",
      status: "cancelled",
      runStatus: "stopped",
      stopReason: "superseded",
    });

    await restoreWorkflowTerminalNotifications.call(ctx.runtime, [], traceContext);

    expect(ctx.persistSyntheticUserNoticeForSession).not.toHaveBeenCalled();
    expect(ctx.settleSessionInput).toHaveBeenCalledWith({
      id: row.id,
      sessionID: sessionId,
      reason: "superseded",
      status: "discarded",
    });
  });
});
