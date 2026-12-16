# Project and global default model assignments

## Rules

- The **global default model** remains the personal provider config's `defaultModelSelection` (existing single source of truth).
- Each project/workspace can have an explicit **project default model** stored in host `AppSettings.projectModelAssignments` as `Record<workspaceKey, ModelSelection>`, where `workspaceKey = workspaceIdentity?.trim() || workspacePath`. This key rule matches workspace identity usage across the app and keeps remote identity distinct from local path.
- `ModelSelection` includes `providerId`, `modelId`, and optional `options.reasoningLevel`.

## Precedence for new task drafts

1. Explicit project default (when resolved and selectable against the target host's provider registry).
2. Per-project composer Recent (existing implicit last-used model/mode).
3. Global default model.
4. Provider registry fallback (including the fork's OpenRouter preference when configured).

Existing sessions and existing drafts keep their own model selection. Selecting a model in the composer does not overwrite a project or global default unless the user explicitly chooses the corresponding menu action.

## Invalid or unavailable assignments

- If a saved project assignment cannot be resolved/selected (retired provider/model, missing reasoning level, account connection unavailable), the view falls back to Recent/global default and exposes `projectDefaultIssue`.
- The composer model menu shows `composer-project-default-unavailable` with “Project default model is unavailable; using a fallback.” The user can overwrite it with the current model or clear it.
- When the project assignment is active, the menu shows `composer-project-default-active`.
- Clearing a project assignment removes only that workspace key; clearing the global default clears `defaultModelSelection`.

## UI

The composer model menu provider footer (`V4ComposerToolbar` + `ModelConfigSelect`) exposes:

- **Set as project default** / **Clear project default**
- **Set as global default** / **Clear global default**
- Success/failure toasts localized across all 10 locales.

Composer model selection renders inside a `Popover`, not a Radix `DropdownMenu`. Default-model actions and the project-default notice therefore render only in `ComposerModelMenu`'s provider footer as plain buttons; the model popover must not render Radix `DropdownMenuItem`/`DropdownMenuSeparator`, which would throw `` `MenuItem` must be used within `Menu` `` and trip the composer error boundary. The `DropdownMenu` footer action list remains exclusive to non-composer selectors.

Settings persistence goes through `settingService.update({ projectModelAssignments })`; model selection reads resolve the assignment for the requested workspace context and pass it to `ModelSelectionFacade.getView`. The service exposes `setProjectDefaultSelection` and `setGlobalDefaultSelection` for atomic UI writes.

## Tests

- `packages/provider/tests/model-selection-config.test.ts`: valid project assignment outranks global default; invalid assignment reports `projectDefaultIssue` and falls back.
- `packages/services/test/modelSelectionProjectAssignments.test.ts`: service resolves workspace keys, saves project/global defaults, and AppSettings schema validates `projectModelAssignments`.
- `packages/desktop/test/e2e/conversation-session/composer/conversation-session-v4-composer-toolbar.test.ts`: opens the composer model menu with default-model actions present, asserts no composer error boundary, and checks the actions render in the provider panel rather than the model popover.
