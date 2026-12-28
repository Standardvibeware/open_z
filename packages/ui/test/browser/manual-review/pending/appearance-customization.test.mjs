import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { chromium } from "playwright-core";

const root = fileURLToPath(new URL("../../../../../../", import.meta.url));
const entry = join(root, "appearance-customization-preview.tsx");
const artifacts = join(root, "packages/desktop/.e2e-artifacts/appearance-customization");
const fixture = `
import { createRoot } from "react-dom/client";
import { useStore } from "zustand";
import { ZCodeIntlProvider } from "@/i18n/IntlProvider.js";
import { AppearanceSectionContent } from "@/settingsCodePreview.js";
import { createZCodeStore } from "@/store/index.js";
import "@/styles.css";
const query = new URLSearchParams(location.search);
const channel = new BroadcastChannel("appearance-customization-test");
window.sent = 0;
const store = createZCodeStore({send(message) { window.sent++; channel.postMessage(message); }, onMessage(callback) {channel.onmessage = event => callback(event.data); return () => {channel.onmessage = null;};}});
store.getState().setTheme("zai-" + query.get("theme"));
window.store = store;
function Fixture() {
 const state = useStore(store);
 return <ZCodeIntlProvider initialLocale={query.get("locale")}>
 <main className="bg-background text-foreground p-4" style={{height:"100vh",overflow:"auto"}}>
 <AppearanceSectionContent isMacDesktop={false}
 fontSmoothingEnabled={state.fontSmoothingEnabled} setFontSmoothingEnabled={state.setFontSmoothingEnabled}
 theme={state.theme} setTheme={state.setTheme} uiFontSizePx={state.uiFontSizePx} setUiFontSizePx={state.setUiFontSizePx}
 uiAppearance={state.uiAppearance} setUiAppearance={state.setUiAppearance}
 codePreviewSettings={state.codePreviewSettings} setCodePreviewSettings={state.setCodePreviewSettings} />
 </main></ZCodeIntlProvider>;
}
createRoot(document.getElementById("root")).render(<Fixture />);
`;

async function setColor(page, testId, color) {
  await page.getByTestId(testId).evaluate((element, nextColor) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(element, nextColor);
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
  }, color);
}

test("外观自定义：背景色、字体颜色、界面字体与字号", async () => {
  await mkdir(artifacts, { recursive: true });
  const server = await createServer({
    root,
    configFile: false,
    plugins: [
      {
        name: "appearance-customization-preview",
        resolveId(id) {
          if (id === "/appearance-customization-preview.tsx") return entry;
        },
        load(id) {
          if (id === entry) return fixture;
        },
        configureServer(vite) {
          vite.middlewares.use(async (req, res, next) => {
            if (!req.url?.startsWith("/fixture?")) return next();
            res.setHeader("Content-Type", "text/html");
            res.end(
              await vite.transformIndexHtml(
                req.url,
                '<html><head><meta name="viewport" content="width=device-width, initial-scale=1" /></head><body><div id="root"></div><script type="module" src="/appearance-customization-preview.tsx"></script></body></html>',
              ),
            );
          });
        },
      },
      react(),
      tailwindcss(),
    ],
    resolve: { dedupe: ["react", "react-dom"], alias: { "@": join(root, "packages/ui/src") } },
    optimizeDeps: {
      entries: [],
      include: [
        "react",
        "react-dom/client",
        "react/jsx-runtime",
        "class-variance-authority",
        "clsx",
        "radix-ui",
        "tailwind-merge",
        "zod",
        "zustand",
        "lucide-react",
        "@pierre/diffs/react",
        "@streamdown/mermaid",
      ],
    },
    server: { host: "127.0.0.1", port: 0, hmr: false },
  });
  let browser;
  try {
    await server.listen();
    browser = await chromium.launch({ channel: "chrome", headless: true });
    const context = await browser.newContext();
    const url = (theme = "light", locale = "en-US") =>
      `${server.resolvedUrls.local[0]}fixture?theme=${theme}&locale=${locale}`;
    const page = await context.newPage();
    page.on("pageerror", (error) => process.stderr.write(String(error) + "\n"));
    await page.goto(url());
    await page.getByTestId("settings-background-color").waitFor();

    const rootVar = (p, name) =>
      p.evaluate((variable) => document.documentElement.style.getPropertyValue(variable), name);
    const computed = (p, property) =>
      p.evaluate(
        (prop) => getComputedStyle(document.querySelector("main")).getPropertyValue(prop),
        property,
      );

    assert.equal(await computed(page, "background-color"), "rgb(248, 248, 248)");

    await setColor(page, "settings-background-color", "#102030");
    assert.equal(await rootVar(page, "--color-background"), "#102030");
    assert.equal(await computed(page, "background-color"), "rgb(16, 32, 48)");
    assert.equal(await page.getByTestId("settings-background-color-reset").isDisabled(), false);

    await setColor(page, "settings-foreground-color", "#FFEECC");
    assert.equal(await rootVar(page, "--color-foreground"), "#ffeecc");
    assert.equal(await computed(page, "color"), "rgb(255, 238, 204)");

    await page.getByTestId("settings-font-family-trigger").click();
    await page.getByRole("option", { name: "Monospace" }).click();
    assert.match(await rootVar(page, "--font-sans"), /ui-monospace/);

    await page.getByTestId("settings-font-family-trigger").click();
    await page.getByRole("option", { name: "Custom" }).click();
    const customInput = page.getByTestId("settings-font-family-custom");
    await customInput.fill("Inter; sans-serif");
    assert.equal(await rootVar(page, "--font-sans"), "Inter sans-serif");

    const other = await context.newPage();
    await other.goto(url());
    await other.getByTestId("settings-background-color").waitFor();
    const sentBefore = await other.evaluate(() => window.sent);
    await setColor(page, "settings-background-color", "#223344");
    await other.waitForFunction(
      () => window.store.getState().uiAppearance.backgroundColor === "#223344",
    );
    assert.equal(await rootVar(other, "--color-background"), "#223344");
    assert.equal(await other.evaluate(() => window.sent), sentBefore);

    await page.reload();
    await page.getByTestId("settings-background-color").waitFor();
    assert.equal(await rootVar(page, "--color-background"), "#223344");
    assert.equal(await rootVar(page, "--color-foreground"), "#ffeecc");
    assert.equal(await rootVar(page, "--font-sans"), "Inter sans-serif");

    await page.getByTestId("settings-background-color-reset").click();
    await page.getByTestId("settings-foreground-color-reset").click();
    assert.equal(await rootVar(page, "--color-background"), "");
    assert.equal(await rootVar(page, "--color-foreground"), "");
    assert.equal(await computed(page, "background-color"), "rgb(248, 248, 248)");
    assert.equal(await page.getByTestId("settings-background-color-reset").isDisabled(), true);

    await page.getByTestId("settings-font-family-trigger").click();
    await page.getByRole("option", { name: "System default" }).click();
    assert.equal(await rootVar(page, "--font-sans"), "");
    await page.locator('[data-settings-search-id="settings.uiFontSize"] input').fill("18");
    await page.locator('[data-settings-search-id="settings.uiFontSize"] input').blur();
    assert.equal(await rootVar(page, "--ui-font-size"), "18px");

    for (const width of [1200, 390])
      for (const theme of ["light", "dark"])
        for (const locale of ["zh-CN", "en-US"]) {
          await page.setViewportSize({ width, height: 900 });
          await page.goto(url(theme, locale));
          await page.getByTestId("settings-background-color").waitFor();
          for (const searchId of [
            "settings.backgroundColor",
            "settings.foregroundColor",
            "settings.uiFontFamily",
          ]) {
            const row = page.locator(`[data-settings-search-id="${searchId}"]`);
            await row.scrollIntoViewIfNeeded();
            assert.ok(await row.evaluate((e) => e.scrollWidth <= e.clientWidth));
          }
          await page.screenshot({ path: join(artifacts, `${width}-${theme}-${locale}.png`) });
        }
    await context.close();
  } finally {
    await browser?.close();
    await server.close();
  }
});
