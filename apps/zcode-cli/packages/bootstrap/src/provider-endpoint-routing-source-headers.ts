import { arch as readOsArch, release as readOsRelease } from "node:os";
import {
  buildZCodeSourceHeadersFromContext,
  resolveRuntimeZCodeEndpointOrigin,
  resolveRuntimeZCodeEnv,
  ZCODE_APP_VERSION_ENV,
} from "@zcode/shared";
import {
  resolveClientLanguageForHeaders,
  type ModelProviderSourceTitle,
} from "./model-config.js";

interface CreateProviderEndpointRoutingSourceHeadersOptions {
  appVersion?: string;
  env?: NodeJS.ProcessEnv;
  sourceTitle?: ModelProviderSourceTitle;
}

// FORK(open_z)：deviceMid 读取已随遥测栈删除，配置路由请求头不再携带设备标识。
export async function createProviderEndpointRoutingSourceHeaders(
  options: CreateProviderEndpointRoutingSourceHeadersOptions = {},
): Promise<Record<string, string>> {
  const env = options.env ?? process.env;
  return buildZCodeSourceHeadersFromContext({
    appVersion: env[ZCODE_APP_VERSION_ENV] ?? options.appVersion,
    arch: readOsArch(),
    // 与模型请求同一取值规则：先认 Desktop 下发的界面语言，再回落 Intl。
    clientLanguage: resolveClientLanguageForHeaders(env) ?? "unknown",
    clientTimezone: resolveClientTimezone(),
    endpointOrigin: resolveRuntimeZCodeEndpointOrigin(env),
    osVersion: readOsRelease(),
    platform: process.platform,
    releaseChannel: resolveRuntimeZCodeEnv(env),
    sourceTitle: options.sourceTitle ?? "cli",
  });
}

function resolveClientTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}
