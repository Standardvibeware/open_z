import { useCallback, useContext } from "react";
import {
  BIGMODEL_PROVIDER_ID,
  BUILTIN_MODEL_PROVIDER_IDS,
  ZAI_PROVIDER_ID,
  isZaiCodingPlanProviderId,
} from "@zcode/shared";
import { StoreContext } from "@/store/StoreProvider.js";
import type { InterfaceMode } from "@/lib/interfaceMode.js";

// FORK(open_z): UI 业务事件上报（reportTelemetryEvent → ARMS）已随遥测栈删除。
// reportAppTelemetryEvent 与相关 hook 保留为 no-op，调用点无需改动；
// 不再收集 renderer 上下文，也不再经 IPC 上报。

type ReportTelemetryPlatform = unknown;

export function resolveProviderTelemetryLabel(providerId: string): string {
  if (providerId === ZAI_PROVIDER_ID || isZaiCodingPlanProviderId(providerId)) {
    return "z.ai";
  }
  if (
    providerId === BIGMODEL_PROVIDER_ID ||
    providerId === BUILTIN_MODEL_PROVIDER_IDS.bigmodelIndividualCodingPlan ||
    providerId === BUILTIN_MODEL_PROVIDER_IDS.bigmodelTeamCodingPlan ||
    providerId === BUILTIN_MODEL_PROVIDER_IDS.bigmodelStartPlan
  ) {
    return "bigmodel";
  }
  return providerId;
}

export function resolvePresetModelProviderTelemetryLabel(presetId: string): string {
  return resolveProviderTelemetryLabel(presetId);
}

export async function reportAppTelemetryEvent(
  _platform: ReportTelemetryPlatform,
  _payload: {
    elementName: string;
    eventRegion: string;
    eventType: string;
    eventText?: string;
    eventExtraDetail: Record<string, string>;
    userId?: string;
    talkId?: string;
    messageId?: string;
  },
  _scope: string,
): Promise<void> {}

/**
 * `app_login_result`（2026-12-04）：一次 OAuth 登录尝试的结局。之前只有点击（app_login_ck）和成功
 * （app_login_success），新设备里约一成点了登录却没成功，看不出是过期、被拒还是用户放弃。
 * - result：success / failed / cancelled
 * - reason：failed 时的固定原因码（见 classifyOAuthLoginFailure），其余为空串；不带任何错误原文
 * - flow：polling / deep_link（成功或失败发生在哪条回调路径），启动失败和取消为空串
 * - wait_ms：距本窗口这次点击登录（startLogin）的毫秒数
 * 同一次尝试只报一次结局（成功后迟到的 deep link 失败、重复取消都不再报）；本窗口没有发起过登录
 * （例如启动时恢复会话、别的窗口发起的登录）时不报。
 */
export type OAuthLoginFailureReason =
  | "start_failed"
  | "expired"
  | "denied"
  | "invalid_response"
  | "callback_failed"
  | "setup_failed"
  | "other";

let oauthLoginAttemptStartedAt: number | null = null;

export function markOAuthLoginAttemptStarted(now = Date.now()): void {
  oauthLoginAttemptStartedAt = now;
}

/** services 抛出的 OAuth flow 错误只有中文 message，按固定文案归类；其它（含服务端原文）记 other。 */
export function classifyOAuthLoginFailure(
  error: unknown,
  phase: "polling" | "deep_link",
): OAuthLoginFailureReason {
  const message = error instanceof Error ? error.message : String(error ?? "");
  if (message.includes("OAuth flow 已过期")) return "expired";
  if (message.includes("OAuth flow 授权失败")) return "denied";
  if (message.includes("OAuth flow 查询响应无效")) return "invalid_response";
  return phase === "deep_link" ? "callback_failed" : "other";
}

export function reportOAuthLoginResult(
  platform: ReportTelemetryPlatform,
  input: {
    result: "success" | "failed" | "cancelled";
    reason?: OAuthLoginFailureReason;
    flow?: "polling" | "deep_link";
    loginProvider?: string;
  },
  scope: string,
  now = Date.now(),
): void {
  const startedAt = oauthLoginAttemptStartedAt;
  if (startedAt === null) return;
  // 结局只报一次：清掉起点后，同一尝试的迟到回调（重复 deep link、取消后到的失败）不会再算。
  oauthLoginAttemptStartedAt = null;
  void reportAppTelemetryEvent(
    platform,
    {
      elementName: "app_login_result",
      eventRegion: "app",
      eventType: "result",
      eventExtraDetail: {
        result: input.result,
        reason: input.result === "failed" ? (input.reason ?? "other") : "",
        flow: input.flow ?? "",
        login_provider: input.loginProvider ?? "",
        wait_ms: String(Math.max(0, now - startedAt)),
      },
    },
    scope,
  );
}

/** 只在埋点边界映射；没有交互来源时不假定默认编程模式。 */
export function toTelemetryUiMode(mode: InterfaceMode | undefined): "work" | "code" | "unknown" {
  return mode === "office" ? "work" : mode === "coding" ? "code" : "unknown";
}

export function useInterfaceModeTelemetry(
  _platform: unknown,
  _enabled: boolean,
): void {}

/** 用户入口显式调用；初始化、快捷键及广播仍使用原 store 命令。 */
export function useSetInterfaceModeWithTelemetry(
  _platform: ReportTelemetryPlatform,
  _eventRegion: "app.profile" | "app.setting" | "app.onboarding",
): (mode: InterfaceMode) => void {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useSetInterfaceModeWithTelemetry 必须在 StoreProvider 内使用");
  return useCallback((mode: InterfaceMode) => {
    store.getState().setInterfaceMode(mode);
  }, [store]);
}
