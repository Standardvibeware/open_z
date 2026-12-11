import type { IncomingMessage, ServerResponse } from "node:http";

// FORK(open_z)：遥测 /report 端点已随遥测栈删除。保留 /__e2e/marketing/telemetry
// 查询路由（恒返回空列表）以维持既有 e2e 脚手架兼容；对 /report 的任何残留
// 请求一律 204 吞掉，不再做 header/body 一致性断言。
export function createTelemetryReportFixture() {
  const reports: Array<Record<string, unknown>> = [];
  return async (req: IncomingMessage, res: ServerResponse) => {
    const path = new URL(req.url ?? "/", "http://localhost").pathname;
    if (path === "/__e2e/marketing/telemetry") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(reports));
      return true;
    }
    if (path !== "/api/v1/event/report") return false;
    for await (const _chunk of req) {
      // drain
    }
    res.writeHead(204);
    res.end();
    return true;
  };
}
