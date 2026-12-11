import { redactTelemetryText } from "./telemetryRedaction.js";

// FORK(open_z)：遥测上报栈（renderer payload → main → /report、ARMS 自定义事件）已删除。
// 本文件只保留协议/客户端仍引用的 payload 类型与 Skill 名称脱敏函数，不再有任何上报出口。

export type TelemetryUiMode = "work" | "code" | "unknown";

export interface TelemetryRendererContext {
  /** UI 当前界面模式；旧 renderer 缺失时由上报边界归为 unknown。 */
  uiMode?: TelemetryUiMode;
  clientTimezone: string;
  clientLanguage: string;
  screenResolution: string;
}

export interface TelemetryEventPayload {
  elementName: string;
  eventRegion: string;
  eventType: string;
  eventText?: string;
  eventExtraDetail: Record<string, string>;
  userId?: string;
  talkId?: string;
  messageId?: string;
}

export interface RendererTelemetryEventPayload extends TelemetryEventPayload {
  context: TelemetryRendererContext;
}

const MAX_TELEMETRY_SKILL_NAME_LENGTH = 64;
const TELEMETRY_SKILL_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*$/u;

/**
 * 只用于已解析的 Skill 名称，不能据此信任模型请求参数。
 * 不 trim 或截断，以免把敏感文本残片变成看似合法的标识；出网时再次检查同一规则。
 */
export function sanitizeTelemetrySkillName(value: unknown): string {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value.length > MAX_TELEMETRY_SKILL_NAME_LENGTH ||
    !TELEMETRY_SKILL_NAME_PATTERN.test(value) ||
    redactTelemetryText(value) !== value
  ) {
    return "unknown";
  }
  return value;
}
