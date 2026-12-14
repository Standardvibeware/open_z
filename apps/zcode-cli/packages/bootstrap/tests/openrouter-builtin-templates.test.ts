import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

interface BuiltinTemplate {
  templateId: string;
  templateNameMap: Record<string, string>;
  config: {
    access: Record<string, unknown>;
    api: { type: string; baseUrl: string };
    builtinModelIds: string[];
    logo?: Record<string, unknown>;
  };
}

interface TemplateModelRule {
  templateId: string;
  modelId: string;
  config: { enabled?: boolean };
}

interface BuiltinConfig {
  schemaVersion: number;
  revision: number;
  config: {
    providerConfigRules: {
      templateRules: BuiltinTemplate[];
      providerRules: unknown[];
    };
    modelConfigRules: {
      modelRules: unknown[];
      modelApiRules: unknown[];
      providerSiteRules: unknown[];
      templateModelRules: TemplateModelRule[];
      builtinProviderModelRules: unknown[];
    };
  };
}

const FORMAL_PATH = new URL("../../../../../config/provider/zcode-builtin.json", import.meta.url);
const TEST_PATH = new URL(
  "../../../../../config/provider/zcode-builtin.test.json",
  import.meta.url,
);

function readConfig(path: URL): BuiltinConfig {
  return JSON.parse(readFileSync(path, "utf8")) as BuiltinConfig;
}

const formal = readConfig(FORMAL_PATH);
const testConfig = readConfig(TEST_PATH);

const SIBLINGS = ["openrouter-responses", "openrouter", "openrouter-chat"] as const;

function template(config: BuiltinConfig, templateId: string): BuiltinTemplate {
  const found = config.config.providerConfigRules.templateRules.find(
    (candidate) => candidate.templateId === templateId,
  );
  if (!found) throw new Error(`missing template ${templateId}`);
  return found;
}

function rulesFor(config: BuiltinConfig, templateId: string): TemplateModelRule[] {
  return config.config.modelConfigRules.templateModelRules.filter(
    (rule) => rule.templateId === templateId,
  );
}

describe("OpenRouter builtin templates", () => {
  it("exposes Responses, Messages, and Chat siblings in the documented order", () => {
    for (const config of [formal, testConfig]) {
      const ids = config.config.providerConfigRules.templateRules.map(
        (candidate) => candidate.templateId,
      );
      const messagesIndex = ids.indexOf("openrouter");
      expect(messagesIndex).toBeGreaterThan(0);
      expect(ids.slice(messagesIndex - 1, messagesIndex + 2)).toEqual([...SIBLINGS]);
    }

    expect(template(formal, "openrouter-responses").config.api).toEqual({
      type: "openai-responses",
      baseUrl: "https://openrouter.ai/api/v1",
    });
    expect(template(formal, "openrouter").config.api).toEqual({
      type: "anthropic-messages",
      baseUrl: "https://openrouter.ai/api",
    });
    expect(template(formal, "openrouter-chat").config.api).toEqual({
      type: "openai-chat-completions",
      baseUrl: "https://openrouter.ai/api/v1",
    });
  });

  it("shares one curated member list across all three protocols", () => {
    const members = template(formal, "openrouter").config.builtinModelIds;
    expect(members).toHaveLength(71);
    for (const templateId of SIBLINGS) {
      expect(template(formal, templateId).config.builtinModelIds).toEqual(members);
      expect(template(testConfig, templateId).config.builtinModelIds).toEqual(members);
    }
    expect(members.some((modelId) => modelId.startsWith("x-ai/"))).toBe(false);
  });

  it("declares exactly one enabled state per member per template", () => {
    const enabledByTemplate = SIBLINGS.map((templateId) => {
      const members = template(formal, templateId).config.builtinModelIds;
      const rules = rulesFor(formal, templateId);
      expect(rules).toHaveLength(members.length);
      const declared = new Map(rules.map((rule) => [rule.modelId, rule.config.enabled]));
      expect(declared.size).toBe(members.length);
      for (const modelId of members) {
        expect(typeof declared.get(modelId)).toBe("boolean");
      }
      const enabled = rules
        .filter((rule) => rule.config.enabled === true)
        .map((rule) => rule.modelId)
        .sort();
      expect(enabled).toHaveLength(17);
      return enabled;
    });
    expect(enabledByTemplate[1]).toEqual(enabledByTemplate[0]);
    expect(enabledByTemplate[2]).toEqual(enabledByTemplate[0]);
  });

  it("retires the excluded vendor template and its rules", () => {
    for (const config of [formal, testConfig]) {
      const ids = config.config.providerConfigRules.templateRules.map(
        (candidate) => candidate.templateId,
      );
      expect(ids).not.toContain("xai");
      expect(rulesFor(config, "xai")).toHaveLength(0);
    }
  });

  it("keeps the formal and test releases equivalent apart from test-only site rules", () => {
    expect(formal.revision).toBe(54);
    expect(testConfig.revision).toBe(54);

    expect(JSON.stringify(testConfig.config.providerConfigRules)).toBe(
      JSON.stringify(formal.config.providerConfigRules),
    );
    const modelRules = formal.config.modelConfigRules;
    const testModelRules = testConfig.config.modelConfigRules;
    expect(JSON.stringify(testModelRules.modelRules)).toBe(JSON.stringify(modelRules.modelRules));
    expect(JSON.stringify(testModelRules.modelApiRules)).toBe(
      JSON.stringify(modelRules.modelApiRules),
    );
    expect(JSON.stringify(testModelRules.templateModelRules)).toBe(
      JSON.stringify(modelRules.templateModelRules),
    );
    expect(JSON.stringify(testModelRules.builtinProviderModelRules)).toBe(
      JSON.stringify(modelRules.builtinProviderModelRules),
    );
    expect(testModelRules.providerSiteRules).toHaveLength(
      modelRules.providerSiteRules.length + 12,
    );
  });
});
