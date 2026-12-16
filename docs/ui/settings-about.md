# Settings · About

## Purpose

The `About` settings tab (`settingsSection = "about"`, under `Data and statistics`) is the single place to see the installed app version, reach the upstream and fork GitHub projects, and copy an LLM-ready contribution prompt.

## Content

- **Version**: displays `v{ZCODE_VERSION}` (matching the package/AppImage version) in a `SettingsGroupCard` row (`data-testid="settings-app-version"`).
- **Repositories and release notes**:
  - Original ZCode (z.ai): repository `https://github.com/zai-org/ZCode`, releases `https://github.com/zai-org/ZCode/releases`.
  - Open Z Code (this fork): repository `https://github.com/Standardvibeware/open_z`, releases `https://github.com/Standardvibeware/open_z/releases`. It is an independent community fork and is not affiliated with, endorsed by, or sponsored by z.ai or the upstream ZCode project. Links open in the system browser via `IPlatformService.openExternal`.
  - Each row has `Repository` and `Release notes` buttons.
- **How to contribute**:
  - A copyable prompt instructs a coding LLM to clone the fork, read `FORK.md`, `AGENTS.md`, and relevant docs, reproduce the issue, then draft a GitHub issue or prepare a minimal fix with regression tests and a pull request while following verification/pre-push rules.
  - Buttons open the fork's issues list, new-issue form, and pull requests page via `openExternal`.
  - Copy uses `navigator.clipboard.writeText` with success/failure toast feedback (`settings.about.contributing.copied` / `copyFailed`).

## Navigation and search

- Added to `settingsPageConfig.ts` as section id `about` (`Info` icon, group `dataAndStats`, title `settings.about.title`).
- `settingsNavigation.ts` recognizes `about` as a valid settings section id.
- `settingsSearchIndex.ts` maps `settings.version` and the About rows to section `about`; searching `About`, `Version`, `ZCode`, or `contribute` finds them.
- i18n keys are present in all 10 locales under `settings.about.*`; the version row reuses `settings.version` / `settings.versionDescription`.

## Tests

- Product identity/version: `settings-app-version` remains the test id for the version value.
- About external links and prompt copy are covered by component behavior and `data-testid` attributes (`settings-about-original-repository`, `settings-about-original-releases`, `settings-about-open-z-repository`, `settings-about-open-z-releases`, `settings-about-copy-prompt`, `settings-about-open-issues`, `settings-about-new-issue`, `settings-about-pull-requests`).
