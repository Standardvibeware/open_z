// FORK(open_z)：遥测启动装配（OTLP 端点解析、deviceMid 持久化）已随遥测栈删除。
// prepareZCodeTelemetryEnv 现为恒等透传：不再向 Agent 子进程注入任何 ZCODE_TELEMETRY_* /
// OTEL_* / deviceMid 环境变量。
export async function prepareZCodeTelemetryEnv(
  env: NodeJS.ProcessEnv = process.env,
  _options: unknown = {},
): Promise<NodeJS.ProcessEnv> {
  return env;
}

/** 与 prepareZCodeTelemetryEnv 对称；遥测删除后没有进程级 Owner 需要关闭。 */
export async function shutdownZCodeTelemetry(): Promise<void> {}
