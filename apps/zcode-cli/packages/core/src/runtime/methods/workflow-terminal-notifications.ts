// 动态工作流 run 终态通知的恢复：读取 durable 出站账本（session_input），把上次进程
// 未送达的终态通知作为 model-only 用户消息写回 transcript，随下一轮模型输入一起送达。
import {
  WORKFLOW_TERMINAL_NOTIFICATION_INPUT_KIND,
  createMessageId,
  type BackgroundResultOriginMeta,
  type MessageWithParts,
  type TraceContext,
} from "@zcode/contracts";
import type { ExecutableToolCall } from "../../tool/types.js";
import type { BackgroundTaskSnapshot } from "../../tool/executor/workflow-artifact.js";
import { buildWorkflowNotificationOriginMeta } from "../../tool/executor/workflow-artifact.js";
import { formatWorkflowTerminalNotification } from "../../tool/executor/workflow-terminal-notification.js";
import { runtimeInputMetadata } from "../../agent/runtime-input-presentation.js";
import type { AgentRuntimeInternal } from "../internal.js";

interface StoredWorkflowTerminalPayload {
  runId?: unknown;
  status?: unknown;
  stopReason?: unknown;
  toolCallId?: unknown;
  name?: unknown;
  failure?: unknown;
}

/**
 * 恢复上一进程遗留的终态通知。只在 resume 期间调用：
 * - 已在 transcript 中的同 run 通知：把账本行收口为 promoted/discarded，不重复写；
 * - 缺失的：用 run 快照（或账本里保存的最小终态事实）铸出与正常结算同形的通知，
 *   以 model-only 合成用户消息落库，不主动启动模型轮次。
 */
export async function restoreWorkflowTerminalNotifications(
  this: AgentRuntimeInternal,
  messages: readonly MessageWithParts[],
  traceContext: TraceContext,
): Promise<void> {
  const store = this.sessionStore;
  if (!store?.listSessionInputs) return;
  let admitted;
  try {
    admitted = (await store.listSessionInputs({ sessionID: this.sessionId, status: "admitted" })).filter(
      (record) => record.kind === WORKFLOW_TERMINAL_NOTIFICATION_INPUT_KIND,
    );
  } catch (error) {
    this.logger?.warn("Failed to list pending workflow terminal notifications", {
      errorMessage: error instanceof Error ? error.message : String(error),
      event: "dynamic_workflow.terminal_notification.list_failed",
      module: "core.runtime",
    });
    return;
  }
  if (admitted.length === 0) return;

  const seenRuns = new Set<string>();
  for (const record of admitted) {
    const payload = record.payload as StoredWorkflowTerminalPayload;
    const runId = typeof payload.runId === "string" && payload.runId.trim() ? payload.runId : undefined;
    if (!runId) {
      await store
        .settleSessionInput?.({ id: record.id, sessionID: this.sessionId, status: "discarded", reason: "malformed_workflow_notification" })
        .catch(() => undefined);
      continue;
    }
    if (seenRuns.has(runId)) {
      await store
        .settleSessionInput?.({ id: record.id, sessionID: this.sessionId, status: "discarded", reason: "duplicate_workflow_notification" })
        .catch(() => undefined);
      continue;
    }
    seenRuns.add(runId);

    const existing = findExistingTerminalNotification(messages, runId);
    if (existing !== undefined) {
      if (existing.messageID && store.markSessionInputPromoted) {
        await store
          .markSessionInputPromoted({
            id: record.id,
            sessionID: this.sessionId,
            promotedMessageID: existing.messageID,
          })
          .catch(() => undefined);
      } else {
        await store
          .settleSessionInput?.({ id: record.id, sessionID: this.sessionId, status: "discarded", reason: "already_notified" })
          .catch(() => undefined);
      }
      continue;
    }

    let snapshot: BackgroundTaskSnapshot | undefined;
    try {
      snapshot = (await this.dynamicWorkflowRunPort?.getTask?.(runId)) as
        | BackgroundTaskSnapshot
        | undefined;
    } catch (error) {
      this.logger?.warn("Failed to read workflow run snapshot for terminal notification", {
        errorMessage: error instanceof Error ? error.message : String(error),
        event: "dynamic_workflow.terminal_notification.snapshot_failed",
        module: "core.runtime",
        runId,
      });
    }
    if (isSupersededTerminal(payload, snapshot)) {
      await store
        .settleSessionInput?.({ id: record.id, sessionID: this.sessionId, status: "discarded", reason: "superseded" })
        .catch(() => undefined);
      continue;
    }
    const runStatus = terminalRunStatusOf(payload, snapshot);
    const status = trackerStatusForRunStatus(runStatus);
    const effectiveSnapshot = snapshot ?? fallbackTerminalSnapshot(runId, payload);
    const toolCallId =
      typeof payload.toolCallId === "string" && payload.toolCallId.trim()
        ? payload.toolCallId
        : runId;
    const toolCall = {
      id: toolCallId,
      name: "CreateWorkflow",
      input: {},
    } as unknown as ExecutableToolCall;
    const text = formatWorkflowTerminalNotification({
      toolCall,
      taskId: runId,
      status,
      snapshot: effectiveSnapshot,
      workingDirectory: this.workingDirectory,
    });
    const originMeta = buildWorkflowNotificationOriginMeta(
      toolCall,
      runId,
      status,
      effectiveSnapshot,
      undefined,
    );
    const messageID = createMessageId();
    try {
      this.messageHistory.addUser(text, runtimeInputMetadata("task_notification"));
      await this.persistSyntheticUserNoticeForSession({
        messageID,
        metadata: {
          inputPresentation: "task_notification",
          ...(originMeta ? { originMeta } : {}),
          visibility: "model-only",
        },
        sessionId: this.sessionId,
        source: "background_task",
        text,
        traceContext,
        visibility: "model-only",
      });
      await store.markSessionInputPromoted?.({
        id: record.id,
        sessionID: this.sessionId,
        promotedMessageID: messageID,
      });
      this.logger?.info?.("Restored workflow terminal notification from durable ledger", {
        event: "dynamic_workflow.terminal_notification.restored",
        module: "core.runtime",
        runId,
      });
    } catch (error) {
      this.logger?.warn("Failed to restore workflow terminal notification", {
        errorMessage: error instanceof Error ? error.message : String(error),
        event: "dynamic_workflow.terminal_notification.restore_failed",
        module: "core.runtime",
        runId,
      });
    }
  }
}

function findExistingTerminalNotification(
  messages: readonly MessageWithParts[],
  runId: string,
): { messageID?: MessageWithParts["info"]["id"] } | undefined {
  const taskIdPattern = new RegExp(`<task-id>${escapeRegExp(runId)}</task-id>`);
  for (const message of messages) {
    for (const meta of collectOriginMetas(message)) {
      if (
        meta.backgroundSource === "workflow" &&
        meta.workId === runId &&
        meta.workflowNotification?.kind === "terminal"
      ) {
        return { messageID: message.info.id };
      }
    }
    for (const part of message.parts) {
      if (part.type !== "text" || !part.text.includes(`<task-id>${runId}</task-id>`)) continue;
      if (taskIdPattern.test(part.text) && /<status>(?:completed|errored|stopped)<\/status>/.test(part.text)) {
        return { messageID: message.info.id };
      }
    }
  }
  return undefined;
}

function collectOriginMetas(message: MessageWithParts): BackgroundResultOriginMeta[] {
  const metas: BackgroundResultOriginMeta[] = [];
  const messageMeta = message.info.metadata;
  const partMeta = message.parts.find((part) => part.type === "text")?.metadata;
  for (const candidate of [messageMeta?.originMeta, partMeta?.originMeta]) {
    if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) continue;
    const record = candidate as Record<string, unknown>;
    if (
      (record.backgroundSource === "bash" ||
        record.backgroundSource === "subagent" ||
        record.backgroundSource === "workflow") &&
      typeof record.workId === "string" &&
      typeof record.title === "string"
    ) {
      metas.push(candidate as BackgroundResultOriginMeta);
    }
  }
  return metas;
}

function isSupersededTerminal(
  payload: StoredWorkflowTerminalPayload,
  snapshot: BackgroundTaskSnapshot | undefined,
): boolean {
  if (payload.stopReason === "superseded") return true;
  return (
    snapshot !== undefined &&
    "stopReason" in snapshot &&
    (snapshot as { stopReason?: unknown }).stopReason === "superseded"
  );
}

function terminalRunStatusOf(
  payload: StoredWorkflowTerminalPayload,
  snapshot: BackgroundTaskSnapshot | undefined,
): string {
  if (snapshot && "runStatus" in snapshot && typeof snapshot.runStatus === "string") {
    return snapshot.runStatus;
  }
  if (typeof payload.status === "string") return payload.status;
  return "stopped";
}

function trackerStatusForRunStatus(runStatus: string): string {
  if (runStatus === "completed") return "completed";
  if (runStatus === "errored" || runStatus === "failed") return "failed";
  return "cancelled";
}

function fallbackTerminalSnapshot(
  runId: string,
  payload: StoredWorkflowTerminalPayload,
): BackgroundTaskSnapshot {
  const now = new Date();
  const name = typeof payload.name === "string" && payload.name.trim() ? payload.name : undefined;
  const runStatus = terminalRunStatusOf(payload, undefined);
  const stopReason =
    typeof payload.stopReason === "string"
      ? (payload.stopReason as "user" | "model" | "provider" | "interrupted" | "superseded")
      : undefined;
  const failure =
    payload.failure && typeof payload.failure === "object"
      ? (payload.failure as Record<string, unknown>)
      : undefined;
  return {
    taskId: runId,
    runId,
    status: trackerStatusForRunStatus(runStatus),
    startedAt: now,
    completedAt: now,
    ...(name ? { description: name, name } : {}),
    runStatus: runStatus as "completed" | "errored" | "stopped",
    ...(stopReason ? { stopReason } : {}),
    ...(failure
      ? {
          failure,
          ...(typeof failure.message === "string" ? { error: failure.message } : {}),
        }
      : {}),
  } as unknown as BackgroundTaskSnapshot;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
