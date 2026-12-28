import { readSafeLocalStorage } from "@/lib/browserEnvironment.js";

export const UI_APPEARANCE_STORAGE_KEY = "zcode-ui-appearance";

export type UiFontFamilyPreset = "system" | "sans" | "serif" | "mono" | "custom";

export interface UiAppearancePreferences {
  /** 自定义背景色，null 表示跟随主题。 */
  backgroundColor: string | null;
  /** 自定义文字颜色，null 表示跟随主题。 */
  foregroundColor: string | null;
  fontFamilyPreset: UiFontFamilyPreset;
  /** 预设为 custom 时使用的 CSS font-family 值。 */
  fontFamilyCustom: string;
}

export const DEFAULT_UI_APPEARANCE: UiAppearancePreferences = {
  backgroundColor: null,
  foregroundColor: null,
  fontFamilyPreset: "system",
  fontFamilyCustom: "",
};

const FONT_FAMILY_STACKS: Record<Exclude<UiFontFamilyPreset, "system" | "custom">, string> = {
  sans: 'ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"',
  serif:
    'ui-serif, Georgia, Cambria, "Times New Roman", "Noto Serif CJK SC", "Songti SC", SimSun, serif',
  mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
};

const BACKGROUND_VARIABLES = [
  "--color-background",
  "--color-background-alt",
  "--color-background-win-alt",
  "--color-panel",
  "--color-sidebar",
  "--color-header",
  "--color-card",
  "--color-popover",
  "--color-popover-header",
  "--color-menu",
  "--color-menu-hover",
  "--color-input",
  "--color-input-focused",
  "--color-terminal-bg",
] as const;

const FOREGROUND_VARIABLES = [
  "--color-foreground",
  "--color-foreground-subtle",
  "--color-foreground-subtlest",
  "--color-terminal-fg",
] as const;

const FONT_VARIABLES = ["--font-sans", "--default-font-family"] as const;

function isFontFamilyPreset(value: unknown): value is UiFontFamilyPreset {
  return (
    value === "system" ||
    value === "sans" ||
    value === "serif" ||
    value === "mono" ||
    value === "custom"
  );
}

export function normalizeHexColor(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(trimmed)) {
    return trimmed;
  }
  if (/^#[0-9a-f]{3}$/.test(trimmed)) {
    const [r, g, b] = trimmed.slice(1);
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return null;
}

export function sanitizeFontFamily(value: unknown): string {
  if (typeof value !== "string") {
    return "";
  }
  // 只允许字体名常见字符，避免用户输入破坏内联 style 的属性值。
  return value
    .replace(/[;{}<>\\()]/g, " ")
    .replace(/\p{Cc}/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
}

export function normalizeUiAppearance(value: unknown): UiAppearancePreferences {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ...DEFAULT_UI_APPEARANCE };
  }
  const record = value as Partial<Record<keyof UiAppearancePreferences, unknown>>;
  return {
    backgroundColor: normalizeHexColor(record.backgroundColor),
    foregroundColor: normalizeHexColor(record.foregroundColor),
    fontFamilyPreset: isFontFamilyPreset(record.fontFamilyPreset)
      ? record.fontFamilyPreset
      : "system",
    fontFamilyCustom: sanitizeFontFamily(record.fontFamilyCustom),
  };
}

export function loadUiAppearance(): UiAppearancePreferences {
  try {
    const raw = readSafeLocalStorage(UI_APPEARANCE_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_UI_APPEARANCE };
    }
    return normalizeUiAppearance(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_UI_APPEARANCE };
  }
}

function parseHexChannels(hex: string): [number, number, number] {
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ];
}

function toHexChannel(value: number): string {
  return Math.round(Math.min(255, Math.max(0, value)))
    .toString(16)
    .padStart(2, "0");
}

function mixHexColor(base: string, target: string, amount: number): string {
  const [br, bg, bb] = parseHexChannels(base);
  const [tr, tg, tb] = parseHexChannels(target);
  return `#${toHexChannel(br + (tr - br) * amount)}${toHexChannel(bg + (tg - bg) * amount)}${toHexChannel(bb + (tb - bb) * amount)}`;
}

function isLightColor(hex: string): boolean {
  const [r, g, b] = parseHexChannels(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.5;
}

export function resolveUiFontFamilyStack(preferences: UiAppearancePreferences): string | null {
  if (preferences.fontFamilyPreset === "system") {
    return null;
  }
  if (preferences.fontFamilyPreset === "custom") {
    return sanitizeFontFamily(preferences.fontFamilyCustom) || null;
  }
  return FONT_FAMILY_STACKS[preferences.fontFamilyPreset];
}

export function applyUiAppearance(preferences: UiAppearancePreferences): void {
  const rootStyle = typeof document === "undefined" ? undefined : document.documentElement?.style;
  if (!rootStyle?.setProperty) {
    return;
  }

  for (const variable of BACKGROUND_VARIABLES) {
    rootStyle.removeProperty(variable);
  }
  for (const variable of FOREGROUND_VARIABLES) {
    rootStyle.removeProperty(variable);
  }
  for (const variable of FONT_VARIABLES) {
    rootStyle.removeProperty(variable);
  }

  const backgroundColor = normalizeHexColor(preferences.backgroundColor);
  if (backgroundColor) {
    const light = isLightColor(backgroundColor);
    // 浅色主题卡片接近白色、侧栏略深；深色主题卡片、面板逐级提亮，保持原主题的层次关系。
    const raised = mixHexColor(backgroundColor, "#ffffff", light ? 1 : 0.09);
    const elevated = mixHexColor(
      backgroundColor,
      light ? "#000000" : "#ffffff",
      light ? 0.04 : 0.06,
    );
    const sidebar = light ? mixHexColor(backgroundColor, "#000000", 0.03) : backgroundColor;
    rootStyle.setProperty("--color-background", backgroundColor);
    rootStyle.setProperty(
      "--color-background-alt",
      `color-mix(in oklab, ${backgroundColor} 70%, transparent)`,
    );
    rootStyle.setProperty("--color-background-win-alt", elevated);
    rootStyle.setProperty("--color-panel", raised);
    rootStyle.setProperty("--color-sidebar", sidebar);
    rootStyle.setProperty("--color-header", raised);
    rootStyle.setProperty("--color-card", raised);
    rootStyle.setProperty("--color-popover", raised);
    rootStyle.setProperty("--color-popover-header", elevated);
    rootStyle.setProperty("--color-menu", raised);
    rootStyle.setProperty("--color-menu-hover", elevated);
    rootStyle.setProperty("--color-input", raised);
    rootStyle.setProperty("--color-input-focused", raised);
    rootStyle.setProperty("--color-terminal-bg", backgroundColor);
  }

  const foregroundColor = normalizeHexColor(preferences.foregroundColor);
  if (foregroundColor) {
    rootStyle.setProperty("--color-foreground", foregroundColor);
    rootStyle.setProperty(
      "--color-foreground-subtle",
      `color-mix(in oklab, ${foregroundColor} 70%, transparent)`,
    );
    rootStyle.setProperty(
      "--color-foreground-subtlest",
      `color-mix(in oklab, ${foregroundColor} 40%, transparent)`,
    );
    rootStyle.setProperty("--color-terminal-fg", foregroundColor);
  }

  const fontStack = resolveUiFontFamilyStack(preferences);
  if (fontStack) {
    for (const variable of FONT_VARIABLES) {
      rootStyle.setProperty(variable, fontStack);
    }
  }
}
