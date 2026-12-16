import { describe, expect, it } from "vitest";
import { resolveInitialModelSelection } from "../src/model-selection-config.js";
import { ModelSelectionFacade } from "../src/facades.js";
import type { ProviderRegistryServiceSnapshot } from "../src/registry-service.js";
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

function facadeProvider(input: {
  providerId: string;
  modelId?: string;
  baseUrl?: string;
  apiKey?: string;
}) {
  return {
    providerId: input.providerId,
    providerName: input.providerId,
    templateId: input.providerId,
    config: {
      group: "builtin",
      visibility: "visible",
      api: { type: "anthropic-messages", baseUrl: input.baseUrl ?? "https://example.com" },
      access: { type: "api-key", apiKey: input.apiKey ?? "sk-test" },
    },
    models: [
      {
        modelId: input.modelId ?? "model-a",
        config: {
          enabled: true,
          properties: {
            requiresMfjsToolSchema: false,
            contextWindow: 1000,
            inputFormat: {
              supportsText: true,
              supportsImage: false,
              supportsVideo: false,
              supportsAudio: false,
              supportsPdf: false,
            },
            outputFormat: { supportsText: true },
            supportsToolCall: true,
            supportsJsonSchemaOutput: false,
            supportsNativeWebSearch: false,
            supportsMidConversationSystem: false,
          },
          optionSpecs: {
            reasoningLevel: { values: ["low", "high"] },
            maxOutputTokens: { values: [1000] },
          },
        },
      },
    ],
  };
}

function facadeFor(registry: ProviderRegistryView): ModelSelectionFacade {
  const snapshot = { registry, account: { states: {} } } as unknown as ProviderRegistryServiceSnapshot;
  return new ModelSelectionFacade({
    getSnapshot: () => snapshot,
    getView: () => registry,
    refresh: async () => snapshot,
    onDidChange: () => () => {},
  });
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

describe("ModelSelectionFacade project defaults", () => {
  const registry = view([
    facadeProvider({ providerId: "builtin:zai", modelId: "zai-model", apiKey: "sk-zai" }),
    facadeProvider({ providerId: "personal:other", modelId: "other-model", apiKey: "sk-other" }),
  ]) as unknown as ProviderRegistryView;
  const configuredDefault = {
    providerId: "builtin:zai",
    modelId: "zai-model",
    options: { reasoningLevel: "low" },
  };
  const projectAssignment = {
    providerId: "personal:other",
    modelId: "other-model",
    options: { reasoningLevel: "high" },
  };

  it("prefers a valid explicit project assignment over the global default", () => {
    const result = facadeFor(registry).getView(configuredDefault, undefined, {
      selection: null,
      workspacePath: "/project/a",
      workspaceIdentity: "identity:a",
      projectAssignment,
    });
    expect(result.preferredSelectionSource).toBe("project");
    expect(result.preferredSelection).toEqual(projectAssignment);
    expect(result.projectDefaultSelection).toEqual(projectAssignment);
    expect(result.hasProjectDefault).toBe(true);
    expect(result.projectDefaultIssue).toBeUndefined();
    expect(result.configuredDefaultSelection).toEqual(configuredDefault);
  });

  it("falls back to the global default and reports an invalid project assignment", () => {
    const result = facadeFor(registry).getView(configuredDefault, undefined, {
      selection: null,
      workspacePath: "/project/a",
      projectAssignment: {
        providerId: "missing-provider",
        modelId: "missing-model",
        options: { reasoningLevel: "high" },
      },
    });
    expect(result.preferredSelectionSource).toBe("configured-default");
    expect(result.preferredSelection).toEqual(configuredDefault);
    expect(result.projectDefaultSelection).toBeUndefined();
    expect(result.hasProjectDefault).toBe(true);
    expect(result.projectDefaultIssue).toBe("provider-not-found");
  });
});
