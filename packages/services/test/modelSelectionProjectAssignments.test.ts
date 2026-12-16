import { describe, expect, it, vi } from "vitest";
import { appSettingsSchema } from "@zcode/shared";
import type { ModelSelectionFacade } from "@zcode/provider";
import { createModelSelectionService } from "../src/model-provider/providerFacadeServices.js";

const globalDefault = {
  providerId: "builtin:zai",
  modelId: "zai-model",
  options: { reasoningLevel: "low" },
};
const projectDefault = {
  providerId: "personal:other",
  modelId: "other-model",
  options: { reasoningLevel: "high" },
};

describe("model selection project/global defaults", () => {
  it("resolves project assignments by workspace identity and saves defaults", async () => {
    const facade = {
      getView: vi.fn((_configuredDefault, revision, input) => ({
        revision: revision ?? 1,
        providers: [],
        ...(input ? { lastInput: input } : {}),
      })),
      onDidChange: () => () => {},
    } as unknown as ModelSelectionFacade;
    const readKeys: string[] = [];
    const savedProject: Array<{ key: string; selection: unknown }> = [];
    let savedGlobal: unknown = "unset";
    const service = createModelSelectionService(
      facade,
      async () => {},
      {
        read: async () => globalDefault,
        saveConfiguredDefault: async (selection) => {
          savedGlobal = selection;
          return selection;
        },
      },
      {
        read: async (key) => {
          readKeys.push(key);
          return key === "identity:a" ? projectDefault : undefined;
        },
        save: async (key, selection) => {
          savedProject.push({ key, selection });
        },
      },
    );

    await service.getView({
      selection: null,
      workspacePath: "/project/a",
      workspaceIdentity: "identity:a",
    });
    expect(readKeys).toEqual(["identity:a"]);
    expect(facade.getView).toHaveBeenLastCalledWith(globalDefault, 1, {
      selection: null,
      workspacePath: "/project/a",
      workspaceIdentity: "identity:a",
      projectAssignment: projectDefault,
    });

    await service.setProjectDefaultSelection({
      workspacePath: "/project/a",
      workspaceIdentity: "identity:a",
      selection: projectDefault,
    });
    await service.setProjectDefaultSelection({
      workspacePath: " /project/a ",
      selection: undefined,
    });
    expect(savedProject).toEqual([
      { key: "identity:a", selection: projectDefault },
      { key: "/project/a", selection: undefined },
    ]);

    await service.setGlobalDefaultSelection(globalDefault);
    await service.setGlobalDefaultSelection(undefined);
    expect(savedGlobal).toBeUndefined();
    service.dispose();
  });

  it("validates projectModelAssignments in AppSettings", () => {
    const parsed = appSettingsSchema.parse({
      projectModelAssignments: { "identity:a": projectDefault },
    });
    expect(parsed.projectModelAssignments).toEqual({ "identity:a": projectDefault });
    expect(() =>
      appSettingsSchema.parse({
        projectModelAssignments: { "identity:a": { providerId: "", modelId: "m" } },
      }),
    ).toThrow();
  });
});
