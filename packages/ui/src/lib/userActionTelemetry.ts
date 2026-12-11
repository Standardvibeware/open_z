// FORK(open_z): 渲染进程 ui_action trace（RendererActionTrace → ARMS）已随遥测栈删除。
// 保留 runUserAction / startUserAction 作为纯透传包装，调用点无需改动；
// 不再产生任何 span、批次或上报。
export type UserActionTrigger = string;
export type UserActionResultSource = string;

export interface UserActionTelemetryClock {
  now(): number;
  setNow?(value: number): void;
}

export interface StartUserActionInput {
  featureId: string;
  action: string;
  trigger: string;
  surface?: string;
  timeoutMs?: number;
  workspaceKind?: string;
  remoteKind?: string;
  automationKind?: string;
}

export interface UserActionResult {
  resultSource?: string;
  failureStage?: string;
  stateAfter?: string;
  configured?: boolean;
  requiresRestart?: boolean;
  sectionId?: string;
  valueAfter?: string;
  admissionResult?: string;
}

export interface UserActionFailure extends UserActionResult {
  failureStage: string;
}

export interface UserActionHandle {
  complete(result?: UserActionResult): void;
  fail(failure: UserActionFailure): void;
  reject(result?: UserActionResult): void;
  cancel(): void;
  noop(): void;
}

export interface UserActionTelemetry {
  start(input: StartUserActionInput): UserActionHandle;
}

const NOOP_ACTION_HANDLE: UserActionHandle = {
  complete() {},
  fail() {},
  reject() {},
  cancel() {},
  noop() {},
};

export function setUserActionTelemetry(_telemetry: UserActionTelemetry | null): void {}

export function startUserAction(_input: StartUserActionInput): UserActionHandle {
  return NOOP_ACTION_HANDLE;
}

export async function runUserActionAsync<T>(options: {
  input: StartUserActionInput;
  operation: () => Promise<T>;
  completed?: UserActionResult | ((value: T) => UserActionResult);
  failureStage: string;
}): Promise<T> {
  return await options.operation();
}

export function runUserAction<T>(options: {
  input: StartUserActionInput;
  operation: () => T;
  completed?: UserActionResult | ((value: T) => UserActionResult);
  failureStage: string;
}): T {
  return options.operation();
}
