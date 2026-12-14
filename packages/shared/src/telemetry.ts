// FORK(open_z)：遥测上报栈（renderer payload → main → /report、ARMS 自定义事件）已删除。
// 仅保留协议侧仍引用的 Skill 名称脱敏函数；不再有任何上报出口或遥测 payload 类型。

const MAX_TELEMETRY_SKILL_NAME_LENGTH = 64;
const TELEMETRY_SKILL_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*$/u;
// 拒绝形状合法但像凭据的字面量，避免把 secret 当作 skill 标识继续传递。
const SECRET_LIKE_TOKEN_PATTERN = /(?:sk|rk|pk)-[A-Za-z0-9_-]{8,}|gh[pousr]_[A-Za-z0-9_]{10,}|AKIA[0-9A-Z]{12,}|AIza[0-9A-Za-z_-]{16,}/iu;

/**
 * 只用于已解析的 Skill 名称，不能据此信任模型请求参数。
 * 不 trim 或截断，以免把敏感文本残片变成看似合法的标识。
 */
export function sanitizeTelemetrySkillName(value: unknown): string {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value.length > MAX_TELEMETRY_SKILL_NAME_LENGTH ||
    !TELEMETRY_SKILL_NAME_PATTERN.test(value) ||
    SECRET_LIKE_TOKEN_PATTERN.test(value)
  ) {
    return "unknown";
  }
  return value;
}
