// FORK(open_z)：UI perf ARMS 计量已随遥测栈删除；保留 launch-to-input 与输入
// 卡顿两个入口为 no-op，调用点无需改动。
export interface LaunchToInputTimings {
  [key: string]: unknown;
}

export function reportUiLaunchToInput(_timings: LaunchToInputTimings): void {}

export function recordInputLag(_params: unknown): void {}
