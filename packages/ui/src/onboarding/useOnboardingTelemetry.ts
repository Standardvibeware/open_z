// FORK(open_z): onboarding 曝光/完成上报已随遥测栈删除，保留 no-op。
// 返回的 captureEnd 保持原语义占位（结束曝光快照），不再上报任何事件。
export function useOnboardingTelemetry(_options: {
  platform: unknown;
  visible: boolean;
  step: 0 | 1 | 2;
  occupation: unknown;
  mode: unknown;
  memory: boolean;
  suggestions: boolean;
  migration: boolean;
}): (...args: unknown[]) => () => void {
  return (..._args: unknown[]) => () => {};
}