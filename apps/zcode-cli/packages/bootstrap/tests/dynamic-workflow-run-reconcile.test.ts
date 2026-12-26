import { describe, expect, it } from "vitest";
import type { DynamicWorkflowRunProgressPayload } from "@zcode/contracts";
import { InMemoryJournalStore, type RunRecord } from "@zcode/dynamic-workflow";
import { reconcileOrphanRuns } from "../src/app/dynamic-workflow-run-reconcile.js";

class OrphanListableJournal extends InMemoryJournalStore {
  private readonly created: string[] = [];

  override createRun(record: RunRecord): void {
    super.createRun(record);
    this.created.push(record.runId);
  }

  listNonTerminalRuns(parentSessionId: string): RunRecord[] {
    return this.created
      .map((runId) => this.getRun(runId))
      .filter(
        (run): run is RunRecord =>
          run !== undefined &&
          run.parentSessionId === parentSessionId &&
          !["completed", "errored", "stopped"].includes(run.status),
      );
  }
}

describe("reconcileOrphanRuns", () => {
  it("reconciles a running orphan and emits a synthesized terminal progress payload without touching dwf_event", () => {
    const journal = new OrphanListableJournal();
    journal.createRun({
      runId: "dwfrun-orphan",
      parentSessionId: "parent-session",
      cwd: "/workspace",
      name: "Orphan run",
      toolCallId: "tool-call-1",
      scriptText: "return 1;",
      scriptHash: "hash-1",
      caps: { maxConcurrency: 4 },
      spentTokens: 0,
      status: "running",
    });
    journal.appendEvent("dwfrun-orphan", {
      type: "run-started",
      caps: { maxConcurrency: 4 },
    });
    journal.appendEvent("dwfrun-orphan", {
      type: "log",
      message: "started",
    });
    const eventCount = journal.listEvents("dwfrun-orphan", {
      types: "all",
      reportItems: "all",
    }).length;
    const emitted: Array<{
      progress: DynamicWorkflowRunProgressPayload;
      routing: { parentSessionId?: string };
    }> = [];

    reconcileOrphanRuns({
      journal,
      parentSessionId: "parent-session",
      defaultConcurrency: 4,
      onRunEvent: (progress, routing) => emitted.push({ progress, routing }),
    });

    expect(journal.getRun("dwfrun-orphan")).toMatchObject({
      status: "stopped",
      stopReason: "interrupted",
      failure: { code: "Interrupted" },
    });
    expect(
      journal.listEvents("dwfrun-orphan", { types: "all", reportItems: "all" }),
    ).toHaveLength(eventCount);

    expect(emitted.every((item) => item.routing.parentSessionId === "parent-session")).toBe(true);
    const settled = emitted.find((item) => item.progress.eventType === "run-settled");
    expect(settled?.progress).toMatchObject({
      runId: "dwfrun-orphan",
      eventType: "run-settled",
      syntheticSettlement: true,
      payload: {
        status: "stopped",
        stopReason: "interrupted",
        resumable: true,
        error: { code: "Interrupted" },
      },
    });
  });
});
