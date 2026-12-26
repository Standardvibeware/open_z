// Modified by the Open Z Code fork (open_z) from upstream ZCode on 2026-12-16; see FORK.md.
import type { ZCodeProvider } from "@zcode/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePlatform } from "@/hooks/usePlatform.js";
import { useTaskNativeSessionLogFile } from "@/hooks/useTaskNativeSessionLogFile.js";
import { useTaskSessionFilePath } from "@/hooks/useTaskSessionFilePath.js";
import { useWorkspaceProviderConfigFile } from "@/hooks/useWorkspaceProviderConfigFile.js";
import { useWorkspaceOpenInEditorTarget } from "@/hooks/useWorkspaceOpenInEditorTarget.js";
import { useWorkspaceServicesResolution } from "@/hooks/useWorkspaceServices.js";
import { readLastSelectedEditorId } from "@/lib/editorPreference.js";
import { sortInstalledEditorsForOpenWith } from "@/lib/openWithEditors.js";
import { joinFilePath } from "@/lib/path.js";
import { resolveWorkspaceEditorSelection } from "@/lib/workspaceEditorSelection.js";
import { logger } from "@/logger.js";

interface TaskPathState {
  loading: boolean;
  path: string | null;
  exists: boolean;
}

interface TaskListItemContextActionsResult {
  taskSessionFile: TaskPathState;
  taskNativeSessionLogFile: TaskPathState;
  providerConfigFile: TaskPathState;
  projectRulesFile: TaskPathState;
  fileManagerLabel: string;
  handleCopyText: (label: string, value: string | null) => Promise<void>;
  handleOpenTaskPathInFileManager: () => Promise<void>;
  handleOpenProviderConfig: () => Promise<void>;
  handleOpenProjectRules: () => Promise<void>;
}

export function resolveProviderConfigOpenTargetPath(
  path: string,
  exists: boolean,
): string {
  if (exists) {
    return path;
  }

  // Bugfix: provider 主配置文件首次还没落盘时，更多菜单之前会把“前往配置”完全禁用，
  // 用户既看不到承载配置的目录，也没法就地补齐文件。这里改成回退打开父目录，
  // 保留“前往配置”的导航语义，并避免把一个不存在的文件路径直接交给编辑器。
  const trimmedPath = path.replace(/[\\/]+$/, "");
  const lastSeparatorIndex = Math.max(
    trimmedPath.lastIndexOf("/"),
    trimmedPath.lastIndexOf("\\"),
  );

  if (lastSeparatorIndex < 0) {
    return path;
  }

  if (lastSeparatorIndex === 0) {
    return trimmedPath[0] ?? path;
  }

  const parentPath = trimmedPath.slice(0, lastSeparatorIndex);
  if (/^[A-Za-z]:$/.test(parentPath)) {
    return `${parentPath}\\`;
  }

  return parentPath || path;
}

/**
 * 项目规则文件候选：按 ZCode 实际读取/约定的优先级排列。
 * 根目录 AGENTS.md 是 CLI 注入 workspace 指令的文件；隐藏候选与 `/init` 命令的检查顺序一致。
 */
const PROJECT_RULES_FILE_CANDIDATES = [
  "AGENTS.md",
  ".zcode/AGENTS.md",
  ".agents/AGENTS.md",
] as const;

function getWorkspaceProjectRulesCandidates(workspacePath: string): string[] {
  return PROJECT_RULES_FILE_CANDIDATES.map((relativePath) =>
    joinFilePath(workspacePath, relativePath),
  );
}

function resolveWorkspaceProjectRulesFile(
  workspacePath: string,
  existingStates: ReadonlyArray<{ path: string; exists: boolean }>,
): { path: string; exists: boolean } {
  const candidates = getWorkspaceProjectRulesCandidates(workspacePath);
  const existing = existingStates.find((entry) => entry.exists);
  if (existing) {
    return { path: existing.path, exists: true };
  }

  return { path: candidates[0] ?? joinFilePath(workspacePath, "AGENTS.md"), exists: false };
}

function useWorkspaceProjectRulesFile(
  workspacePath: string,
  preferredRemoteSessionId?: string | null,
  workspaceIdentity?: string,
  options?: { enabled?: boolean },
): TaskPathState {
  const enabled = options?.enabled ?? true;
  const { services, rpcReady } = useWorkspaceServicesResolution(
    workspacePath,
    preferredRemoteSessionId,
    workspaceIdentity,
  );
  const [state, setState] = useState<TaskPathState>({
    path: null,
    exists: false,
    loading: false,
  });
  const requestVersionRef = useRef(0);

  useEffect(() => {
    let disposed = false;

    if (!enabled || !workspacePath) {
      requestVersionRef.current += 1;
      setState({ path: null, exists: false, loading: false });
      return () => {
        disposed = true;
      };
    }

    if (!rpcReady) {
      requestVersionRef.current += 1;
      // 远程 workspace 尚未完成绑定时保持加载态，避免把远端路径交给本机文件服务或编辑器。
      setState({ path: null, exists: false, loading: true });
      return () => {
        disposed = true;
      };
    }

    const requestVersion = requestVersionRef.current + 1;
    requestVersionRef.current = requestVersion;
    setState({ path: null, exists: false, loading: true });

    const candidates = getWorkspaceProjectRulesCandidates(workspacePath);
    void services.fileService
      .checkFilesExist({ paths: candidates })
      .then((results) => {
        if (disposed || requestVersionRef.current !== requestVersion) {
          return;
        }

        const resolved = resolveWorkspaceProjectRulesFile(workspacePath, results);
        setState({
          path: resolved.path,
          exists: resolved.exists,
          loading: false,
        });
      })
      .catch((error: unknown) => {
        if (disposed || requestVersionRef.current !== requestVersion) {
          return;
        }

        logger.warn("[useWorkspaceProjectRulesFile] 读取项目规则文件路径失败", {
          workspacePath,
          workspaceIdentity,
          preferredRemoteSessionId,
          candidates,
          error: error instanceof Error ? error.message : String(error),
        });
        setState({ path: null, exists: false, loading: false });
      });

    return () => {
      disposed = true;
    };
  }, [enabled, preferredRemoteSessionId, rpcReady, services, workspaceIdentity, workspacePath]);

  return state;
}

export function useTaskListItemContextActions({
  workspacePath,
  remoteSessionId,
  workspaceIdentity,
  taskId,
  provider,
  intl,
  loadTaskPaths = true,
  loadProviderConfig = true,
  loadProjectRules = true,
}: {
  workspacePath: string;
  remoteSessionId?: string;
  workspaceIdentity?: string;
  taskId: string;
  provider?: ZCodeProvider;
  intl: {
    formatMessage: (
      desc: { id: string },
      values?: Record<string, string>,
    ) => string;
  };
  loadTaskPaths?: boolean;
  loadProviderConfig?: boolean;
  loadProjectRules?: boolean;
}): TaskListItemContextActionsResult {
  const platform = usePlatform();
  const workspaceOpenTarget = useWorkspaceOpenInEditorTarget({
    workspacePath,
    workspaceIdentity,
    workspaceRemoteSessionId: remoteSessionId,
  });
  const taskProvider = provider ?? "glm";
  const taskSessionFile = useTaskSessionFilePath(workspacePath, taskId, workspaceIdentity, {
    // task session/log 路径只用于右键菜单项；菜单未打开时不要在列表重排中批量触发 RPC。
    enabled: loadTaskPaths,
  });
  const taskNativeSessionLogFile = useTaskNativeSessionLogFile(
    workspacePath,
    taskId,
    provider ?? null,
    workspaceIdentity,
    { enabled: loadTaskPaths },
  );
  const providerConfigFile = useWorkspaceProviderConfigFile(
    workspacePath,
    taskProvider,
    remoteSessionId,
    workspaceIdentity,
    {
      // Bugfix: 远程 workspace 里“前往配置”用于打开本机可编辑的 provider 配置入口。
      // 之前这里跟随 remote zcodeTaskService 取路径，会返回远端机器上的绝对路径（例如 /root/...），
      // 再交给本机平台层打开时就会定位到错误位置或直接失败。
      // 这里远程场景强制改走 base service，保证 UI 拿到的是本机可打开的配置路径。
      serviceScope: remoteSessionId ? "base" : "workspace",
      // Bugfix: 任务列表里每个 item 都会挂载右键菜单动作；如果挂载时就读取 provider 配置路径，
      // 远程 workspace 会按任务数量放大 base RPC 和日志。这里改成菜单真正打开时才加载。
      enabled: loadProviderConfig,
    },
  );
  const projectRulesFile = useWorkspaceProjectRulesFile(
    workspacePath,
    remoteSessionId,
    workspaceIdentity,
    {
      // 项目规则探测同样只在右键菜单打开时触发，避免列表挂载时按行放大 RPC。
      enabled: loadProjectRules,
    },
  );

  const handleCopyText = useCallback(
    async (label: string, value: string | null) => {
      if (!value) {
        return;
      }

      try {
        await navigator.clipboard.writeText(value);
        logger.info(`[TaskListItem] ${label} 已复制: ${value}`);
      } catch (error) {
        logger.warn("[TaskListItem] 复制文本失败", {
          label,
          value,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    },
    [],
  );

  const handleOpenTaskPathInFileManager = useCallback(async () => {
    const hasRemoteWorkspaceScope = Boolean(
      remoteSessionId ||
        workspaceIdentity?.trim() ||
        workspaceOpenTarget.isRemoteWorkspace,
    );
    if (hasRemoteWorkspaceScope) {
      if (workspaceOpenTarget.remoteTarget?.kind !== "wsl") {
        // 远程项目路径不是宿主机路径。无法精确解析为 WSL 时必须失败关闭，
        // 避免 SSH/Docker 的 Linux 路径误落到原生 Windows、macOS 或 Linux 文件管理器。
        logger.warn("[TaskListItem] 远程 workspace 不支持本机文件管理器", {
          taskId,
          path: workspacePath,
          remoteKind: workspaceOpenTarget.remoteTarget?.kind ?? "unresolved",
        });
        return;
      }

      const result = await platform.openInEditor("explorer", workspacePath, {
        pathKind: "directory",
        remoteTarget: workspaceOpenTarget.remoteTarget,
        workspaceIdentity,
      });
      if (!result.success) {
        logger.warn("[TaskListItem] 打开 WSL workspace 路径失败", {
          taskId,
          path: workspacePath,
          error: result.error ?? "unknown-error",
        });
      }
      return;
    }

    const isMac = isMacLike();
    const isWindows = isWindowsLike();
    if (isMac || isWindows) {
      const editorId = isMac ? "finder" : "explorer";
      const result = await platform.openInEditor(editorId, workspacePath);
      if (result.success) {
        return;
      }
    }

    const result = await platform.openInFileManager(workspacePath);
    if (!result.success) {
      // Header / task 菜单里的“Open in Finder”语义应该是打开项目目录。
      // 之前这里误绑到了 task session 文件路径，菜单可用性也跟着 task 快照文件走，
      // 一旦 session 文件还没解析出来，用户会看到 Finder 入口莫名不可用。
      // 这里统一改成始终打开 workspacePath，让行为和“Copy path=项目路径”保持一致。
      logger.warn("[TaskListItem] 打开 workspace 路径失败", {
        taskId,
        path: workspacePath,
        error: result.error ?? "unknown-error",
      });
    }
  }, [
    platform,
    remoteSessionId,
    taskId,
    workspaceIdentity,
    workspaceOpenTarget.isRemoteWorkspace,
    workspaceOpenTarget.remoteTarget,
    workspacePath,
  ]);

  const handleOpenProviderConfig = useCallback(async () => {
    if (!providerConfigFile.path) {
      return;
    }

    const openTargetPath = resolveProviderConfigOpenTargetPath(
      providerConfigFile.path,
      providerConfigFile.exists,
    );

    try {
      const preferredEditorId = readLastSelectedEditorId();
      const editors = await platform.getInstalledEditors();
      const sortedEditors = sortInstalledEditorsForOpenWith(editors);
      const preferredEditor =
        sortedEditors.find((editor) => editor.id === preferredEditorId) ??
        sortedEditors[0] ??
        null;

      // Bugfix: task 右键菜单位于侧边栏，拿不到 Header 里的 selectedEditor 本地状态。
      // 如果这里直接硬编码某个编辑器，Header 和侧边栏会对“Go to config”走出两条不同路径。
      // 这里改为读取持久化的 editor 偏好，和 Header editor 按钮共用同一份用户选择。
      if (preferredEditor) {
        const result = await platform.openInEditor(
          preferredEditor.id,
          openTargetPath,
        );
        if (result.success) {
          return;
        }
      }

      const result = await platform.openInFileManager(openTargetPath);
      if (!result.success) {
        logger.warn("[TaskListItem] 打开 provider 配置失败", {
          taskId,
          provider: taskProvider,
          path: providerConfigFile.path,
          openTargetPath,
          error: result.error ?? "unknown-error",
        });
      }
    } catch (error) {
      logger.warn("[TaskListItem] 打开 provider 配置失败", {
        taskId,
        provider: taskProvider,
        path: providerConfigFile.path,
        openTargetPath,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }, [
    platform,
    providerConfigFile.exists,
    providerConfigFile.path,
    taskId,
    taskProvider,
  ]);

  const handleOpenProjectRules = useCallback(async () => {
    const rulesPath = projectRulesFile.path;
    if (!rulesPath) {
      return;
    }

    const remoteTarget = workspaceOpenTarget.remoteTarget;
    try {
      const preferredEditorId = readLastSelectedEditorId();
      const editors = await platform.getInstalledEditors();
      // 远程 workspace 只允许能消费远端路径的编辑器；本机沿用持久化偏好和默认排序。
      const selection = resolveWorkspaceEditorSelection({
        installedEditors: editors,
        selectedEditorId: preferredEditorId,
        remoteTarget,
      });
      const preferredEditor = selection.selectedEditor;
      if (
        preferredEditor &&
        preferredEditor.id !== "finder" &&
        preferredEditor.id !== "explorer"
      ) {
        const result = await platform.openInEditor(preferredEditor.id, rulesPath, {
          pathKind: "file",
          ...(remoteTarget ? { remoteTarget } : {}),
          ...(workspaceIdentity ? { workspaceIdentity } : {}),
        });
        if (result.success) {
          return;
        }
      }

      // 没有可用编辑器或打开失败时回退到文件管理器打开 workspace 目录；
      // 规则文件缺失时也能看到项目目录并用其它方式创建 AGENTS.md。
      await handleOpenTaskPathInFileManager();
    } catch (error) {
      logger.warn("[TaskListItem] 打开项目规则失败", {
        taskId,
        workspacePath,
        path: rulesPath,
        exists: projectRulesFile.exists,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }, [
    handleOpenTaskPathInFileManager,
    platform,
    projectRulesFile.exists,
    projectRulesFile.path,
    taskId,
    workspaceIdentity,
    workspaceOpenTarget.remoteTarget,
    workspacePath,
  ]);

  return {
    taskSessionFile,
    taskNativeSessionLogFile,
    providerConfigFile,
    projectRulesFile,
    fileManagerLabel: getFileManagerLabel(intl),
    handleCopyText,
    handleOpenTaskPathInFileManager,
    handleOpenProviderConfig,
    handleOpenProjectRules,
  };
}

function isMacLike(): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }

  return /mac/i.test(navigator.userAgent);
}

function isWindowsLike(): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }

  return /windows/i.test(navigator.userAgent);
}

function getFileManagerLabel(intl: {
  formatMessage: (
    desc: { id: string },
    values?: Record<string, string>,
  ) => string;
}) {
  if (isMacLike()) {
    return intl.formatMessage({ id: "appHeader.openInFinder" });
  }

  if (isWindowsLike()) {
    return intl.formatMessage({ id: "appHeader.openInFileExplorer" });
  }

  return intl.formatMessage({ id: "appHeader.openInFileManager" });
}
