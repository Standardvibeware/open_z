// Modified by the Open Z Code fork (open_z) from upstream ZCode on 2026-12-16; see FORK.md.
import type { IPlatformService } from "@zcode/shared";
import type { IntlInstance } from "@/i18n/IntlProvider.js";
import { runExportLogsAction } from "@/lib/exportLogsAction.js";
import {
  OPEN_Z_BUG_REPORT_URL,
  OPEN_Z_DOCS_URL,
  OPEN_Z_FEATURE_REQUEST_URL,
  OPEN_Z_VULNERABILITY_REPORT_URL,
  ZCODE_PRODUCT_DOCS_URL,
} from "@/lib/productDocs.js";

export interface HelpMenuActionHandlers {
  openOpenZDocs: () => void;
  openUpstreamDocs: () => void;
  openIssueReport: () => void;
  openProductRequest: () => void;
  openVulnerabilityReport: () => void;
  exportLogs: () => void;
}

export function createHelpMenuActionHandlers({
  platform,
  intl,
}: {
  platform: Pick<IPlatformService, "exportLogs" | "openExternal">;
  intl: IntlInstance;
}): HelpMenuActionHandlers {
  return {
    openOpenZDocs: () => {
      platform.openExternal(OPEN_Z_DOCS_URL);
    },
    openUpstreamDocs: () => {
      platform.openExternal(ZCODE_PRODUCT_DOCS_URL);
    },
    openIssueReport: () => {
      platform.openExternal(OPEN_Z_BUG_REPORT_URL);
    },
    openProductRequest: () => {
      platform.openExternal(OPEN_Z_FEATURE_REQUEST_URL);
    },
    openVulnerabilityReport: () => {
      platform.openExternal(OPEN_Z_VULNERABILITY_REPORT_URL);
    },
    exportLogs: () => {
      void runExportLogsAction(platform, intl);
    },
  };
}
