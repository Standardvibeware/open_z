// GPT-6.3 Astra 内置配置验收，规格见 docs/builtin-provider-maintenance/gpt-6-3-astra.md。
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";
import { tsImport } from "tsx/esm/api";

const root = resolve(import.meta.dirname, "../..");
const { decodeZCodeBuiltinRelease } = await tsImport(
  pathToFileURL(resolve(root, "packages/provider-node/src/zcode-builtin-release.ts")).href,
  import.meta.url,
);
const { compileModelOptionMaps } = await tsImport(
  pathToFileURL(resolve(root, "packages/model-option-map/src/option-maps.ts")).href,
  import.meta.url,
);

const MODEL_ID = "gpt-6.3-astra";
const CONTEXT_WINDOW = 1050000;
const MAX_OUTPUT = 128000;
const REASONING_LEVELS = ["low", "medium", "high", "xhigh", "max"];

const readRelease = async (filename) =>
  JSON.parse(await readFile(resolve(root, "config/provider", filename), "utf8"));

const finalBody = (config, reasoningLevel) =>
  JSON.parse(
    JSON.stringify(
      compileModelOptionMaps(config.optionSpecs).apply(
        {},
        { reasoningLevel, maxOutputTokens: config.optionSpecs.maxOutputTokens.max },
      ),
    ),
  );

function expectedBody(apiType, reasoningLevel) {
  if (apiType === "openai-responses") {
    return {
      reasoning: { effort: reasoningLevel },
      max_output_tokens: MAX_OUTPUT,
    };
  }
  if (apiType === "anthropic-messages") {
    return {
      output_config: { effort: reasoningLevel },
      max_tokens: MAX_OUTPUT,
    };
  }
  if (apiType === "openai-chat-completions") {
    return {
      thinking: { type: "enabled" },
      enable_thinking: true,
      reasoning_effort: reasoningLevel,
      reasoning: { effort: reasoningLevel },
      max_completion_tokens: MAX_OUTPUT,
    };
  }
  throw new Error(`unexpected api type for ${MODEL_ID}: ${apiType}`);
}

for (const filename of ["zcode-builtin.json", "zcode-builtin.test.json"]) {
  const data = await readRelease(filename);
  const rules = decodeZCodeBuiltinRelease(data).config.modelConfigRules;
  const templates = data.config.providerConfigRules.templateRules;

  test(`${filename}: gpt-6.3-astra members resolve to the documented capabilities and final bodies`, () => {
    let found = 0;
    for (const template of templates) {
      for (const modelId of template.config.builtinModelIds ?? []) {
        if (modelId.split("/").at(-1) !== MODEL_ID) continue;
        found++;
        const config = rules
          .resolve({
            providerId: "custom",
            templateId: template.templateId,
            apiType: template.config.api.type,
            baseUrl: template.config.api.baseUrl,
            modelId,
          })
          .toJSON();
        const label = `${template.templateId}/${modelId}`;
        assert.equal(config.enabled, true, label);
        assert.equal(config.properties.contextWindow, CONTEXT_WINDOW, label);
        assert.equal(config.properties.supportsToolCall, true, label);
        assert.equal(config.properties.supportsJsonSchemaOutput, true, label);
        assert.equal(config.properties.supportsNativeWebSearch, false, label);
        assert.equal(config.properties.supportsMidConversationSystem, false, label);
        assert.deepEqual(
          config.properties.inputFormat,
          {
            supportsText: true,
            supportsImage: true,
            supportsVideo: false,
            supportsAudio: false,
            supportsPdf: true,
          },
          label,
        );
        assert.deepEqual(config.optionSpecs.reasoningLevel.values, REASONING_LEVELS, label);
        assert.equal(config.optionSpecs.maxOutputTokens.max, MAX_OUTPUT, label);
        for (const level of REASONING_LEVELS) {
          assert.deepEqual(
            finalBody(config, level),
            expectedBody(template.config.api.type, level),
            `${label} @ ${level}`,
          );
        }
      }
    }
    assert.ok(found > 0, `${filename}: expected at least one gpt-6.3-astra member`);
  });
}
