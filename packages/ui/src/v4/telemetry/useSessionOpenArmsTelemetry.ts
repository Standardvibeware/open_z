// FORK(open_z)：session open 计量 hook 已随遥测栈删除；保留签名 no-op，
// 调用点（SessionPane）无需改动。
export interface UseSessionOpenArmsTelemetryParams {
  sessionId?: unknown;
  snapshot?: unknown;
  openTiming?: unknown;
  rendererTiming?: unknown;
  openKind?: unknown;
  openTrigger?: unknown;
  startedAt?: unknown;
  status?: unknown;
  lastError?: unknown;
  enabled?: unknown;
  readOnly?: unknown;
  reporter?: unknown;
}

export function useSessionOpenArmsTelemetry(_params: UseSessionOpenArmsTelemetryParams): void {}
