import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  WORKFLOW_TERMINAL_NOTIFICATION_INPUT_KIND,
  createMessageId,
  createProjectId,
  createSessionId,
} from "@zcode/contracts";
import { createSqliteSessionStore } from "../src/storage/index.js";

async function withStore(
  run: (context: {
    store: Awaited<ReturnType<typeof createSqliteSessionStore>>;
    journal: ReturnType<
      Awaited<ReturnType<typeof createSqliteSessionStore>>["workflowJournalStore"]
    >;
    sessionID: ReturnType<typeof createSessionId>;
  }) => Promise<void>,
): Promise<void> {
  const dir = await mkdtemp(join(tmpdir(), "dwf-terminal-outbox-"));
  const store = await createSqliteSessionStore({ dbPath: join(dir, "db.sqlite") });
  try {
    const sessionID = createSessionId("dwf-outbox-session");
    await store.createSession({
      id: sessionID,
      projectID: createProjectId("dwf-outbox-project"),
      directory: "/workspace",
      slug: "dwf-outbox",
      title: "Outbox",
      version: "test",
    });
    await run({ store, journal: store.workflowJournalStore(), sessionID });
  } finally {
    store.close();
    await rm(dir, { recursive: true, force: true });
  }
}

function runRecord(sessionID: ReturnType<typeof createSessionId>, runId = "dwfrun-outbox") {
  return {
    runId,
    parentSessionId: sessionID,
    cwd: "/workspace",
    name: "Outbox run",
    toolCallId: "tool-call-1",
    scriptText: "return 1;",
    scriptHash: "hash-1",
    caps: { maxConcurrency: 4 },
    spentTokens: 0,
    status: "running" as const,
  };
}

describe("workflow terminal notification outbox", () => {
  it("non-terminal → terminal inserts exactly one admitted outbox row with run facts", async () => {
    await withStore(async ({ store, journal, sessionID }) => {
      journal.createRun(runRecord(sessionID));
      journal.updateRunStatus("dwfrun-outbox", "completed", { result: { ok: true } });

      const rows = await store.listSessionInputs({
        sessionID,
        status: "admitted",
      });
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        kind: WORKFLOW_TERMINAL_NOTIFICATION_INPUT_KIND,
        delivery: "queue",
        payload: {
          runId: "dwfrun-outbox",
          status: "completed",
          name: "Outbox run",
          toolCallId: "tool-call-1",
        },
      });

      // repeated terminal updates must not add a second outbox row
      journal.updateRunStatus("dwfrun-outbox", "completed", { result: { ok: true } });
      expect(
        await store.listSessionInputs({ sessionID, status: "admitted" }),
      ).toHaveLength(1);

      // resume cancels the unpromoted outbox row, re-settling inserts a fresh one
      journal.updateRunStatus("dwfrun-outbox", "running");
      expect(await store.listSessionInputs({ sessionID, status: "admitted" })).toHaveLength(0);
      expect(await store.listSessionInputs({ sessionID, status: "cancelled" })).toHaveLength(1);
      journal.updateRunStatus("dwfrun-outbox", "stopped", {
        stopReason: "interrupted",
        failure: { code: "Interrupted", message: "died" },
      });
      const reopened = await store.listSessionInputs({ sessionID, status: "admitted" });
      expect(reopened).toHaveLength(1);
      expect(reopened[0]?.payload).toMatchObject({
        runId: "dwfrun-outbox",
        status: "stopped",
        stopReason: "interrupted",
      });
    });
  });

  it("superseded stop does not create an outbox row", async () => {
    await withStore(async ({ store, journal, sessionID }) => {
      journal.createRun(runRecord(sessionID, "dwfrun-superseded"));
      journal.updateRunStatus("dwfrun-superseded", "stopped", {
        stopReason: "superseded",
        supersededBy: "dwfrun-next",
      });
      expect(await store.listSessionInputs({ sessionID, status: "admitted" })).toHaveLength(0);
    });
  });

  it("promotion marks the admitted outbox row promoted with the persisted message id", async () => {
    await withStore(async ({ store, journal, sessionID }) => {
      journal.createRun(runRecord(sessionID, "dwfrun-promote"));
      journal.updateRunStatus("dwfrun-promote", "completed");
      const messageID = createMessageId("workflow-terminal-message");
      await store.markWorkflowTerminalNotificationPromoted?.({
        sessionID,
        runId: "dwfrun-promote",
        promotedMessageID: messageID,
      });
      expect(await store.listSessionInputs({ sessionID, status: "admitted" })).toHaveLength(0);
      const promoted = await store.listSessionInputs({ sessionID, status: "promoted" });
      expect(promoted).toHaveLength(1);
      expect(promoted[0]?.promotedMessageID).toBe(messageID);
    });
  });
});
