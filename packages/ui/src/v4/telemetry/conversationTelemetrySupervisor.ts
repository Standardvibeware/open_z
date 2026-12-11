// FORK(open_z)：conversation telemetry 引擎与本地 TTFT 管道已随遥测栈删除。
// 本文件保留 Composer/SessionPane 仍引用的 seed 类型、ACK 落定裁决入口和
// supervisor 类骨架；所有方法为 no-op，Web/mobile 原本就运行在 supervisor 为
// null 的同一路径上，桌面端现在与之一致。

export interface ConversationPromptTelemetrySeed {
  sendTime: number;
  extraDetail?: Record<string, unknown>;
  sendClickId?: string;
  queueConfirmed?: boolean;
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
  attachForeground(..._args: unknown[]): void {}
  dispose(): void {}
}
