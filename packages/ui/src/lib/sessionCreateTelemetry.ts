// FORK(open_z)：session_create 上报已随遥测栈删除，保留导出签名作 no-op 透传。
export function createSessionCreateReporter() {
  return async (..._args: unknown[]): Promise<void> => {};
}

export const reportSessionCreate = createSessionCreateReporter();
