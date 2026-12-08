# CLAUDE.md

Guidance for Claude (and other AI assistants) working in this repository.

## Project overview

**Missing Hours** is an Electron desktop app for **automatic activity tracking**. It records which
applications/windows are used and detects inactivity, then aggregates this into a per-day timeline.
It is **local-first and privacy-first**: all data stays on the user's machine, nothing is sent to a
server.

## ⚠️ Critical: data correctness is the product

Missing Hours visualizes how people spend time at their PC so they can do **time tracking and create
invoices** from it. Tracked, aggregated, and visualized data therefore feeds **real billing** —
mistakes have real financial consequences.

Because of this, treat the tracking → aggregation → visualization pipeline as the most sensitive
part of the codebase:

- **Be extremely careful** with any change to watchers, `HeartbeatManager`, `ActivityStore`,
  `AggregationManager`, `TimelineGenerator`, or the timeline rendering.
- **It is test-driven for a reason.** Never change aggregation behavior without updating/extending
  the tests (`src/store/ActivityStore.test.ts`, `src/store/TimelineGenerator.test.ts`) and confirming
  they pass. Prefer adding a failing test first.
- **Don't guess the rules** — the exact aggregation/priority/merging rules are specified in
  `docs/Engineering Design Dokument.md` and `docs/User Requirements.md`. Read them before touching
  this logic.
- When in doubt about correctness, surface the uncertainty instead of shipping a plausible-looking change.

## Documentation map (authoritative sources)

These docs are the **source of truth** for behavior, architecture, and process. Read the relevant
one before making related changes, and **keep it in sync** when behavior changes.

| For… | Read |
| --- | --- |
| Architecture, data model, aggregation/priority/merge rules | `docs/Engineering Design Dokument.md` |
| What the app *must* do (user-facing requirements) | `docs/User Requirements.md` |
| Setup, mock data, builds, icons, Store and README images | `docs/DEVELOPMENT.md` |
| Stable release process | `docs/RELEASE-PROZESS.md` |
| Beta release process | `docs/BETA-RELEASE-PROZESS.md` |
| Microsoft Store package (MSIX), Partner Center steps (incl. updating Store listings via import), Store-specific behavior | `docs/MICROSOFT-STORE.md` |
| Mac App Store and signed Mac download: sandbox analysis, permissions, App Review rules, implementation status, open tests | `docs/MAC-APP-STORE.md` |
| How testers try the two Mac test builds (sandbox and normal) on a real Mac | `docs/MAC-TEST-ANLEITUNG.md` |
| Onboarding design (Claude Design canvas, not Figma): screens O1-O4, M1-M3, M1b, prototype, tokens | `docs/design/onboarding/` |
| Privacy policy (linked from the Store listing; keep in sync with what is recorded) | `PRIVACY.md` |
| Contribution rules, security reporting, code of conduct, issue and PR templates, CI on pull requests | `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `.github/` |
| Marketing: positioning, target groups, messaging, what may and may not be claimed (basis for website, Store texts, README) | `docs/MARKETING-STRATEGIE.md` |
| UI: Figma node/variable → file/class/token mapping, Figma update checklist | `docs/design/figma-map.md` |
| UI texts, languages, date/time/duration formats (see "Multilingual" below) | `docs/Engineering Design Dokument.md` §2.5.3 |

## Architecture at a glance

```
OS events → Watcher → Heartbeat (every 30s) → ActivityStore → Aggregation (5/10/15 min) → IPC → Renderer (React)
```

Main process / renderer process architecture connected via Electron IPC.

| Module | Responsibility |
| --- | --- |
| `src/main/main.ts` | App entry: windows, IPC handlers, auto-update, auto-launch, app-icon resolution; wires up store + heartbeat manager. In the Microsoft Store build auto-update and auto-launch are off (Store updates, package startup task); the Mac App Store build has no own updater and uses login items (variants in `variant.ts`, autostart in `autoLaunch.ts`) |
| `src/main/appIcon.ts` | Reads an app's icon from its Windows executable (`app.getFileIcon` cannot load PNG icon frames in the Chromium sandbox and returns the generic icon) and derives its brand color; no icon or no brand color falls back to the default event style (`--event-default`) |
| `src/store/ActivityStore.ts` | Core: stores/persists heartbeats, triggers aggregation, cleanup, settings; `markSuspend` remembers a system sleep for the absence rule |
| `src/store/HeartbeatManager.ts` | Emits a heartbeat at :15 and :45 each minute (every 30s), collects data from watchers, supports pause/resume |
| `src/store/AggregationManager.ts` / `TimelineGenerator.ts` | Aggregate heartbeats into fixed-boundary timeline blocks; merge consecutive identical blocks; compute the day summary |
| `src/watchers/ActiveWindowWatcher.ts` | Current active window/app (via `active-win`) |
| `src/watchers/InactivityWatcher.ts` | `active` / `may_be_inactive` / `inactive` based on input since last heartbeats |
| `src/store/AbsenceBackfill.ts` | Rule 7: on an `inactive` heartbeat, `backfillAbsence` walks back across days and converts `may_be_inactive` to `inactive` until the last `active` heartbeat or a gap > `MAX_HEARTBEAT_GAP_MS` (app not running / PC asleep); also `findLastActiveTimestamp`, `ABSENCE_THRESHOLD_MS` |
| `src/store/DataRetention.ts` | Automatic deletion of older days (settings: on/off, 1 to 999 days, default on with 30): `datesToDelete` keeps the last N calendar days, today included; `ActivityStore.cleanupOldData` applies it at start and on a day change (once per calendar day), `previewDataRetention` / `setDataRetention` back the question before deleting in `settings/DataRetentionRow` |
| `src/store/Onboarding.ts` | Pure onboarding rules: `migrateExistingUser` (existing users skip it), `resolveStart` (which screen at start), `introAction` (after O4: record or go to the permission), `autostartStep` (O4 asks, or only a hint in the Microsoft Store package), `mayRecord` (nothing is recorded before the onboarding is completed and, on macOS, the screen permission is granted) |
| `src/store/ScreenPermissionMonitor.ts` | macOS: 3 heartbeats in a row with "screen recording missing" (~90 s) block recording until the helper reports normally again; the caller shows M1b |
| `src/main/onboardingIpc.ts` | Onboarding decision at start, IPC channels of the onboarding screens, `--onboarding=<screen>` preview (only with `--mock-data`) |
| `src/main/screenPermission.ts` | macOS Screen Recording permission: query, request (via `desktopCapturer`, no image), open System Settings, relaunch |
| `src/main/windowMode.ts` | Fixed onboarding window (380 × 478) versus the normal window (437 × 549, min 387 × 360) |
| `src/main/startupTask.ts` | Microsoft Store package: reads whether the package's startup task is on (registry), for the autostart sentence in the settings |
| `src/main/variant.ts` / `autoLaunch.ts` | Build variant (Microsoft Store, Mac App Store, download) and autostart (login items on macOS, `auto-launch` on Windows) |
| `src/main/smokeTest.ts` | `--smoke-test`: self-test of a packaged Mac build on CI (temp userData, no window, nothing recorded) |
| `scripts/mac-adhoc-sign.mjs` / `scripts/mac-after-pack.cjs` / `.github/workflows/mac-test-build.yml` | Ad-hoc signature (also of the Mac download ZIPs in every release, via the electron-builder `afterPack` hook) and CI test builds of both Mac variants (sandbox and normal, arm64 and x64) for testers, until there is an Apple account |
| `src/store/UserDataMigration.ts` | The app was called Workmory before: on start, `migrateLegacyUserData` copies `settings.json` and the activity store from the old `Workmory` userData folder once, never overwriting; on failure `main.ts` keeps using the old folder |
| `src/store/ActivityPersistence.ts` | JSON persistence in `app.getPath('userData')`, written atomically via `writeFileAtomic.ts` (temp file, flush, rename) |
| `src/store/ActivityIpc.ts` | IPC bridge between store and renderer; tells the renderer about new data via `activity-data-updated` |
| `src/i18n/` | i18next setup (`index.js`); UI language from the Windows display languages and the format locale with the system region (`languages.js`; `--lang=<locale>` overrides both); date/time patterns (`formats.js`); durations (`duration.js`); `locales.test.js` checks every language for completeness |
| `src/locales/` | One JSON file per UI language (12); `en.json` is the reference. See "Multilingual" |
| `src/components/{ui,window,toolbar,timeline,footer,settings}/`, `src/renderer/` | React UI (title bar, toolbar, timeline, footer, settings view), one folder per area; Figma node id in each file header |
| `src/components/onboarding/` | Onboarding screens (O1-O3, O4 autostart in `AutostartStep.js`, M1-M3, M1b); from the Claude Design canvas in `docs/design/onboarding/`, not from Figma |

**Aggregation rules are subtle** (fixed time boundaries, "at least half the interval must have
heartbeats", type priority `inactive > appWindow`, merging of consecutive identical blocks). The
full spec is in `docs/Engineering Design Dokument.md` §2.2 — Teams meeting tracking is no longer a
pursued feature; its remnants are listed in §2.4.3. Do not reinvent the rules from the code.

## Tech stack & project layout

- **Electron** + **TypeScript** for the backend/main side.
- **React** in the renderer, written as **plain JavaScript** (`src/components/<area>/*.js` — `footer/`, `settings/`, `timeline/`, `toolbar/`, `ui/`, `window/` — plus `src/components/App.js` and `src/renderer/*.js`)
  — no TypeScript, no router, no third-party UI library.
- **Plain CSS**, organized after the Figma file (see `docs/design/figma-map.md`): `src/styles/tokens.css`
  holds the Figma variables 1:1 (light in `:root`, dark via `prefers-color-scheme`), `typography.css` the
  Figma text styles, `base.css` the reset and the bundled Inter font (`@fontsource/inter`, no CDN).
  Component CSS lives next to each component, uses only `var(--…)` tokens plus named constants with
  Figma node id, and uses the class prefix `wm-<component>`. All designer-editable, no CSS framework.
- **i18next** / **react-i18next** for every UI text, 12 languages (see "Multilingual").
- **Webpack** bundles the renderer; **tsc** compiles the main/store/watchers TypeScript to `dist/`.
- **Jest** (ts-jest) for tests.

> Note: the design doc describes the renderer as "typed React"; in reality the renderer is plain JS.
> This file reflects the actual state — backend is TS, renderer is JS.

```
src/
  main/        # Electron main process (TypeScript)
  store/       # ActivityStore, aggregation, persistence, IPC, settings (TypeScript, tested)
  watchers/    # Active-window / inactivity watchers (TypeScript)
  components/  # React components (plain JS) + per-component CSS, by area: ui/ window/ toolbar/ timeline/ footer/ settings/ onboarding/ (+ App.js shell)
  renderer/    # Renderer entry (index.html / index.js)
  i18n/        # i18next setup, language detection, date/time/duration formats, completeness tests
  locales/     # One JSON file per UI language (12)
  styles/      # tokens.css (Figma variables), typography.css (text styles), base.css (reset, Inter)
  assets/      # icons/ holds the SVGs from Figma (the app icon lives in resources/)
resources/     # electron-builder build resources: app icons, Store tiles and the Partner Center tile icon (generated by `npm run icons`), appx extensions
store/         # Store listing per language (listing/), demo day, motifs and template of the Store images (Microsoft and Mac) and Partner Center import CSV (`npm run store-screenshots`)
docs/          # Authoritative design, requirements, and release docs (design/figma-map.md maps Figma to code)
scripts/       # Mock-data generation, screenshots (lib/ shared by both screenshot scripts), release/beta automation
```

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Compile TS + watch webpack + launch Electron |
| `npm run dev:mock` | Run with sample data from `public/mock-data.json` (no real tracking, no saving) |
| `npm test` | Generate mock data, then run Jest |
| `npm run test:watch` | Jest in watch mode |
| `npm run build` | `npm test` → `tsc` → webpack (build gate) |
| `npm run dist:win` / `dist:mac` | Build platform installers |
| `npm run dist:mac-test` | Unsigned test builds of both Mac variants (sandbox and normal, arm64 and x64) after `npm run build`; CI then signs them ad hoc (`scripts/mac-adhoc-sign.mjs`), see `docs/MAC-APP-STORE.md` |
| `npm run dist:store` | Build the Microsoft Store package (MSIX/AppX) |
| `npm run screenshots` | Build, then screenshot the app with sample data in every language and fail on cut-off, wrapping or covered texts (`node scripts/screenshots.js de ja` for some languages; needs a build) |
| `npm run store-screenshots` | Build, then make the 5 Store images per language for the Microsoft Store (3840 × 2160, `store-screenshots/microsoft/`, with `listing.md`) and the Mac App Store (2880 × 1800, `store-screenshots/mac/`) from the real app with the demo day (design: Claude Design canvas "Missing Hours Store-Bilder", motifs in `store/motifs.js`), plus the folders for "Import listings" in Partner Center (CSV + 1920 × 1080 images, 4 languages each; `store/partner-center.js`); fails on cut-off texts or titles (`node scripts/store-screenshots.js de` for some languages; needs a build and the demo day's programs installed). Updating the Store listings: `docs/MICROSOFT-STORE.md` "Store-Einträge per Import aktualisieren" — the human picks each folder in Partner Center's file dialog, an agent can't |
| `npm run icons` | Regenerate all app icons (`.ico`, `.icns`, `.png`, Store tiles, Partner Center tile icon) from the master SVGs in `resources/icon-source/` |
| `npm run release` | Stable release (version, changelog, tag, push → GitHub Actions) |
| `npm run release:beta` | Beta pre-release from a `beta` branch |

Mock data exists **only** for development/testing via the `--mock-data` flag. See `docs/DEVELOPMENT.md` §"Using Mock Data".

## Conventions & invariants

**Privacy / data invariants (do not violate):**
- **Local-only.** Never add network transmission of tracked data. No telemetry, no external servers.
- **No mock/fake/stub data in dev or prod paths.** Mocking is for tests only (and the explicit
  `--mock-data` flag). Never inject fake data into code that affects real tracking.
- Never overwrite a `.env` file without asking first.

**Coding preferences:**
- Prefer simple solutions; avoid duplication — check for existing similar code first.
- Account for the three environments: dev, test, prod.
- Only make changes that are requested or clearly understood and related to the request.
- When fixing a bug, exhaust the existing pattern before introducing a new one; if you do replace it,
  remove the old implementation so there's no duplicate logic.
- Keep files small — refactor when a file grows past ~200–300 lines.
- Keep the codebase clean and organized; avoid one-off throwaway scripts in files.

**Commits & releases:**
- Use **Conventional Commits** (`feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`, …).
  `standard-version` generates the changelog from them, so the prefix matters.
- Don't run a release (`npm run release` / `release:beta`) unless explicitly asked — it tags and
  pushes. Follow `docs/RELEASE-PROZESS.md` / `docs/BETA-RELEASE-PROZESS.md`.

## Multilingual (mandatory for every change)

Missing Hours ships in the Microsoft Store in 12 languages: `en` (reference and fallback), `de`, `fr`,
`es`, `it`, `pt-BR`, `nl`, `pl`, `ja`, `ko`, `zh-Hans`, `zh-Hant`. The UI follows the Windows display
language. **Every change and every new feature must work in all of them** — a feature is not done while
one language is missing, wrong, or breaks the layout.

- **No visible text without `t()`.** This includes `title`, `aria-label`, placeholders, error messages and
  empty states. Only the product name and user data (window titles, app names) are not translated.
- **Every new or changed key goes into all 12 files in `src/locales/` in the same commit.** Write real
  translations (natural UI wording, Microsoft's terms for Windows UI, the language's own quotation marks),
  never English placeholders. `src/i18n/locales.test.js` fails on missing keys, extra keys, empty texts or
  differing `{{placeholders}}`.
- **Dates, times and durations only through the i18n helpers:** `timeFormats.*` keys (one Intl pattern each in
  `src/i18n/formats.js`, with the UI language plus the system region, so 12h/24h follows the region) and
  `formatDuration` from `src/i18n/duration.js`. Never build them with string concatenation or a hardcoded
  locale. Durations stay compact (German and English `1h 15m`).
- **Layout must hold every language.** After any UI change run `npm run screenshots`: it starts the app with
  sample data in every language (in its typical region, e.g. `en-US` with a 12-hour clock), saves screenshots
  to `screenshots/<lang>/` and fails on texts that are cut off, wrap, or are covered. It covers today, a past
  day (tracking and paused), the open zoom choice, the longest date and long footer values, and the settings
  (normal and Store package); a new view or state needs its own shot in `scripts/screenshots.js`. Look at the images
  too, at least for `de`, `pl` (long words), `ja` and `zh-Hant` (CJK). Shorten the translation before you
  change the design; a design change goes through Figma (`docs/design/figma-map.md`).
- **Adding a language:** a new `src/locales/<code>.json`, the import in `src/locales/index.js`, the code in
  `SUPPORTED_LANGUAGES` and `APPX_LANGUAGES` (`src/i18n/languages.js`), the package language in
  `package.json` `build.appx.languages`, and its Store listing `store/listing/<code>.json` (Store texts, image
  headlines, demo-day window titles; `store/listing/listing.test.js` checks it). Right-to-left
  languages need layout work first.
- Rules and background: `docs/Engineering Design Dokument.md` §2.5.3.

## Branches (read this before starting new work)

```
feature branch --merge--> beta/v0.0.2 --tag--> published beta --fast-forward--> main
```

`main` always holds the latest published release (beta or stable), so it is the place to start from.
The first stable release was `1.0.0`; a stable release publishes the state of the latest beta
(steps in `docs/RELEASE-PROZESS.md`).

**Starting new work:**
- Create one branch per topic from the current `origin/main`, named `<type>/<short-topic>`
  (`feat/`, `fix/`, `refactor/`, `docs/`, `chore/`):
  `git fetch origin && git switch -c fix/my-topic origin/main`
- In a worktree the app already created, check the base with
  `git merge-base --is-ancestor origin/main HEAD`. If that fails, run `git merge origin/main` before
  making changes.
- Never commit directly to `main` or the beta branch.

**Leave these to the release step:** the version in `package.json`, `CHANGELOG.md`, tags, and merging
into the beta branch or `main`. They happen only when the user asks for a release.

**Before handing a branch over for release:** if `origin/main` has moved, merge it into the branch and
resolve conflicts there, while the context is still available. Then confirm `npm test` is green.

**Release management** (full steps in `docs/BETA-RELEASE-PROZESS.md`): merge the feature branch into the
current beta branch (`beta/v0.0.2`), run `npm run release:beta` there, verify the published release, then
fast-forward `main` to the beta branch. Release fixes are the only commits made directly on the beta branch.

## Working with Claude (recommended workflow)

These are recommendations, not hard gates — scale them to the size of the change.

- **Bigger or fuzzy features:** use the `brainstorming` skill to pin down the design before coding,
  especially anything touching tracking/aggregation/timeline (see the data-correctness section above).
- **Multi-step work:** use `writing-plans` to lay out an implementation plan first.
- **Specs and plans** from these skills (`docs/superpowers/`) are working files: they may live on the feature
  branch while it is worked on, but remove them before it is merged and move lasting rules into the docs above.
- **Before a release or when wrapping up a change:** use `verify` to actually run the app and
  confirm behavior, and `code-review` on the diff.
- **Touching the aggregation pipeline:** write/adjust tests first, then change code, then confirm the
  full `npm test` suite is green before considering it done.
- **Any UI text or layout change:** this one is not optional — translate into all 12 languages, keep
  `npm test` green and run `npm run screenshots` (see "Multilingual"). Plans and design docs list the
  new texts and the languages to check.
