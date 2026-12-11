// FORK(open_z)：session open ARMS 计量已随遥测栈删除。本文件只保留 UI 层仍在
// 引用的类型定义（SessionLease.openKind / openTrigger 等），不再产生任何上报。

export type SessionOpenKind = "cold" | "warm" | "keep_warm";
export type SessionOpenTrigger =
  | "sidebar"
  | "search"
  | "deeplink"
  | "reload"
  | "subagent"
  | "selection"
  | "split"
  | "pane";
export type SessionOpenStatus = "success" | "failed" | "timeout";
export type SessionOpenProcessState = "spawned" | "reused";
export type SessionOpenRuntimeState = "cold" | "warm";
