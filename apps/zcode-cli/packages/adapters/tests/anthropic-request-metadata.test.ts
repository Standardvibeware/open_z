import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  createAnthropicRequestMetadataUserId,
  redactAnthropicRequestMetadata,
  resolveAnthropicRequestMetadataUserId,
} from "../src/model/anthropic-request-metadata.js";
import {
  type AiSdkGenerateTextOptions,
  type AiSdkModelRuntime,
  type AiSdkStreamTextOptions,
} from "../src/model/runner.js";
import {
  TestAiSdkModelAdapter as AiSdkModelAdapter,
  TestProviderConfigFixture,
} from "./test-provider-config.js";
import { executeAdapterGenerateText, executeAdapterStreamText } from "./test-adapter-model.js";

const temporaryRoots: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryRoots.splice(0).map((root) => rm(root, { force: true, recursive: true })),
  );
});

describe("Anthropic request metadata", () => {
  // FORK(open_z)：deviceMid/device_id 已随遥测栈删除，metadata.user_id 只保留会话归因。
  it("serializes the normalized subagent session without device identity", () => {
    const userId = createAnthropicRequestMetadataUserId({
      sessionId: "sess_subagent_agent_2d480878-38af-4bae-a54f-096e2fb0f4d7",
    });

    expect(JSON.parse(userId)).toEqual({
      session_id: "2d480878-38af-4bae-a54f-096e2fb0f4d7",
    });
  });

  it("keeps the required session_id key for low-level requests without session context", () => {
    expect(JSON.parse(createAnthropicRequestMetadataUserId({}))).toEqual({
      session_id: "",
    });
  });

  it("does not resolve metadata for non-Anthropic transports", async () => {
    await expect(
      resolveAnthropicRequestMetadataUserId({
        providerKind: "openai-compatible",
        sessionId: "sess_openai",
      }),
    ).resolves.toBeUndefined();
  });

  it("redacts device attribution from model I/O debug payloads", () => {
    expect(
      redactAnthropicRequestMetadata({
        metadata: { user_id: "wire-device-and-session" },
      }),
    ).toEqual({
      metadata: { user_id: "[REDACTED]" },
    });
    expect(
      redactAnthropicRequestMetadata({
        providerOptions: {
          anthropic: {
            effort: "high",
            metadata: { userId: "options-device-and-session" },
          },
        },
      }),
    ).toEqual({
      providerOptions: {
        anthropic: {
          effort: "high",
          metadata: { userId: "[REDACTED]" },
        },
      },
    });
  });

  it("injects dynamic metadata into generate and stream while preserving Anthropic options", async () => {
    const root = await createTemporaryRoot();
    let generated: AiSdkGenerateTextOptions | undefined;
    let streamed: AiSdkStreamTextOptions | undefined;
    const runtime: AiSdkModelRuntime = {
      async generateText(options) {
        generated = options;
        return {
          finishReason: "stop",
          text: "done",
          totalUsage: usage(1, 1),
          usage: usage(1, 1),
        } as never;
      },
      streamText(options) {
        streamed = options;
        return {
          fullStream: stream([
            {
              finishReason: "stop",
              totalUsage: usage(1, 1),
              type: "finish",
            },
          ]),
        } as never;
      },
    };
    const adapter = new AiSdkModelAdapter({
      env: { ZCODE_DATA_BASE_DIR: root },
      registry: anthropicRegistry(),
      runtime,
    });
    const request = {
      messages: [{ content: "Ping", role: "user" as const }],
      providerId: "anthropic" as never,
      modelId: "claude-test" as never,
      providerOptions: {
        anthropic: {
          effort: "high",
          metadata: { userId: "stale-static-user-id" },
        },
      },
      traceContext: {
        sessionId: "sess_subagent_agent_2d480878-38af-4bae-a54f-096e2fb0f4d7" as never,
        traceId: "trace_anthropic_metadata" as never,
      },
    };

    await executeAdapterGenerateText(adapter, request);
    for await (const _event of executeAdapterStreamText(adapter, request)) {
      // Drain the shared stream request path.
    }

    for (const options of [generated, streamed]) {
      const anthropicOptions = options?.providerOptions?.anthropic as
        | { effort?: string; metadata?: { userId?: string } }
        | undefined;
      // Reasoning 由 Model Option Map 写入最终原始请求体；SDK Provider Options
      // 这里只承载 Anthropic 动态归因元数据，不能形成第二套 Reasoning 映射。
      expect(anthropicOptions?.effort).toBeUndefined();
      expect(JSON.parse(anthropicOptions?.metadata?.userId ?? "")).toEqual({
        session_id: "2d480878-38af-4bae-a54f-096e2fb0f4d7",
      });
    }
  });
});

function anthropicRegistry(): TestProviderConfigFixture {
  return new TestProviderConfigFixture({
    providers: {
      anthropic: {
        apiKey: "test-key",
        baseURL: "https://api.example.test",
        kind: "anthropic",
      },
    },
  });
}

async function createTemporaryRoot(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "zcode-cli-request-metadata-"));
  temporaryRoots.push(root);
  return root;
}

function usage(inputTokens: number, outputTokens: number) {
  return {
    inputTokens,
    outputTokens,
    totalTokens: inputTokens + outputTokens,
    inputTokenDetails: {
      cacheReadTokens: undefined,
      cacheWriteTokens: undefined,
      noCacheTokens: inputTokens,
    },
    outputTokenDetails: {
      reasoningTokens: undefined,
      textTokens: outputTokens,
    },
  };
}

async function* stream(chunks: unknown[]) {
  for (const chunk of chunks) {
    yield chunk;
  }
}
