import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  parseZCodeBuiltinModelConfigRules,
  parseZCodeBuiltinProviderConfigRules,
  type ProviderConfigLayerSnapshot,
} from "@zcode/provider";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  augmentProviderConfigSnapshot,
  fetchOpenRouterModels,
  isOpenRouterCatalogStale,
  loadCachedOpenRouterCatalog,
  mergeOpenRouterCatalog,
  OpenRouterCatalogAugmentingSource,
  parseOpenRouterModelsPayload,
  refreshOpenRouterCatalog,
  saveOpenRouterCatalog,
} from "../src/openrouter-model-catalog.js";

const directories: string[] = [];
afterEach(async () => {
  await Promise.all(
    directories.splice(0).map((path) => rm(path, { recursive: true, force: true })),
  );
});

async function temporaryCachePath(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), "openrouter-catalog-"));
  directories.push(directory);
  return join(directory, "models.json");
}

function template(templateId: string, apiType: string, memberIds: string[]) {
  return {
    templateId,
    templateNameMap: { "zh-CN": templateId, "en-US": templateId },
    config: {
      access: { type: "api-key", apiKeyManagementUrl: "https://openrouter.ai/keys" },
      api: { type: apiType, baseUrl: "https://openrouter.ai/api/v1" },
      builtinModelIds: memberIds,
      logo: { type: "builtin", key: "openrouter" },
    },
  };
}

function baseSnapshot(): ProviderConfigLayerSnapshot {
  const { providers, providerTemplates } = parseZCodeBuiltinProviderConfigRules({
    templateRules: [
      template("openrouter-responses", "openai-responses", ["a/one"]),
      template("openrouter", "anthropic-messages", ["a/one"]),
      template("openrouter-chat", "openai-chat-completions", ["a/one"]),
      template("other-provider", "openai-chat-completions", ["other/model"]),
    ],
    providerRules: [],
  });
  const models = parseZCodeBuiltinModelConfigRules({
    modelRules: [],
    modelApiRules: [],
    providerSiteRules: [],
    templateModelRules: [
      { templateId: "openrouter", modelId: "a/one", config: { enabled: true } },
      { templateId: "openrouter-chat", modelId: "a/one", config: { enabled: true } },
      { templateId: "openrouter-responses", modelId: "a/one", config: { enabled: true } },
    ],
    builtinProviderModelRules: [],
  });
  return Object.freeze({
    revision: "zcode-builtin:45:test",
    providers,
    providerTemplates,
    models,
  });
}

describe("OpenRouter catalog parsing and merge", () => {
  it("keeps IDs verbatim and drops excluded namespaces and duplicates", () => {
    const models = parseOpenRouterModelsPayload({
      data: [
        { id: "openai/gpt-6:free" },
        { id: "x-ai/blocked" },
        { id: "openai/gpt-6:free" },
        { id: "  vendor/new-model  " },
        { id: 42 },
      ],
    });
    expect(models.map((model) => model.id)).toEqual(["openai/gpt-6:free", "vendor/new-model"]);
  });

  it("merges builtin first, then new live IDs, without rewriting any ID", () => {
    const merged = mergeOpenRouterCatalog(
      ["a/one", "openai/gpt-6:free"],
      [
        { id: "openai/gpt-6:free" },
        { id: "vendor/new:free" },
        { id: "x-ai/blocked" },
      ],
    );
    expect(merged).toEqual(["a/one", "openai/gpt-6:free", "vendor/new:free"]);
  });

  it("rejects payloads without a data array", () => {
    expect(() => parseOpenRouterModelsPayload({ models: [] })).toThrow(/data/);
  });
});

describe("OpenRouter catalog cache and refresh", () => {
  it("round-trips the cache and applies the TTL", async () => {
    const cachePath = await temporaryCachePath();
    const fetchedAt = new Date("2026-12-14T00:00:00.000Z");
    await saveOpenRouterCatalog(cachePath, [{ id: "vendor/model:free" }], fetchedAt);

    const cache = await loadCachedOpenRouterCatalog(cachePath);
    expect(cache?.fetchedAt).toBe(fetchedAt.toISOString());
    expect(cache?.models.map((model) => model.id)).toEqual(["vendor/model:free"]);
    expect(isOpenRouterCatalogStale(cache, Date.parse("2026-12-14T12:00:00.000Z"))).toBe(false);
    expect(isOpenRouterCatalogStale(cache, Date.parse("2026-12-15T00:00:00.000Z"))).toBe(true);
    expect(await loadCachedOpenRouterCatalog(join(cachePath, "missing"))).toBeNull();
  });

  it("fetches with the injected transport and parses IDs", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ data: [{ id: "vendor/model" }] }),
    }));
    const models = await fetchOpenRouterModels({
      fetch: fetchMock as unknown as typeof globalThis.fetch,
    });
    expect(models.map((model) => model.id)).toEqual(["vendor/model"]);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://openrouter.ai/api/v1/models",
      expect.objectContaining({ headers: { accept: "application/json" } }),
    );
  });

  it("writes a fresh cache, skips a fresh refresh, and keeps the old cache on failure", async () => {
    const cachePath = await temporaryCachePath();
    const now = Date.parse("2026-12-14T00:00:00.000Z");
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ data: [{ id: "vendor/new" }] }),
    }));

    await expect(
      refreshOpenRouterCatalog(cachePath, {
        force: true,
        now,
        fetch: fetchMock as unknown as typeof globalThis.fetch,
      }),
    ).resolves.toBe("updated");
    await expect(
      refreshOpenRouterCatalog(cachePath, {
        now: now + 60_000,
        fetch: fetchMock as unknown as typeof globalThis.fetch,
      }),
    ).resolves.toBe("skipped");

    const failing = vi.fn(async () => ({
      ok: false,
      status: 503,
      json: async () => ({}),
    }));
    await expect(
      refreshOpenRouterCatalog(cachePath, {
        force: true,
        now: now + 60_000,
        fetch: failing as unknown as typeof globalThis.fetch,
      }),
    ).resolves.toBe("failed");
    const cache = await loadCachedOpenRouterCatalog(cachePath);
    expect(cache?.models.map((model) => model.id)).toEqual(["vendor/new"]);
  });
});

describe("OpenRouter snapshot augmentation", () => {
  it("appends live members as disabled selectable entries on OpenRouter templates only", () => {
    const snapshot = baseSnapshot();
    const augmented = augmentProviderConfigSnapshot(snapshot, [
      { id: "a/one" },
      { id: "vendor/new-model" },
      { id: "x-ai/blocked" },
    ]);

    for (const templateId of ["openrouter", "openrouter-chat", "openrouter-responses"]) {
      expect(augmented.providerTemplates?.get(templateId)?.config.builtinModelIds).toEqual([
        "a/one",
        "vendor/new-model",
      ]);
      const rules = augmented.models
        .rules()
        .filter(
          (rule) =>
            rule.type === "template-model" &&
            rule.templateId === templateId &&
            rule.modelId === "vendor/new-model",
        );
      expect(rules).toHaveLength(1);
      expect(rules[0]?.config.toJSON()).toEqual({ enabled: false });
    }

    expect(
      augmented.providerTemplates?.get("other-provider")?.config.builtinModelIds,
    ).toEqual(["other/model"]);
    expect(snapshot.providerTemplates?.get("openrouter")?.config.builtinModelIds).toEqual([
      "a/one",
    ]);
    expect(augmented.revision).not.toBe(snapshot.revision);
  });

  it("returns the base snapshot when the cache is empty", () => {
    const snapshot = baseSnapshot();
    expect(augmentProviderConfigSnapshot(snapshot, [])).toBe(snapshot);
  });

  it("reads through the augmenting source and keeps network off the read path", async () => {
    const cachePath = await temporaryCachePath();
    await saveOpenRouterCatalog(cachePath, [{ id: "vendor/cached" }]);
    const fetchMock = vi.fn();
    const source = new OpenRouterCatalogAugmentingSource(
      {
        read: async () => baseSnapshot(),
        onDidChange: () => () => {},
      },
      {
        cacheFilePath: cachePath,
        refreshOnRead: false,
        fetch: fetchMock as unknown as typeof globalThis.fetch,
      },
    );
    const snapshot = await source.read();
    expect(snapshot.providerTemplates?.get("openrouter")?.config.builtinModelIds).toEqual([
      "a/one",
      "vendor/cached",
    ]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
