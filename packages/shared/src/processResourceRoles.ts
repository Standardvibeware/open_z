/**
 * 进程资源角色（资源管理器进程分组）。
 * FORK(open_z)：原 processResourceTelemetry.ts 中的 ARMS 事件管道已删除；
 * 这里只保留资源管理器 UI 仍在使用的角色类型。
 */

/** 进程角色全集。 */
export const PROCESS_RESOURCE_ROLES = [
  "main",
  "renderer_main",
  "renderer_guest",
  "gpu",
  "chromium_other",
  "host",
  "scheduler",
  "cli_chat",
  "cli_aux",
  "mcp",
] as const;

export type ProcessResourceRole = (typeof PROCESS_RESOURCE_ROLES)[number];

/** 样本归属的运行面。 */
export type ProcessResourceRuntimeSurface = "local" | "remote";
