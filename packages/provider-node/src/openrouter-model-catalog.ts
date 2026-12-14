import { createHash } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import {
  parseProviderTemplateMap,
  parseZCodeBuiltinModelConfigRules,
  type ProviderConfigLayerSnapshot,
  type ProviderSource,
} from "@zcode/provider";
import { atomicWritePrivateTextFile, withFileLock } from "@zcode/shared/node";

export const OPENROUTER_MODELS_URL = "https://openrouter.ai/api/v1/models";
export const OPENROUTER_CATALOG_TTL_MS = 24 * 60 * 60 * 1000;
export const OPENROUTER_CATALOG_CACHE_FILE_NAME = "models.json";

/** FORK(open_z)：用户 posture 禁止该 xAI 子命名空间的成员进入任何目录。 */
export const OPENROUTER_EXCLUDED_MODEL_PREFIXES = ["x-ai/"] as const;

export interface OpenRouterCatalogModel {
  readonly id: string;
}

export interface OpenRouterCatalogCache {
  readonly fetchedAt: string;
  readonly models: readonly OpenRouterCatalogModel[];
}

export type OpenRouterCatalogRefreshResult = "updated" | "skipped" | "failed";

export interface FetchOpenRouterModelsOptions {
  readonly fetch?: typeof globalThis.fetch;
  readonly signal?: AbortSignal;
  readonly timeoutMs?: number;
}

export interface RefreshOpenRouterCatalogOptions extends FetchOpenRouterModelsOptions {
  readonly force?: boolean;
  readonly now?: number;
  readonly ttlMs?: number;
}

export interface OpenRouterCatalogAugmentingSourceOptions {
  readonly cacheFilePath: string;
  readonly fetch?: typeof globalThis.fetch;
  readonly now?: () => number;
  readonly ttlMs?: number;
  readonly refreshOnRead?: boolean;
  readonly onRefreshError?: (error: unknown) => void;
}

export function resolveOpenRouterCatalogCachePath(environmentConfigRoot: string): string {
  return join(environmentConfigRoot, "runtime", "provider", "openrouter", OPENROUTER_CATALOG_CACHE_FILE_NAME);
}

export function isOpenRouterTemplateId(templateId: string): boolean {
  return templateId === "openrouter" || templateId.startsWith("openrouter-");
}

export function isOpenRouterModelId(modelId: string): boolean {
  const trimmed = modelId.trim();
  if (!trimmed) return false;
  return !OPENROUTER_EXCLUDED_MODEL_PREFIXES.some((prefix) => trimmed.startsWith(prefix));
}

/** 只做形状校验；ID 原样保留（斜杠、大小写、:free 后缀均不改写）。 */
export function parseOpenRouterModelsPayload(payload: unknown): OpenRouterCatalogModel[] {
  if (!payload || typeof payload !== "object" || !Array.isArray((payload as { data?: unknown }).data)) {
    throw new Error("OpenRouter /v1/models 响应缺少 data 数组");
  }
  const models: OpenRouterCatalogModel[] = [];
  const seen = new Set<string>();
  for (const entry of (payload as { data: unknown[] }).data) {
    if (!entry || typeof entry !== "object") continue;
    const id = (entry as { id?: unknown }).id;
    if (typeof id !== "string") continue;
    const trimmed = id.trim();
    if (!isOpenRouterModelId(trimmed) || seen.has(trimmed)) continue;
    seen.add(trimmed);
    models.push(Object.freeze({ id: trimmed }));
  }
  return models;
}

/** Built-in 决定顺序与默认值；实时目录只追加新 ID，不改写任何已有 ID。 */
export function mergeOpenRouterCatalog(
  builtinIds: readonly string[],
  liveModels: readonly OpenRouterCatalogModel[],
): string[] {
  const merged: string[] = [];
  const seen = new Set<string>();
  for (const modelId of builtinIds) {
    if (seen.has(modelId) || !isOpenRouterModelId(modelId)) continue;
    seen.add(modelId);
    merged.push(modelId);
  }
  for (const model of liveModels) {
    if (seen.has(model.id) || !isOpenRouterModelId(model.id)) continue;
    seen.add(model.id);
    merged.push(model.id);
  }
  return merged;
}

export function isOpenRouterCatalogStale(
  cache: OpenRouterCatalogCache | null,
  now = Date.now(),
  ttlMs = OPENROUTER_CATALOG_TTL_MS,
): boolean {
  if (!cache) return true;
  const fetchedAt = Date.parse(cache.fetchedAt);
  if (!Number.isFinite(fetchedAt)) return true;
  return now - fetchedAt >= ttlMs;
}

export async function loadCachedOpenRouterCatalog(
  cacheFilePath: string,
): Promise<OpenRouterCatalogCache | null> {
  try {
    const parsed: unknown = JSON.parse(await readFile(cacheFilePath, "utf8"));
    if (!parsed || typeof parsed !== "object") return null;
    const record = parsed as { fetchedAt?: unknown; models?: unknown };
    if (typeof record.fetchedAt !== "string" || !Array.isArray(record.models)) return null;
    const models: OpenRouterCatalogModel[] = [];
    for (const entry of record.models) {
      if (!entry || typeof entry !== "object") continue;
      const id = (entry as { id?: unknown }).id;
      if (typeof id !== "string" || !isOpenRouterModelId(id)) continue;
      models.push(Object.freeze({ id }));
    }
    return Object.freeze({ fetchedAt: record.fetchedAt, models: Object.freeze(models) });
  } catch {
    return null;
  }
}

export async function saveOpenRouterCatalog(
  cacheFilePath: string,
  models: readonly OpenRouterCatalogModel[],
  fetchedAt = new Date(),
): Promise<void> {
  await mkdir(dirname(cacheFilePath), { recursive: true });
  const payload = `${JSON.stringify({
    fetchedAt: fetchedAt.toISOString(),
    models: models.map((model) => ({ id: model.id })),
  })}\n`;
  await withFileLock(cacheFilePath, () => atomicWritePrivateTextFile(cacheFilePath, payload));
}

export async function fetchOpenRouterModels(
  options: FetchOpenRouterModelsOptions = {},
): Promise<OpenRouterCatalogModel[]> {
  const fetchImpl = options.fetch ?? globalThis.fetch;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 10_000);
  const abort = () => controller.abort();
  options.signal?.addEventListener("abort", abort, { once: true });
  try {
    const response = await fetchImpl(OPENROUTER_MODELS_URL, {
      signal: controller.signal,
      headers: { accept: "application/json" },
    });
    if (!response.ok) throw new Error(`OpenRouter catalog HTTP ${response.status}`);
    return parseOpenRouterModelsPayload(await response.json());
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener("abort", abort);
  }
}

export async function refreshOpenRouterCatalog(
  cacheFilePath: string,
  options: RefreshOpenRouterCatalogOptions = {},
): Promise<OpenRouterCatalogRefreshResult> {
  const now = options.now ?? Date.now();
  if (!options.force) {
    const cached = await loadCachedOpenRouterCatalog(cacheFilePath);
    if (!isOpenRouterCatalogStale(cached, now, options.ttlMs)) return "skipped";
  }
  try {
    const models = await fetchOpenRouterModels(options);
    if (models.length === 0) return "failed";
    await saveOpenRouterCatalog(cacheFilePath, models, new Date(now));
    return "updated";
  } catch {
    return "failed";
  }
}

/**
 * 把实时目录并入 OpenRouter 模板的成员集合。新成员默认关闭：没有精确
 * templateModelRules 声明时 resolver 会按 `enabled ?? true` 启用，直接追加会让
 * 整个实时目录默认出现在模型选择里。
 */
export function augmentProviderConfigSnapshot(
  snapshot: ProviderConfigLayerSnapshot,
  liveModels: readonly OpenRouterCatalogModel[],
): ProviderConfigLayerSnapshot {
  const templates = snapshot.providerTemplates;
  if (!templates || liveModels.length === 0) return snapshot;

  const templateJson = templates.toJSON().map((template) => structuredClone(template));
  const addedByTemplate = new Map<string, string[]>();
  for (const template of templateJson) {
    if (!isOpenRouterTemplateId(template.templateId)) continue;
    const builtinIds = template.config.builtinModelIds ?? [];
    const merged = mergeOpenRouterCatalog(builtinIds, liveModels);
    const added = merged.slice(builtinIds.length);
    if (added.length === 0) continue;
    const mutableConfig = template.config as { builtinModelIds?: string[] };
    mutableConfig.builtinModelIds = merged;
    addedByTemplate.set(template.templateId, added);
  }
  if (addedByTemplate.size === 0) return snapshot;

  const modelsJson = structuredClone(snapshot.models.toZCodeBuiltinJSON());
  const liveRules = modelsJson.templateModelRules as Array<{
    templateId: string;
    modelId: string;
    config: { enabled: boolean };
  }>;
  for (const [templateId, modelIds] of addedByTemplate) {
    for (const modelId of modelIds) {
      liveRules.push({ templateId, modelId, config: { enabled: false } });
    }
  }

  const digest = createHash("sha256")
    .update(JSON.stringify([...addedByTemplate.entries()]))
    .digest("hex")
    .slice(0, 12);
  return Object.freeze({
    ...snapshot,
    revision: `${snapshot.revision}:openrouter-${digest}`,
    providerTemplates: parseProviderTemplateMap(templateJson),
    models: parseZCodeBuiltinModelConfigRules(modelsJson),
  });
}

/** 只读装饰 Built-in Source；网络刷新永远不阻塞一次 read。 */
export class OpenRouterCatalogAugmentingSource
  implements ProviderSource<ProviderConfigLayerSnapshot>
{
  readonly #base: ProviderSource<ProviderConfigLayerSnapshot>;
  readonly #options: OpenRouterCatalogAugmentingSourceOptions;
  readonly #listeners = new Set<(reason: string) => void>();
  #refreshInFlight: Promise<void> | null = null;

  constructor(
    base: ProviderSource<ProviderConfigLayerSnapshot>,
    options: OpenRouterCatalogAugmentingSourceOptions,
  ) {
    this.#base = base;
    this.#options = options;
  }

  async read(): Promise<ProviderConfigLayerSnapshot> {
    const snapshot = await this.#base.read();
    const cache = await loadCachedOpenRouterCatalog(this.#options.cacheFilePath);
    const stale = isOpenRouterCatalogStale(cache, this.#now(), this.#ttl());
    if (stale && this.#options.refreshOnRead !== false) this.#scheduleRefresh();
    if (!cache || cache.models.length === 0) return snapshot;
    return augmentProviderConfigSnapshot(snapshot, cache.models);
  }

  onDidChange(listener: (reason: string) => void): () => void {
    this.#listeners.add(listener);
    const unsubscribeBase = this.#base.onDidChange(listener);
    return () => {
      this.#listeners.delete(listener);
      unsubscribeBase();
    };
  }

  #now(): number {
    return this.#options.now?.() ?? Date.now();
  }

  #ttl(): number {
    return this.#options.ttlMs ?? OPENROUTER_CATALOG_TTL_MS;
  }

  #scheduleRefresh(): void {
    if (this.#refreshInFlight) return;
    this.#refreshInFlight = refreshOpenRouterCatalog(this.#options.cacheFilePath, {
      force: true,
      ...(this.#options.fetch ? { fetch: this.#options.fetch } : {}),
    })
      .then((result) => {
        if (result !== "updated") return;
        for (const listener of this.#listeners) listener("openrouter-catalog-updated");
      })
      .catch((error: unknown) => this.#options.onRefreshError?.(error))
      .finally(() => {
        this.#refreshInFlight = null;
      });
  }
}
