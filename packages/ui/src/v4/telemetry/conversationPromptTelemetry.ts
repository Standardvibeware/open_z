// FORK(open_z)：prompt 遥测 extraDetail 已随遥测栈删除；保留导出为恒空对象，
// seed 结构仍在 Composer 提交链路中传递但不再有消费方。
export function buildV4ConversationPromptTelemetryExtraDetail(
  _params: unknown,
): Record<string, unknown> {
  return {};
}
