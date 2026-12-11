// FORK(open_z)：React 错误 ARMS 上报已随遥测栈删除；ErrorBoundary 的上报入口
// 保留为 no-op，错误仍走既有 UI 呈现与日志路径。
export function reportReactErrorToArms(_params: {
  error: unknown;
  componentStack: string;
  [key: string]: unknown;
}): void {}
