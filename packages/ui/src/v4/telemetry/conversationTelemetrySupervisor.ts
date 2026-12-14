// FORK(open_z)：conversation telemetry 引擎与本地 TTFT 管道已随遥测栈删除。
// 本文件保留 Composer/SessionPane 仍引用的 seed 类型、ACK 落定裁决入口和
// supervisor 类骨架；所有方法为 no-op，Web/mobile 原本就运行在 supervisor 为
// null 的同一路径上，桌面端现在与之一致。

export interface ConversationPromptTelemetrySeed {
  sendTime: number;
  extraDetail?: Record<string, unknown>;
  sendClickId?: string;
  queueConfirmed?: boolean;
  localTtft?: unknown;
}

export type ConversationSendAckSettlement =
  | { kind: "awaitRender"; ackStatus: string }
  | { kind: "settled"; status: string; ackStatus: string; reasonCode?: string };

/** 遥测删除后不再有 send_result 落定消费方；恒返回 null 让调用块整体跳过。 */
export function resolveSendAckSettlement(
  _ack: unknown,
): ConversationSendAckSettlement | null {
  return null;
}

export function resolveConversationRewindTarget(
  _window: unknown,
  _rowId: unknown,
): { targetMessageId?: string } {
  return {};
}

export function buildConversationRewindTelemetryEvent(_input: unknown): {
  elementName: string;
  eventRegion: string;
  eventType: string;
  eventExtraDetail: Record<string, string>;
} {
  return { elementName: "conversation_rewind", eventRegion: "app", eventType: "ck", eventExtraDetail: {} };
}

export function buildPermissionPromptResultTelemetryEvent(_input: unknown): {
  elementName: string;
  eventRegion: string;
  eventType: string;
  eventExtraDetail: Record<string, string>;
} {
  return {
    elementName: "permission_prompt_result",
    eventRegion: "app",
    eventType: "result",
    eventExtraDetail: {},
  };
}

export function createPermissionPromptShownClock(): {
  markShown(interactionId: string, shownAt: number): void;
  claimReport(interactionId: string, ackStatus: string): { report: boolean; shownAt: number };
} {
  return {
    markShown(_interactionId: string, _shownAt: number) {},
    claimReport(_interactionId: string, _ackStatus: string) {
      return { report: false, shownAt: 0 };
    },
  };
}

export class ConversationTelemetrySupervisor {
  hasPendingSendRenders(): boolean {
    return false;
  }
  notifyUserInputRendered(_sourceCommandId: string): void {}
  acceptPromptSeed(_input: unknown): void {}
  awaitSendRender(_input: unknown): void {}
  settleSendResult(_input: unknown): void {}
  recordSendClick(input: {
    seed: ConversationPromptTelemetrySeed;
    [key: string]: unknown;
  }): ConversationPromptTelemetrySeed {
    return input.seed;
  }
  resetComposerInputStart(): void {}
  recordComposerInputStart(..._args: unknown[]): void {}
  recordComposerFocus(..._args: unknown[]): void {}
  recordComposerFocusClick(..._args: unknown[]): void {}
  reportVisibleChatError(..._args: unknown[]): void {}
  noteInterruptIntent(..._args: unknown[]): () => void {
    return () => {};
  }
  attachForeground(..._args: unknown[]): void {}
  dispose(): void {}
}
