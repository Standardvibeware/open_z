// FORK: remote-control culled — Source Server transport types and helpers
// vendored from packages/server/src/source-server/transportAdapter.ts
import { isPublicZCodeErrorCode, type PublicZCodeErrorCode, type RemoteTarget } from "@zcode/shared";
import type { Duplex } from "node:stream";
import type { IRemoteBackend } from "./backend.js";

export type RemoteExecResult = {
  exitCode: number;
  stdout: string;
  stderr: string;
};

export interface SourceServerProbeResult {
  platform: string;
  arch: string;
  installed: boolean;
  installPath?: string;
  installedVersion?: string;
  installedArchiveSha256?: string;
  downgradedFrom?: string;
  daemonStatus?: Record<string, unknown> & { state: string; port?: number };
}

export interface SourceServerProbeOptions {
  includeReleaseIdentity?: boolean;
}

export interface SourceServerIngressInfo {
  port: number;
  ingressToken: string;
  reusedProbeStatus?: true;
}

export interface ServerReleaseAsset {
  localArchivePath?: string;
  target: string;
  version: string;
  sha256: string;
  sizeBytes: number;
  urls: string[];
}

export interface TransportContext {
  signal?: AbortSignal;
  onLog?: (event: {
    phase: string;
    message: string;
    progress?: number;
    level?: "info" | "warn" | "error";
  }) => void;
}

export interface SourceServerInstallOrUpdateOptions {
  force?: boolean;
  allowDowngrade?: boolean;
}

export interface SourceServerEnsureDaemonOptions {
  observedStatus?: SourceServerProbeResult["daemonStatus"];
}

export class SourceServerTransportOperationError extends Error {
  public constructor(
    message: string,
    public readonly code: PublicZCodeErrorCode,
    public readonly retryable?: boolean,
  ) {
    super(message);
    this.name = "SourceServerTransportOperationError";
  }
}

function readLastJsonLine(value: string): Record<string, unknown> {
  const lines = value.split(/\r?\n/u);
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const line = lines[index]!.trim();
    if (!line.startsWith("{")) continue;
    try {
      return JSON.parse(line) as Record<string, unknown>;
    } catch {
      // skip non-JSON lines
    }
  }
  throw new Error("Remote command returned no JSON result");
}

function readStructuredCommandError(value: string): string | null {
  try {
    const response = readLastJsonLine(value);
    return typeof response.error === "string" && response.error.trim()
      ? response.error.trim()
      : null;
  } catch {
    return null;
  }
}

function createServerCommandError(result: RemoteExecResult, fallbackMessage: string): Error {
  try {
    const response = readLastJsonLine(result.stdout);
    if (isPublicZCodeErrorCode(response.code)) {
      return new SourceServerTransportOperationError(
        typeof response.error === "string" && response.error.trim()
          ? response.error
          : fallbackMessage,
        response.code,
        typeof response.retryable === "boolean" ? response.retryable : undefined,
      );
    }
  } catch {
    // not JSON
  }
  return new Error(
    (readStructuredCommandError(result.stdout) ?? result.stderr.trim()) || fallbackMessage,
  );
}

export function readServerCommandResult(
  result: RemoteExecResult,
  fallbackMessage: string,
): Record<string, unknown> {
  if (result.exitCode !== 0) throw createServerCommandError(result, fallbackMessage);
  return readLastJsonLine(result.stdout);
}

export type SourceServerFileTransfer = Pick<IRemoteBackend, "exec" | "upload">;

export interface SourceServerTransportAdapter {
  readonly kind: "ssh" | "wsl" | "docker";
  createFileTransfer(target: RemoteTarget): SourceServerFileTransfer;
  cancel?(target: RemoteTarget): void;
  probe(
    target: RemoteTarget,
    context: TransportContext,
    options?: SourceServerProbeOptions,
  ): Promise<SourceServerProbeResult>;
  installOrUpdate(
    target: RemoteTarget,
    release: ServerReleaseAsset,
    context: TransportContext,
    options?: SourceServerInstallOrUpdateOptions,
  ): Promise<void>;
  ensureDaemon(
    target: RemoteTarget,
    context: TransportContext,
    options?: SourceServerEnsureDaemonOptions,
  ): Promise<SourceServerIngressInfo>;
  openChannel(
    target: RemoteTarget,
    ingress: SourceServerIngressInfo,
    context: TransportContext,
  ): Promise<Duplex>;
  exec(target: RemoteTarget, argv: string[], context: TransportContext): Promise<RemoteExecResult>;
  dispose?(): void;
}

export interface CreateSourceServerTransportAdapterOptions {
  createBackend?: (target: RemoteTarget) => Promise<IRemoteBackend>;
}

// FORK: remote-control culled — Source Server transport adapter removed.
// Connecting to a Source Server will throw; desktop boot is unaffected.
export function createSourceServerTransportAdapter(
  _kind: "ssh" | "wsl" | "docker",
  _options: CreateSourceServerTransportAdapterOptions = {},
): SourceServerTransportAdapter {
  throw new Error(
    "FORK: remote-control culled — Source Server transport is unavailable in this fork",
  );
}
