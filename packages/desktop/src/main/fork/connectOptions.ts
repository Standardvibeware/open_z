// FORK: remote-control culled — ConnectOptions fields used by desktop runtime env
// vendored from packages/server/src/remote/connect.ts + deploy.ts (subset)
export interface ConnectOptions {
  mockCdnDir?: string;
  remoteCdnBaseUrl?: string;
  remoteCdnBaseUrls?: string[];
  remoteCacheDir?: string;
}
