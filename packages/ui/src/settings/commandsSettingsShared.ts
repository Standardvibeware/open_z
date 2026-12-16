// Modified by the Open Z Code fork (open_z) from upstream ZCode on 2026-12-15; see FORK.md.
import {
  ZCODE_AGENT_PROVIDER,
  ZCODE_COMMAND_AGENT_SOURCES,
  type ZCodeProvider,
  type CommandAgentSource,
} from "@zcode/shared";

export const COMMAND_AGENT_SOURCES = [
  ...ZCODE_COMMAND_AGENT_SOURCES,
] as const satisfies readonly CommandAgentSource[];

export const COMMAND_AGENT_SOURCE_META: Record<
  CommandAgentSource,
  {
    labelId: string;
    provider: ZCodeProvider;
    pathHint: string;
  }
> = {
  zcodeAgent: {
    labelId: "settings.commands.source.zcodeAgent",
    pathHint: "~/.open-z-code/commands",
    provider: ZCODE_AGENT_PROVIDER,
  },
};
