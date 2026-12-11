// FORK(open_z)：遥测运行时（OTLP exporter、trace/metric SDK、deviceMid 持久化）已删除。
// 本包保留为惰性 shim：模型遥测 bootstrap 恒为 disabled，prepare/shutdown 均为 no-op，
// bootstrap/core 的既有装配与测试引用无需改动，也不再有任何上报路径。
import type {
  AgentExecutionTelemetryPort,
  AgentTelemetryRuntimeOwner,
  ModelExecutionTelemetryPort,
} from "@zcode/contracts/telemetry";
import type { ModelStatusSink } from "@zcode/contracts/model";

export interface CreateModelTelemetryOptions {
  owner?: AgentTelemetryRuntimeOwner;
  sessionId?: string;
}

export interface ModelTelemetryBootstrap {
  agentExecution: AgentExecutionTelemetryPort;
  enabled: boolean;
  modelExecution: ModelExecutionTelemetryPort;
  statusSink?: ModelStatusSink;
  shutdown(): Promise<void>;
}

const disabledExecution: AgentExecutionTelemetryPort &
  ModelExecutionTelemetryPort = {} as AgentExecutionTelemetryPort & ModelExecutionTelemetryPort;

export function createModelTelemetry(
  _options: CreateModelTelemetryOptions = {},
): ModelTelemetryBootstrap {
  return {
    agentExecution: disabledExecution,
    enabled: false,
    modelExecution: disabledExecution,
    async shutdown() {},
  };
}

export async function shutdownPreparedModelTelemetry(): Promise<void> {}
