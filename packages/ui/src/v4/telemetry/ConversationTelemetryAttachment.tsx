import type { ReactNode } from "react";
import type { ConversationTelemetrySupervisor } from "./conversationTelemetrySupervisor.js";

// FORK(open_z)：conversation telemetry attachment 已随遥测栈删除。
// Workspace/Pane attachment 现在只透传 children；scoped supervisor 恒为 null，
// foreground 开关恒为 false —— 与删除前 Web/mobile 的 null-supervisor 路径一致。

export interface ConversationTelemetryAttachmentScope {
  workspacePath: string;
  workspaceIdentity?: string;
  remoteSessionId?: string | null;
}

type AttachmentServices = unknown;

export function ConversationTelemetryWorkspaceAttachment({
  children,
}: ConversationTelemetryAttachmentScope & {
  enabled: boolean;
  foregroundEnabled?: boolean;
  services: AttachmentServices;
  children: ReactNode;
}): ReactNode {
  return children;
}

export function ConversationTelemetryPaneAttachment({
  children,
}: {
  services: AttachmentServices;
  scope: ConversationTelemetryAttachmentScope;
  children: ReactNode;
}): ReactNode {
  return children;
}

export function useScopedConversationTelemetrySupervisor(
  _scope?: ConversationTelemetryAttachmentScope,
): ConversationTelemetrySupervisor | null {
  return null;
}

export function useScopedConversationTelemetryForegroundEnabled(
  _scope?: ConversationTelemetryAttachmentScope,
): boolean {
  return false;
}
