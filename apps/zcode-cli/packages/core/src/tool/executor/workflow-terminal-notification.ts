// 动态工作流 run 终态通知的文本铸造。
// 从 BackgroundTaskTracker 抽出，供正常后台结算与恢复时的持久化出站记录共用同一份格式。
import { formatTaskNotification } from "../../runtime-task/notification.js";
import { describeWorkflowScriptPath } from "../handlers/workflow-script-path.js";
import type { ExecutableToolCall } from "../types.js";
import { isDynamicWorkflowRunDispatchToolName } from "./background-task-registry.js";
import { isRecord } from "./utils.js";
import {
  buildWorkflowReportsNotificationSection,
  type BackgroundTaskSnapshot,
  buildWorkflowTaskSummary,
  serializeWorkflowArtifact,
  runtimeString,
  workflowSnapshotArtifacts,
  workflowSnapshotReportCount,
  workflowSnapshotReports,
  workflowSnapshotScriptPath,
  workflowSnapshotTerminal,
  workflowTaskSubject,
} from "./workflow-artifact.js";
import {
  buildWorkflowArtifactsNotificationSection,
  WORKFLOW_ARTIFACTS_NOTIFICATION_MAX_LINES,
} from "./workflow-published-artifacts.js";

export interface WorkflowTerminalNotificationTextInput {
  toolCall: Pick<ExecutableToolCall, "id" | "name"> & { input?: unknown };
  taskId: string;
  status: string;
  snapshot: BackgroundTaskSnapshot | undefined;
  launchOutput?: Record<string, unknown>;
  workingDirectory: string;
  stopInitiator?: "user" | "model";
}

export function formatWorkflowTerminalNotification(
  input: WorkflowTerminalNotificationTextInput,
): string {
  const { toolCall, taskId, status, snapshot, launchOutput, workingDirectory } = input;
  const toolCallRef = toolCall as ExecutableToolCall;
  const output =
    snapshot && "output" in snapshot && isRecord(snapshot.output)
      ? snapshot.output
      : launchOutput;
  const subject = workflowTaskSubject(toolCallRef, taskId, snapshot, output);
  const notificationStatus = normalizeBackgroundTaskNotificationStatus(status);
  const terminal = workflowSnapshotTerminal(status, snapshot);
  const stopReason = terminal?.stopReason ?? (status === "cancelled" ? input.stopInitiator : undefined);
  const summary = buildWorkflowTaskSummary({
    lost: status === "lost",
    status: notificationStatus,
    runStatus: terminal?.runStatus,
    stopReason,
    subject,
  });
  const isDynamicWorkflow = isDynamicWorkflowRunDispatchToolName(toolCall.name);
  const result = isDynamicWorkflow
    ? serializeWorkflowArtifact(snapshot && "output" in snapshot ? snapshot.output : undefined)
    : stringField(output, "response");
  const reports = isDynamicWorkflow
    ? buildWorkflowReportsNotificationSection(
        workflowSnapshotReports(snapshot),
        workflowSnapshotReportCount(snapshot),
      )
    : undefined;
  const artifacts = isDynamicWorkflow
    ? buildWorkflowArtifactsNotificationSection(
        workflowSnapshotArtifacts(snapshot),
        WORKFLOW_ARTIFACTS_NOTIFICATION_MAX_LINES,
      )
    : undefined;
  const scriptPath = isDynamicWorkflow ? workflowSnapshotScriptPath(snapshot) : undefined;
  return formatTaskNotification({
    description: subject,
    ...(isDynamicWorkflow ? { deliveryGuidance: true } : {}),
    ...(scriptPath === undefined
      ? {}
      : { scriptPath: describeWorkflowScriptPath(scriptPath, workingDirectory) }),
    error: snapshot && "error" in snapshot ? runtimeString(snapshot.error) : undefined,
    ...(reports === undefined ? {} : { reports }),
    ...(artifacts === undefined ? {} : { artifacts }),
    result,
    status: notificationStatus,
    ...(terminal?.runStatus === undefined ? {} : { runStatus: terminal.runStatus }),
    ...(stopReason === undefined ? {} : { stopReason }),
    ...(terminal?.failure === undefined ? {} : { failure: terminal.failure }),
    summary,
    taskId,
    taskType: "local_workflow",
    toolUseId: toolCall.id ?? taskId,
  });
}

function normalizeBackgroundTaskNotificationStatus(status: string): "completed" | "failed" | "killed" {
  switch (status) {
    case "completed":
      return "completed";
    case "cancelled":
    case "timed_out":
    case "killed":
    case "stopped":
      return "killed";
    default:
      return "failed";
  }
}

function stringField(record: Record<string, unknown> | undefined, key: string): string | undefined {
  const value = record?.[key];
  return typeof value === "string" ? value : undefined;
}
