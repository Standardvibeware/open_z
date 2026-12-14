#!/usr/bin/env node
// Renderer load gate for the open_z desktop app.
//
// Attaches to a running unpackaged app over the Chrome DevTools Protocol (the dev launch always
// opens 127.0.0.1:9229), reloads the renderer document, and reports whether the renderer entry
// module actually executed and React mounted. It also collects what broke, so a white screen is
// explained instead of just detected.
//
// Exit codes: 0 = mounted with no errors; 2 = mounted, but console errors need triage;
//             1 = renderer did not load (or the CDP endpoint / page target was unreachable).
//
//   node renderer-load-check.mjs [--cdp http://127.0.0.1:9229] [--url-substr 5174]
//                                [--timeout 180000] [--settle 5000] [--reload false]

import { setTimeout as sleep } from "node:timers/promises";

const args = parseArgs(process.argv.slice(2));
const CDP = args.cdp ?? "http://127.0.0.1:9229";
const URL_SUBSTR = args["url-substr"] ?? "";
const TIMEOUT_MS = Number(args.timeout ?? 180_000);
const SETTLE_MS = Number(args.settle ?? 5_000);
const RELOAD = args.reload !== "false";

const MODULE_ERROR =
  /does not provide an export named|Failed to resolve import|Failed to fetch dynamically imported module|Importing a module script failed|Cannot find module|MIME type .* is not executable|Unexpected token '<'|net::ERR_|404/;

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) continue;
    const eq = a.indexOf("=");
    if (eq !== -1) {
      out[a.slice(2, eq)] = a.slice(eq + 1);
    } else {
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith("--")) {
        out[a.slice(2)] = next;
        i++;
      } else {
        out[a.slice(2)] = "true";
      }
    }
  }
  return out;
}

function truncate(value, max = 600) {
  const text = String(value ?? "");
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const pending = new Map();
    const listeners = new Set();
    let nextId = 1;
    ws.addEventListener("open", () => {
      resolve({
        send(method, params = {}) {
          const id = nextId++;
          return new Promise((res, rej) => {
            pending.set(id, { resolve: res, reject: rej, method });
            ws.send(JSON.stringify({ id, method, params }));
          });
        },
        on(fn) {
          listeners.add(fn);
          return () => listeners.delete(fn);
        },
        close() {
          ws.close();
        },
      });
    });
    ws.addEventListener("error", () => reject(new Error(`cannot connect to CDP socket ${wsUrl}`)));
    ws.addEventListener("message", (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id) {
        const entry = pending.get(msg.id);
        if (!entry) return;
        pending.delete(msg.id);
        if (msg.error) entry.reject(new Error(`${entry.method}: ${msg.error.message}`));
        else entry.resolve(msg.result);
        return;
      }
      if (msg.method) for (const listener of listeners) listener(msg);
    });
  });
}

async function listTargets() {
  const res = await fetch(`${CDP}/json/list`);
  if (!res.ok) throw new Error(`GET ${CDP}/json/list returned HTTP ${res.status}`);
  return res.json();
}

const PROBE = `(() => {
  const clip = (value, max) => {
    const text = String(value ?? "");
    return text.length > max ? text.slice(0, max) + "…" : text;
  };
  const squash = (value) => String(value ?? "").replace(/\\s+/g, " ").trim();
  const root = document.getElementById("root");
  const overlay = document.querySelector("vite-error-overlay");
  return {
    readyState: document.readyState,
    rendererStart: typeof window.__ZCODE_RENDERER_START__ === "number",
    overlay: !!overlay,
    overlayText: clip(squash(overlay?.shadowRoot?.textContent || ""), 400),
    rootChildren: root ? root.childElementCount : -1,
    composer: !!document.querySelector('[data-testid="v4-composer-input"]'),
    sessionPane: !!document.querySelector('[data-testid^="v4-session-pane"]'),
    bodyTextLength: squash(document.body?.innerText || "").length,
    bodyTextHead: clip(squash(document.body?.innerText || ""), 160),
    title: document.title,
    url: location.href,
  };
})()`;

async function main() {
  const targets = (await listTargets()).filter(
    (t) => t.type === "page" && !t.url.startsWith("devtools://"),
  );
  const matching = targets.filter((t) => URL_SUBSTR === "" || t.url.includes(URL_SUBSTR));
  const main = matching.find((t) => !/resource-manager|update-status/.test(t.url)) ?? matching[0];
  if (!main) {
    console.log(
      JSON.stringify(
        { verdict: "UNREACHABLE", reason: "no renderer page target", targets },
        null,
        2,
      ),
    );
    return 1;
  }

  const cdp = await connect(main.webSocketDebuggerUrl);
  const found = {
    exceptions: [],
    consoleErrors: [],
    logErrors: [],
    logWarnings: [],
    networkErrors: [],
  };
  let recording = !RELOAD;
  let navigated;
  const navigatedPromise = new Promise((resolve) => {
    navigated = resolve;
  });

  cdp.on((msg) => {
    if (msg.method === "Page.frameNavigated" && msg.params.frame.parentId === undefined) {
      if (RELOAD && !recording) {
        recording = true;
        navigated();
      }
      return;
    }
    if (!recording) return;
    const p = msg.params;
    switch (msg.method) {
      case "Runtime.exceptionThrown": {
        const d = p.exceptionDetails;
        found.exceptions.push({
          text: truncate(d.text),
          description: truncate(d.exception?.description),
          url: d.url,
          line: d.lineNumber,
        });
        break;
      }
      case "Runtime.consoleAPICalled": {
        if (p.type !== "error" && p.type !== "assert") break;
        found.consoleErrors.push({
          text: truncate(
            p.args
              .map((a) => (a.value !== undefined ? String(a.value) : (a.description ?? a.type)))
              .join(" "),
          ),
          url: p.stackTrace?.callFrames?.[0]?.url,
        });
        break;
      }
      case "Log.entryAdded": {
        const e = p.entry;
        if (e.level === "error" || e.level === "warning") {
          (e.level === "error" ? found.logErrors : found.logWarnings).push({
            source: e.source,
            text: truncate(e.text),
            url: e.url,
          });
        }
        break;
      }
      case "Network.responseReceived": {
        if (p.response.status >= 400 && ["Script", "Document", "Fetch", "XHR"].includes(p.type)) {
          found.networkErrors.push({
            kind: `HTTP ${p.response.status}`,
            type: p.type,
            url: p.response.url,
          });
        }
        break;
      }
      case "Network.loadingFailed": {
        if (!p.canceled && ["Script", "Document"].includes(p.type)) {
          found.networkErrors.push({ kind: `loadingFailed ${p.errorText}`, type: p.type });
        }
        break;
      }
      default:
    }
  });

  await cdp.send("Runtime.enable");
  await cdp.send("Log.enable");
  await cdp.send("Page.enable");
  await cdp.send("Network.enable");

  const startedAt = Date.now();
  if (RELOAD) {
    await cdp.send("Page.reload", { ignoreCache: true });
    await Promise.race([navigatedPromise, sleep(30_000)]);
    recording = true;
  }

  let probe = null;
  let mounted = false;
  while (Date.now() - startedAt < TIMEOUT_MS) {
    try {
      const result = await cdp.send("Runtime.evaluate", {
        expression: PROBE,
        returnByValue: true,
      });
      probe = result.result.value;
      if (probe?.overlay) break;
      if (probe && probe.rootChildren > 0 && probe.bodyTextLength > 0) {
        mounted = true;
        break;
      }
    } catch {
      // the execution context is replaced while the new document commits; retry
    }
    await sleep(500);
  }

  if (mounted) await sleep(SETTLE_MS);
  try {
    const result = await cdp.send("Runtime.evaluate", { expression: PROBE, returnByValue: true });
    probe = result.result.value ?? probe;
  } catch {
    // keep the last successful probe
  }
  cdp.close();

  const moduleExceptions = found.exceptions.filter(
    (e) => MODULE_ERROR.test(`${e.text} ${e.description}`),
  );
  const moduleConsoleErrors = found.consoleErrors.filter((e) => MODULE_ERROR.test(e.text));
  const otherConsoleErrors = found.consoleErrors.filter((e) => !MODULE_ERROR.test(e.text));
  const loadMs = mounted ? Date.now() - startedAt : null;

  let verdict;
  const reasons = [];
  if (!probe?.rendererStart) reasons.push("renderer entry module did not execute (no __ZCODE_RENDERER_START__)");
  if (probe?.overlay) reasons.push("vite error overlay is showing");
  if (!mounted) reasons.push(`React root never mounted within ${TIMEOUT_MS} ms`);
  if (moduleExceptions.length > 0) reasons.push(`${moduleExceptions.length} module-load exception(s)`);
  if (moduleConsoleErrors.length > 0) reasons.push(`${moduleConsoleErrors.length} module-load console error(s)`);
  if (found.networkErrors.length > 0) reasons.push(`${found.networkErrors.length} failed script/document request(s)`);
  if (reasons.length > 0) verdict = "FAIL";
  else if (found.exceptions.length > 0 || otherConsoleErrors.length > 0) verdict = "PASS_WITH_ERRORS";
  else verdict = "PASS";

  console.log(
    JSON.stringify(
      {
        verdict,
        reasons,
        target: { title: main.title, url: main.url },
        pageTargetCount: targets.length,
        mounted,
        loadMs,
        probe,
        ...found,
        moduleExceptions,
        moduleConsoleErrors,
        otherConsoleErrors,
      },
      null,
      2,
    ),
  );
  return verdict === "PASS" ? 0 : verdict === "PASS_WITH_ERRORS" ? 2 : 1;
}

main().catch((error) => {
  console.log(JSON.stringify({ verdict: "UNREACHABLE", reason: error.message }, null, 2));
  process.exit(1);
});
