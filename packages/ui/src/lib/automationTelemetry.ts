import {
  decodeCustomModelValue,
  type ModelSelection,
  type ZCodeAutomation,
} from "@zcode/shared";
import type { ProviderSettingsView } from "@zcode/services";
import { isApiKeyAccess } from "@zcode/provider";

// FORK(open_z)：automation 漏斗上报已随遥测栈删除。保留 UI 仍引用的模型归因
// 解析（resolveAutomation*）；report* 为 no-op，legacy 报表桶映射一并移除。

type TelemetryPlatform = unknown;

export function resolveAutomationModelTelemetry(
  modelValue: string | null | undefined,
  explicitProvider: string | null | undefined,
  providerSettingsView: ProviderSettingsView | null,
): Record<"model_name" | "model_provider" | "provider_name", string> {
  const model = modelValue?.trim() ?? "";
  const custom = decodeCustomModelValue(model);
  const slash = model.indexOf("/");
  const providerId =
    explicitProvider?.trim() ||
    custom?.providerId?.trim() ||
    (slash > 0 ? model.slice(0, slash).trim() : "");
  const modelName =
    custom?.modelName?.trim() || (slash > 0 ? model.slice(slash + 1).trim() : model);
  const provider = providerSettingsView?.providers.find(
    (candidate) => candidate.providerId === providerId,
  );
  let providerName = "";
  const baseURL = provider?.effectiveConfig.api?.baseUrl?.trim();
  if (
    provider &&
    provider.effectiveConfig.group === "standard-personal" &&
    !provider.templateId &&
    isApiKeyAccess(provider.effectiveConfig.access) &&
    baseURL
  ) {
    try {
      providerName = new URL(baseURL).hostname;
    } catch {
      providerName = "";
    }
  }
  return {
    model_name: modelName,
    model_provider: providerId,
    provider_name: providerName,
  };
}

export function resolveAutomationSelectionTelemetry(
  selection: ModelSelection | null | undefined,
  providerSettingsView: ProviderSettingsView | null,
): Record<"model_name" | "model_provider" | "provider_name", string> {
  return resolveAutomationModelTelemetry(
    selection ? `${selection.providerId}/${selection.modelId}` : undefined,
    selection?.providerId,
    providerSettingsView,
  );
}

export function reportAutomationCreateResult(
  _platform: TelemetryPlatform,
  _params: {
    automationId?: string;
    cronExpr: string;
    templateId?: string;
    error?: string | null;
    modelFields: Record<"model_name" | "model_provider" | "provider_name", string>;
  },
): Promise<void> {
  return Promise.resolve();
}

export function reportAutomationActionClick(
  _platform: TelemetryPlatform,
  _params: {
    action: "run_now" | "delete";
    source: "list" | "editor";
    automation: ZCodeAutomation;
    providerSettingsView: ProviderSettingsView | null;
  },
): Promise<void> {
  return Promise.resolve();
}
