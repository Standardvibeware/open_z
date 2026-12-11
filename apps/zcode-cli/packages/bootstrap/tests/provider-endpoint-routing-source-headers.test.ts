import { mkdtemp, rm } from "node:fs/promises";
import { arch as readOsArch, release as readOsRelease, tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createProviderEndpointRoutingSourceHeaders } from "../src/provider-endpoint-routing-source-headers.js";

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { force: true, recursive: true })),
  );
});

describe("createProviderEndpointRoutingSourceHeaders", () => {
  it("adds runtime attribution for the config GET", async () => {
    const dataBaseDir = await mkdtemp(
      join(tmpdir(), "zcode-routing-source-headers-"),
    );
    tempDirs.push(dataBaseDir);

    const headers = await createProviderEndpointRoutingSourceHeaders({
      appVersion: "1.2.3",
      env: {
        ZCODE_DATA_BASE_DIR: dataBaseDir,
        ZCODE_ENV: "test",
        ZCODE_TEST_BASE_URL: "https://routing-config.example.test",
      },
      sourceTitle: "electron",
    });

    expect(headers).toMatchObject({
      "HTTP-Referer": "https://routing-config.example.test",
      "User-Agent": "ZCode/1.2.3",
      "X-Client-Language": expect.any(String),
      "X-Client-Timezone": expect.any(String),
      "X-Os-Category": osCategory(process.platform),
      "X-Os-Version": readOsRelease(),
      "X-Platform": `${process.platform}-${readOsArch()}`,
      "X-Release-Channel": "test",
      "X-Title": "Z Code@electron",
      "X-ZCode-App-Version": "1.2.3",
    });
    expect(headers).not.toHaveProperty("Authorization");
  });

  it("defaults to CLI attribution and never emits a device identity", async () => {
    const dataBaseDir = await mkdtemp(
      join(tmpdir(), "zcode-routing-no-device-mid-"),
    );
    tempDirs.push(dataBaseDir);

    const headers = await createProviderEndpointRoutingSourceHeaders({
      env: {
        ZCODE_DATA_BASE_DIR: dataBaseDir,
        ZCODE_ENV: "production",
        ZCODE_APP_VERSION: "2.0.0",
      },
    });

    expect(headers).toMatchObject({
      "HTTP-Referer": "https://zcode.z.ai",
      "User-Agent": "ZCode/2.0.0",
      "X-Release-Channel": "production",
      "X-Title": "Z Code@cli",
    });
    // FORK(open_z)：deviceMid 已随遥测栈删除，任何请求头都不得再携带设备标识。
    expect(headers).not.toHaveProperty("X-Device-Mid");
  });

  it("uses the Desktop-provided UI language for X-Client-Language", async () => {
    const dataBaseDir = await mkdtemp(join(tmpdir(), "zcode-routing-client-language-"));
    tempDirs.push(dataBaseDir);
    const headers = await createProviderEndpointRoutingSourceHeaders({
      env: { ZCODE_CLIENT_LANGUAGE: "ru-RU", ZCODE_DATA_BASE_DIR: dataBaseDir },
    });
    expect(headers["X-Client-Language"]).toBe("ru-RU");
  });
});

function osCategory(platform: NodeJS.Platform): string {
  if (platform === "darwin") return "macos";
  if (platform === "win32") return "windows";
  return "linux";
}
