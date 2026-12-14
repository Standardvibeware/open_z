import { describe, expect, it } from "vitest";
import { resolveInitialModelSelection } from "../src/model-selection-config.js";
import type { ProviderRegistryView } from "../src/registry.js";

function provider(input: {
  providerId: string;
  baseUrl: string;
  apiKey?: string;
  visibility?: "visible" | "hidden";
  modelIds?: string[];
}) {
  return {
    providerId: input.providerId,
    config: {
      visibility: input.visibility ?? "visible",
      api: { type: "anthropic-messages", baseUrl: input.baseUrl },
      access:
        input.apiKey === undefined
          ? { type: "zhipu-account", accountType: "individual", mode: "coding" }
          : { type: "api-key", apiKey: input.apiKey },
    },
    models: (input.modelIds ?? ["model-a"]).map((modelId) => ({
      modelId,
      config: { optionSpecs: { reasoningLevel: { values: ["low", "high"] } } },
    })),
  };
}

function view(providers: ReturnType<typeof provider>[]): ProviderRegistryView {
  return { revision: 1, providers } as unknown as ProviderRegistryView;
}

describe("resolveInitialModelSelection", () => {
  it("prefers a visible OpenRouter provider with a key over registry order", () => {
    const registry = view([
      provider({ providerId: "builtin:zai", baseUrl: "https://api.z.ai/api" }),
      provider({
        providerId: "personal:openrouter",
        baseUrl: "https://openrouter.ai/api",
        apiKey: "sk-or",
        modelIds: ["openai/gpt-6.1-sol"],
      }),
    ]);
    const result = resolveInitialModelSelection({ registry });
    expect(result.source).toBe("registry-fallback");
    if (result.source !== "none") {
      expect(result.selection.providerId).toBe("personal:openrouter");
      expect(result.selection.modelId).toBe("openai/gpt-6.1-sol");
    }
  });

  it("ignores hidden OpenRouter providers and empty keys", () => {
    const hidden = view([
      provider({ providerId: "builtin:zai", baseUrl: "https://api.z.ai/api" }),
      provider({
        providerId: "personal:openrouter",
        baseUrl: "https://openrouter.ai/api",
        apiKey: "sk-or",
        visibility: "hidden",
      }),
    ]);
    const hiddenResult = resolveInitialModelSelection({ registry: hidden });
    expect(hiddenResult.source).toBe("registry-fallback");
    if (hiddenResult.source !== "none") {
      expect(hiddenResult.selection.providerId).toBe("builtin:zai");
    }

    const emptyKey = view([
      provider({ providerId: "builtin:zai", baseUrl: "https://api.z.ai/api" }),
      provider({
        providerId: "personal:openrouter",
        baseUrl: "https://openrouter.ai/api",
        apiKey: "   ",
      }),
    ]);
    const emptyResult = resolveInitialModelSelection({ registry: emptyKey });
    expect(emptyResult.source).toBe("registry-fallback");
    if (emptyResult.source !== "none") {
      expect(emptyResult.selection.providerId).toBe("builtin:zai");
    }
  });

  it("keeps the configured default when it is selectable", () => {
    const registry = view([
      provider({ providerId: "builtin:zai", baseUrl: "https://api.z.ai/api" }),
      provider({
        providerId: "personal:openrouter",
        baseUrl: "https://openrouter.ai/api",
        apiKey: "sk-or",
      }),
    ]);
    const result = resolveInitialModelSelection({
      registry,
      configuredDefault: {
        providerId: "builtin:zai",
        modelId: "model-a",
        options: { reasoningLevel: "high" },
      },
    });
    expect(result.source).toBe("configured-default");
    if (result.source !== "none") {
      expect(result.selection.providerId).toBe("builtin:zai");
    }
  });

  it("leaves behavior unchanged when no OpenRouter key is configured", () => {
    const registry = view([
      provider({ providerId: "builtin:zai", baseUrl: "https://api.z.ai/api" }),
      provider({ providerId: "personal:other", baseUrl: "https://example.com/v1" }),
    ]);
    const result = resolveInitialModelSelection({ registry });
    expect(result.source).toBe("registry-fallback");
    if (result.source !== "none") {
      expect(result.selection.providerId).toBe("builtin:zai");
    }
  });
});
