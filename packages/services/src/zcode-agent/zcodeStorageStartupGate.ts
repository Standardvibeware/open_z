import { randomUUID } from "node:crypto";
import { Emitter } from "@zcode/rpc";
import {
  zcodeStorageStartupStateSchema,
  type ZCodeStorageStartupState,
  type DatabaseStartupErrorCode,
} from "@zcode/shared";

const FIRST_STATUS_TIMEOUT_MS = 30_000;

/** 一个 protocol client 对应一个进程代次，状态只来自该连接的合法控制帧。 */
export class ZCodeStorageStartupGate {
  private current?: ZCodeStorageStartupState;
  private terminalError?: Error;
  private timedOut = false;
  /** 最近一次真正收到的启动帧；超时后允许同一 attempt 的后续帧与新的 attempt 恢复。 */
  private lastFrameAttemptId?: string;
  private lastFrameSequence = 0;
  private pending?: Promise<void>;
  private resolve?: () => void;
  private reject?: (error: Error) => void;
  private timer?: ReturnType<typeof setTimeout>;
  private readonly changed = new Emitter<ZCodeStorageStartupState>();
  readonly onDidChange = this.changed.event;

  constructor(required: boolean, firstStatusTimeoutMs = FIRST_STATUS_TIMEOUT_MS) {
    if (required) {
      this.ensurePending();
      this.timer = setTimeout(() => {
        // 修复原因：首状态超时曾把 gate 永久锁死，48 秒慢启动的 agent 在 30 秒后就被
        // 判定失败，之后真实 ready 帧也因 terminalError 被丢弃，只能重启进程恢复。
        // 超时仍即时失败本次等待，但允许同 attempt 的迟到帧或新的 attempt 恢复状态。
        this.timedOut = true;
        this.fail("startup_status_timeout");
      }, firstStatusTimeoutMs);
      this.timer.unref?.();
    }
  }

  get isWaiting(): boolean {
    return Boolean(this.terminalError || (this.pending && this.current?.phase !== "ready"));
  }

  get snapshot(): ZCodeStorageStartupState | undefined {
    return this.current;
  }

  accept(input: unknown): boolean {
    const parsed = zcodeStorageStartupStateSchema.safeParse(input);
    if (!parsed.success) return false;
    const next = parsed.data;
    // 真正的 SQLite 失败仍是终态；只有首状态超时允许恢复。
    if (this.terminalError && !this.timedOut) return false;
    if (this.lastFrameAttemptId !== undefined) {
      if (next.attemptId === this.lastFrameAttemptId) {
        if (next.sequence <= this.lastFrameSequence) return false;
        if (this.current && this.current.databaseId !== next.databaseId) return false;
      } else if (!this.timedOut) {
        return false;
      }
    }
    if (
      !this.timedOut &&
      this.current &&
      (this.current.phase === "ready" || this.current.phase === "failed")
    )
      return false;
    clearTimeout(this.timer);
    this.lastFrameAttemptId = next.attemptId;
    this.lastFrameSequence = next.sequence;
    this.current = next;
    if (next.phase === "ready") {
      // 修复原因：超时后的真实 ready 必须解除 latch，否则该连接上的所有后续请求
      // 永久以 startup_status_timeout 失败；只有进程重启才能恢复。
      this.timedOut = false;
      this.terminalError = undefined;
      this.resolve?.();
    } else if (next.phase === "failed") {
      this.timedOut = false;
      this.fail(next.errorCode ?? "sql_failed");
    } else {
      this.ensurePending();
    }
    this.changed.fire(next);
    return true;
  }

  async wait(signal?: AbortSignal): Promise<void> {
    signal?.throwIfAborted();
    if (this.terminalError) throw this.terminalError;
    if (!this.pending || this.current?.phase === "ready") return;
    if (!signal) return this.pending;
    let abort!: () => void;
    try {
      await Promise.race([
        this.pending,
        new Promise<never>((_, reject) => {
          abort = () => reject(signal.reason);
          signal.addEventListener("abort", abort, { once: true });
        }),
      ]);
    } finally {
      signal.removeEventListener("abort", abort);
    }
  }

  dispose(): void {
    clearTimeout(this.timer);
    if (this.pending && this.current?.phase !== "ready" && !this.terminalError)
      this.fail("transport_closed");
    this.changed.dispose();
  }

  private ensurePending(): void {
    if (this.pending) return;
    this.pending = new Promise<void>((resolve, reject) => {
      this.resolve = resolve;
      this.reject = reject;
    });
    // 尚无业务调用时也可能先收到失败；仍保留 rejected promise 给之后的调用者。
    void this.pending.catch(() => undefined);
  }

  private fail(code: DatabaseStartupErrorCode): void {
    // 首帧之前失败也必须形成快照；未知数据库身份不能伪装成某个已解析路径。
    if (this.current?.phase !== "failed") {
      this.current = this.current
        ? { ...this.current, phase: "failed", errorCode: code, sequence: this.current.sequence + 1 }
        : {
            schemaVersion: 1,
            attemptId: randomUUID(),
            databaseId: `unresolved:${randomUUID()}`,
            databaseKind: "session",
            sequence: 1,
            phase: "failed",
            elapsedMs: 0,
            errorCode: code,
          };
      this.changed.fire(this.current);
    }
    this.terminalError = new Error(`SQLite startup failed: ${code}`);
    this.reject?.(this.terminalError);
  }
}
