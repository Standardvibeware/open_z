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
