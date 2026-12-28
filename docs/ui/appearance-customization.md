# 外观自定义（背景色、文字颜色、字体）

设置 → 外观 → 界面设置中提供背景色、字体颜色、界面字体和界面字号四项外观自定义。

## 行为

- **背景色**：自定义应用背景色，同时作用于主背景、侧栏、面板、卡片、弹层、输入框和终端背景等由 `--color-background*` 派生的表面；未设置时跟随当前主题。提供原生颜色选择器与「恢复默认」按钮，恢复默认清除覆盖并回到主题色。
- **字体颜色**：自定义文字颜色，同时作用于 `--color-foreground` 及其 `subtle` / `subtlest` 透明度派生色和终端文字；未设置时跟随当前主题。同样提供颜色选择器与「恢复默认」。
- **界面字体**：下拉选择系统默认、无衬线、衬线、等宽或自定义；选择自定义时显示 CSS `font-family` 输入框。自定义值会剥离 `; { } < > \` 等可能破坏 CSS 的字符并限制长度；输入为空时回退系统默认。系统默认不写覆盖变量，保持主题与语言既有字体栈（含日文字体配对规则）。
- **界面字号**：沿用既有 `uiFontSizePx`，只改 `--ui-font-size` token 基准值，不改变根 rem、图标和布局尺寸。

颜色按 `#rgb` / `#rrggbb` 归一化为小写 `#rrggbb`；无效值或存储损坏时回落默认（不覆盖）。字体与颜色覆盖通过根元素内联 CSS 变量生效，主题切换不丢失覆盖，重置后移除内联变量。

## 状态与跨窗口

```text
控件 → 本机 UI Store（单一状态 uiAppearance / uiFontSizePx）
        ├→ 本机 localStorage（zcode-ui-appearance / zcode-ui-font-size-px）
        ├→ 根元素内联 CSS 变量（applyUiAppearance / applyUiFontSizePx）
        └→ state: 广播 → 本机其他窗口 Store（applyingBroadcast 防回环）
重载 → 读取同一本机偏好 → 重新应用 CSS 变量
```

只属于本机渲染偏好，不写 Host 设置、不同步账号、不通过远控协议投递。设置搜索索引包含 `settings.backgroundColor`、`settings.foregroundColor`、`settings.uiFontFamily`，与界面行使用相同 key。

## 验收

- 设置背景色/字体颜色后根元素内联变量即时变化，计算样式随之变化；重载保留；恢复默认后移除覆盖并回到主题色。
- 界面字体各预设与自定义值即时改变 `--font-sans` / `--default-font-family`；非法自定义字符不会进入 CSS。
- 界面字号调整即时生效。
- 本机另一个窗口通过广播同步且不重复广播。
- 浅色/深色主题、中文/英文、窄布局下可操作，不出现横向溢出。
- 浏览器验收用例 `packages/ui/test/browser/manual-review/pending/appearance-customization.test.mjs`。
