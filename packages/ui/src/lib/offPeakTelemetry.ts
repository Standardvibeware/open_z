import type { OffPeakTaskCreateResult } from "@zcode/shared";

// FORK(open_z)：off-peak 任务创建结果上报已随遥测栈删除。保留快照冻结类型与
// 创建调度边界（创建本身仍是产品行为），report 为 no-op。

export type OffPeakCreateEventRegion = "app.session" | "app.automations";

export interface OffPeakCreateTelemetrySource {
  eventRegion: OffPeakCreateEventRegion;
  templateId: string;
}

export interface OffPeakCreateTelemetrySnapshot extends OffPeakCreateTelemetrySource {
  modelName: string;
  modelProvider: string;
}

/** submit 同步阶段冻结来源/模板/模型，后续导航或表单变化不得改写本次 attempt。 */
export function freezeOffPeakCreateTelemetrySnapshot(params: {
  source?: OffPeakCreateTelemetrySource;
  model?: string | null;
  providerId?: string | null;
}): OffPeakCreateTelemetrySnapshot {
  return {
    eventRegion: params.source?.eventRegion ?? "app.automations",
    templateId: params.source?.templateId ?? "",
    modelName: params.model?.trim() ?? "",
    modelProvider: params.providerId?.trim() ?? "",
  };
}

export function reportOffPeakCreateResult(
  _platform: unknown,
  _snapshot: OffPeakCreateTelemetrySnapshot,
  _result: OffPeakTaskCreateResult,
): Promise<void> {
  return Promise.resolve();
}

/** 单次 submit 的业务结果调度边界；遥测删除后只保留创建本身。 */
export async function createAndReportOffPeakTask(
  _platform: unknown,
  _snapshot: OffPeakCreateTelemetrySnapshot,
  create: () => Promise<OffPeakTaskCreateResult>,
): Promise<OffPeakTaskCreateResult> {
  return await create();
}
