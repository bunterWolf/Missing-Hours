# Changelog

All notable changes to this project will be documented in this file. See [standard-version](https://github.com/conventional-changelog/standard-version) for commit guidelines.

## [1.4.0](https://github.com/bunterWolf/Missing-Hours/compare/v1.4.0-beta.0...v1.4.0) (2026-12-03)

## [1.4.0-beta.0](https://github.com/bunterWolf/Missing-Hours/compare/v1.3.1...v1.4.0-beta.0) (2026-12-02)


### Features

* new onboarding with autostart step O4 per distribution channel ([a4cba70](https://github.com/bunterWolf/Missing-Hours/commit/a4cba706ce261f1636db38d01f9fc9d8697f002e))
* select timeline blocks and show their total duration ([c56d724](https://github.com/bunterWolf/Missing-Hours/commit/c56d72428fa56d5dc4f694394519bf66d35d83a6))
* settings per build and automatic deletion of older data ([cbab0dc](https://github.com/bunterWolf/Missing-Hours/commit/cbab0dc7a98057be60ce6e21047e6f7b51d482fd))


### Bug Fixes

* Escape in the day field keeps the saved value ([4df8710](https://github.com/bunterWolf/Missing-Hours/commit/4df8710556599106d9c9c1b5e0d5f848ebbb35ad))
* O3 names the Mac on macOS ([2fb9bd9](https://github.com/bunterWolf/Missing-Hours/commit/2fb9bd96db439df00505679649c320e29614d2a8))
* save the activity data and settings atomically ([e816bc3](https://github.com/bunterWolf/Missing-Hours/commit/e816bc3e911d8b003a43fc250ff0e108637eb678))
* shorter title for the automatic deletion in es, fr, it and pt-BR ([56baa4c](https://github.com/bunterWolf/Missing-Hours/commit/56baa4c67cb3ea455487414ef04bea081f256bd2))


### Maintenance

* license Missing Hours under GPL-3.0 ([97e5332](https://github.com/bunterWolf/Missing-Hours/commit/97e53323dc020f809b7c63c769a7e47d82d1ecc7))


### Tests

* simulate the failing settings write on the atomic temp file ([b752066](https://github.com/bunterWolf/Missing-Hours/commit/b75206665247ab8989c067b1adc54838c604ea46))


### Documentation

* drop outdated license note from Mac App Store doc ([3aaa2c9](https://github.com/bunterWolf/Missing-Hours/commit/3aaa2c9112fe646960267a24d0acb82cfdcfe221))
* drop the download badge, it counts the update checks ([1cd839b](https://github.com/bunterWolf/Missing-Hours/commit/1cd839b6953178700059c52bb7a7b45245e0801b))
* marketing-friendly README with screenshots, Store badge and download table ([5942597](https://github.com/bunterWolf/Missing-Hours/commit/5942597df75dadfb0184a51b053d1083064e265c))
* README images with the real program icons ([31cb01d](https://github.com/bunterWolf/Missing-Hours/commit/31cb01db2508681bf7d92e19025eca05bd579a12))

### [1.3.1](https://github.com/bunterWolf/Missing-Hours/compare/v1.3.1-beta.0...v1.3.1) (2026-11-30)

### [1.3.1-beta.0](https://github.com/bunterWolf/Missing-Hours/compare/v1.3.0...v1.3.1-beta.0) (2026-11-30)


### Bug Fixes

* sign the Mac download ZIPs ad hoc so they start on Apple silicon ([8f3c38f](https://github.com/bunterWolf/Missing-Hours/commit/8f3c38f8dcc7f78110aa1d8456b3865966bc9817))

## [1.3.0](https://github.com/bunterWolf/Missing-Hours/compare/v1.2.0...v1.3.0) (2026-11-30)


### Features

* Mac App Store variant without own updates, login items on macOS, no Google Fonts ([ae50a3c](https://github.com/bunterWolf/Missing-Hours/commit/ae50a3c7bf2b0185aaef3955f8d2b1aec45c2692))
* onboarding screens in all 12 languages ([49688b8](https://github.com/bunterWolf/Missing-Hours/commit/49688b86f3fdef958a19fce2215672f6620543ff))
* start recording only after the onboarding, screen permission flow in the main process ([2301128](https://github.com/bunterWolf/Missing-Hours/commit/2301128c3f23891adf13531d5e29e8bc693dc448))
* stop recording when macOS takes the screen permission away ([a4358f3](https://github.com/bunterWolf/Missing-Hours/commit/a4358f380e4edeea50b81e0d130f1c204bc9fc65))
* store the onboarding state and decide who sees it ([4811cdc](https://github.com/bunterWolf/Missing-Hours/commit/4811cdc5c0aab4b8201e971f287b3086e79846aa))


### Bug Fixes

* load active-win's macOS part directly and skip the Accessibility check ([dde4472](https://github.com/bunterWolf/Missing-Hours/commit/dde447213866c4dcc69a9fc64dc54e8d0b5e21a3))
* load Inter only from the app, no Google Fonts request at start ([315dffe](https://github.com/bunterWolf/Missing-Hours/commit/315dffe1a893df0ad8bdad39c7db8729b29434bb))
* onboarding start writes once and only on change, empty activity file is no data, M2 poll needs a change, window bounds restored, init failure leaves onboarding size ([9d52363](https://github.com/bunterWolf/Missing-Hours/commit/9d5236363aca8bde6da6511141f1b66bce7f4a54))
* one SettingsManager for the onboarding, start-tracking reports a failed start, full screen before the fixed size ([44d9dc7](https://github.com/bunterWolf/Missing-Hours/commit/44d9dc7a3f7211b7e083f19313839fef83599ee9))
* sign the deepest Mach-O files first in the ad-hoc signature (unsigned x64 Electron) ([5e95042](https://github.com/bunterWolf/Missing-Hours/commit/5e950422021b20ca501e1c519f865ded69c1fa3b))
* title bar while the onboarding state loads, dark --guide contrast, named CSS constants in the onboarding ([5a95887](https://github.com/bunterWolf/Missing-Hours/commit/5a958870da98d0bf2d3da2b21940a9ea377483d4))


### Tests

* screenshots and layout check for the onboarding ([997f920](https://github.com/bunterWolf/Missing-Hours/commit/997f920ac68111dd664ef97a0b17f4aa619d5f2a))


### Documentation

* analyse the App Sandbox for a Mac App Store version ([cc6fc06](https://github.com/bunterWolf/Missing-Hours/commit/cc6fc06d404ff95ca5c858efdc79f908c62660e7))
* design for the Mac App Store version and the onboarding ([58bd441](https://github.com/bunterWolf/Missing-Hours/commit/58bd441168911af4919b8de39702997e5e8557a6))
* implementation plan for the Mac App Store version and the onboarding ([c11309e](https://github.com/bunterWolf/Missing-Hours/commit/c11309e6dfabaad648fa47164f1a4260a48d252b))
* Mac App Store variant, onboarding and screen permission ([74db8b7](https://github.com/bunterWolf/Missing-Hours/commit/74db8b7046823880552cd8723bb73f3c2a021546))
* Mac test guide checks, PRIVACY wording, entitlement and login item notes ([1f7fad1](https://github.com/bunterWolf/Missing-Hours/commit/1f7fad1e7002f7a7e11a70b21dd5d77550e63b32))
* record the Mac sandbox probe results ([d72d54e](https://github.com/bunterWolf/Missing-Hours/commit/d72d54e6dd1806e50e686f38c2c602b4d15d6548))

## [1.2.0](https://github.com/bunterWolf/Missing-Hours/compare/v1.2.0-beta.1...v1.2.0) (2026-11-25)


### Features

* new app icon from the icon handoff (Y7.17) ([8b06f17](https://github.com/bunterWolf/Missing-Hours/commit/8b06f175edeedcc8b181280c28804dc12cc7f377))


### Bug Fixes

* animate the tracking dot's pulse on the compositor ([a891f81](https://github.com/bunterWolf/Missing-Hours/commit/a891f81c62eec264d0939a523c447a1562d28574))
* save the activity store less often, compactly and before sleep or shutdown ([7d09d38](https://github.com/bunterWolf/Missing-Hours/commit/7d09d383fd7bd6bc012460565617757c9daf8566))

## [1.2.0-beta.1](https://github.com/bunterWolf/Missing-Hours/compare/v1.2.0-beta.0...v1.2.0-beta.1) (2026-11-22)


### Maintenance

* **deps:** update Electron to 45.4.1 ([7a1f5f3](https://github.com/bunterWolf/Missing-Hours/commit/7a1f5f37ba1cd7a0358637231eaf410422f0cac6))

## [1.2.0-beta.0](https://github.com/bunterWolf/Missing-Hours/compare/v1.1.0...v1.2.0-beta.0) (2026-11-22)


### Features

* 300 px app tile icon for the Store listing ([3fc468f](https://github.com/bunterWolf/Missing-Hours/commit/3fc468f528a13ee254caf1bd2d4e844ba7a19370))
* generate Microsoft Store screenshots (npm run store-screenshots) ([53c3c87](https://github.com/bunterWolf/Missing-Hours/commit/53c3c871533ab323e4a6f581b3c319635253482c))
* link www.missing-hours.app in the settings, license and marketing docs ([8fb974a](https://github.com/bunterWolf/Missing-Hours/commit/8fb974a55d84cb4827d3a887252ad97af8cb23a3))
* load mock data from a given file (--mock-data-file) ([8516776](https://github.com/bunterWolf/Missing-Hours/commit/8516776bc917d8ca9308a4061e139030d39a1d63))
* Partner Center import folders for the Store listings ([0c517bb](https://github.com/bunterWolf/Missing-Hours/commit/0c517bb509d321cecde120fb5541d87af78a9b44))
* realistic demo day for store screenshots ([4d5c9be](https://github.com/bunterWolf/Missing-Hours/commit/4d5c9bebd8f3db1136bc395ca4cd2f1f1318f8b5))
* store image template and renderer ([98f2649](https://github.com/bunterWolf/Missing-Hours/commit/98f2649efe273f5b6389ae7b3dac3829774be84e))
* store images show the demo day as today ([8a40ddd](https://github.com/bunterWolf/Missing-Hours/commit/8a40ddd94fc727cc64d91b9ffe3d5e954dfa2e45))
* store listing texts as data in all 12 languages ([82aa211](https://github.com/bunterWolf/Missing-Hours/commit/82aa2115d3dfef87047f6bdf5cec4953c12d1be0))


### Bug Fixes

* accurate Store feature text, no 'Yesterday' date and reliable checks in store images ([d97bcfb](https://github.com/bunterWolf/Missing-Hours/commit/d97bcfbfda38ebfa74f7abc4fcb91e19aa120a67))
* balanced headline breaks and phrase breaks for Japanese in store images ([3b56948](https://github.com/bunterWolf/Missing-Hours/commit/3b5694827fe4fce49ec498e33bfd5b65ac00bff2))
* move the view to the new day after midnight and after sleep ([2067fa3](https://github.com/bunterWolf/Missing-Hours/commit/2067fa327fee90c8135d65fab9faf09981d088bc))
* show the project address instead of a placeholder in the settings ([de374a4](https://github.com/bunterWolf/Missing-Hours/commit/de374a4a950246aa117384e8486101a819f8ac5f))


### Refactoring

* share app launching between screenshot scripts ([d1925a4](https://github.com/bunterWolf/Missing-Hours/commit/d1925a40b14a9306057369fb7570c1c46eed766f))


### Documentation

* design and plan for store listing and screenshots ([394ca57](https://github.com/bunterWolf/Missing-Hours/commit/394ca5772ecb49112a53adad7cc4e932c8b28325))
* store listing and screenshot workflow ([694f3b9](https://github.com/bunterWolf/Missing-Hours/commit/694f3b9ae93bf2fb729e462c712618f55cfc9988))
* updating the Store listings via Partner Center import ([1246e2e](https://github.com/bunterWolf/Missing-Hours/commit/1246e2e19d7e9342822a5f14288624726ac21a55))

## [1.1.0](https://github.com/bunterWolf/Missing-Hours/compare/v1.0.0...v1.1.0) (2026-11-18)


### Features

* check the layout in every language with npm run screenshots ([f1845fd](https://github.com/bunterWolf/Missing-Hours/commit/f1845fd5f4d9f3c41099e00c45bcf4ac52bdad44))
* date label without year, short weekday in Portuguese ([ffd9e0a](https://github.com/bunterWolf/Missing-Hours/commit/ffd9e0a4e8b10232359d08ad385ca7fa0940fdfb))
* **i18n:** add fr, es, it, pt-BR, nl, pl, ja, ko, zh-Hans and zh-Hant ([b097f59](https://github.com/bunterWolf/Missing-Hours/commit/b097f59b8b991a82a21e46414865c9a04b43d94e))
* **i18n:** format durations per language ([0d26e97](https://github.com/bunterWolf/Missing-Hours/commit/0d26e97d95ab2a629acbcfa07e1e56267ffe1bb2))
* **i18n:** resolve UI language and format locale from the system ([5f0df6a](https://github.com/bunterWolf/Missing-Hours/commit/5f0df6affc488c1fa253f07693434354b8c27160))
* short month in the date label and a 50px larger window ([4113672](https://github.com/bunterWolf/Missing-Hours/commit/41136726cb113e23573210dd1e3e51cf343be4ec))


### Bug Fixes

* measure ellipsized texts in full in the layout check ([c1ddc62](https://github.com/bunterWolf/Missing-Hours/commit/c1ddc62de4d937575427f1bdf3e844d3c7ebc902))
* one date pattern per language and a layout check of the real toolbar ([26bc972](https://github.com/bunterWolf/Missing-Hours/commit/26bc9725b45fe1055d6fc9549d773156241ac33d))


### Refactoring

* **i18n:** move translations into per-language JSON files ([c4592f3](https://github.com/bunterWolf/Missing-Hours/commit/c4592f37aab0e540f8dceb20ea20000d12ea502f))


### Documentation

* add multilingual support design spec ([23f138f](https://github.com/bunterWolf/Missing-Hours/commit/23f138f0eb6472dc7004b1bedd757a0043ba4bc4))
* add multilingual support implementation plan ([b3d7e14](https://github.com/bunterWolf/Missing-Hours/commit/b3d7e14922c7f562ba0f0bb1a1faa438d8574a1e))
* describe the stable release as it ran for 1.0.0 ([5f9a12c](https://github.com/bunterWolf/Missing-Hours/commit/5f9a12cee9bdfbe9cea7e34b6ea9dfd3dc5d32f3))
* make multilingual support mandatory and add Store texts for all languages ([7a20070](https://github.com/bunterWolf/Missing-Hours/commit/7a200708a670169526f4b8f713315791629a476b))

## [1.0.0](https://github.com/bunterWolf/Missing-Hours/compare/v0.0.2-beta.12...v1.0.0) (2026-11-16)


### Maintenance

* set the Microsoft Store package identity ([6f14347](https://github.com/bunterWolf/Missing-Hours/commit/6f1434741ee638d8e98a7ffe413016dfa4ef132f))

### [0.0.2-beta.12](https://github.com/bunterWolf/Missing-Hours/compare/v0.0.2-beta.11...v0.0.2-beta.12) (2026-11-15)


### Features

* replace the ring app icon with the tick dial icon ([b1084b0](https://github.com/bunterWolf/Missing-Hours/commit/b1084b0329abd4f08b0e4f0d8b29b40805a3f0ce))

### [0.0.2-beta.11](https://github.com/bunterWolf/Missing-Hours/compare/v0.0.2-beta.10...v0.0.2-beta.11) (2026-11-15)


### Features

* remove the storage location setting ([b7394eb](https://github.com/bunterWolf/Missing-Hours/commit/b7394ebb4ceb89843526273bdcfd449d052157e3))


### Bug Fixes

* draw the inactive hatch as a whole-pixel tile so the stripes are even ([3bf5084](https://github.com/bunterWolf/Missing-Hours/commit/3bf50843b95d054a58081f6d83a135ea60230200))

### [0.0.2-beta.10](https://github.com/bunterWolf/Missing-Hours/compare/v0.0.2-beta.9...v0.0.2-beta.10) (2026-11-13)


### Features

* replace the squirrel app icon with the ring icon ([e36d183](https://github.com/bunterWolf/Missing-Hours/commit/e36d18352c638fcb73e2c8d1a34bccd0e8e4170b))

### [0.0.2-beta.9](https://github.com/bunterWolf/Missing-Hours/compare/v0.0.2-beta.8...v0.0.2-beta.9) (2026-11-13)


### Features

* new squirrel app icon for Windows, macOS and the Store ([611a7ef](https://github.com/bunterWolf/Missing-Hours/commit/611a7eff85c494539aa014e711d1c7317f203a8b))

### [0.0.2-beta.8](https://github.com/bunterWolf/Missing-Hours/compare/v0.0.2-beta.7...v0.0.2-beta.8) (2026-11-12)


### Features

* package Workmory for the Microsoft Store ([a6a6fea](https://github.com/bunterWolf/Missing-Hours/commit/a6a6fea112b98c34503eee3d4cb9c57ce33b5d3a))
* rename the app from Workmory to Missing Hours ([635d342](https://github.com/bunterWolf/Missing-Hours/commit/635d3421361725941115152e9eee415bf56bae71))


### Bug Fixes

* take over the old data folder by its real name, not in mock mode ([60ec633](https://github.com/bunterWolf/Missing-Hours/commit/60ec6331ea4d6d59af364eda60aa8dcfdf8bb3f9))

### [0.0.2-beta.7](https://github.com/bunterWolf/Workmory/compare/v0.0.2-beta.6...v0.0.2-beta.7) (2026-11-09)


### Features

* show rotating phrases in the running block, remove update banner ([6e603ca](https://github.com/bunterWolf/Workmory/commit/6e603caa5420945e54e962f79b02c26c09b3452c))


### Documentation

* define where new branches start and keep main on the latest beta ([7e1a428](https://github.com/bunterWolf/Workmory/commit/7e1a4284096df3b8fe57710a7e8c827c755f028a))
* describe branch cleanup after a beta release ([175ad7d](https://github.com/bunterWolf/Workmory/commit/175ad7d9a8c25c764949d85bd30d2aa5764a1247))

### [0.0.2-beta.6](https://github.com/bunterWolf/Workmory/compare/v0.0.2-beta.5...v0.0.2-beta.6) (2026-11-08)


### Bug Fixes

* backfill absences across midnight and multiple days ([96a0e09](https://github.com/bunterWolf/Workmory/commit/96a0e09ebc9445c4d04671952b66dc22de218a3d))
* count system sleep toward absences without tracking it ([5a0b347](https://github.com/bunterWolf/Workmory/commit/5a0b347814d09b48b4cd97ac9dce114c1c03629a))
* ignore suspend right after input ([00967ed](https://github.com/bunterWolf/Workmory/commit/00967ed221a7e0e0a86f7c3bff19123de075e8f4))
* measure absence to the input and harden the midnight sleep test ([f789651](https://github.com/bunterWolf/Workmory/commit/f7896513201262d7890c16d0e4a47cdc3441639f))
* pick block type by type majority as specified ([25a4076](https://github.com/bunterWolf/Workmory/commit/25a4076617db1389521ba6cfdda044e988a500e6))
* run tests and build in the release scripts again ([3f502b6](https://github.com/bunterWolf/Workmory/commit/3f502b66d4dcf21a619fb4e7bb24541182bd4e55))
* stop absence backfill at heartbeat gaps ([d69baa3](https://github.com/bunterWolf/Workmory/commit/d69baa3b116720b4e12def05e8b5afb175c61cd5))
* use local days for the aggregation cache and cleanup ([2507c39](https://github.com/bunterWolf/Workmory/commit/2507c394f5206c96773d8d66ae1263e0799c4711))


### Documentation

* design for absence and sleep-mode handling ([8eb0970](https://github.com/bunterWolf/Workmory/commit/8eb0970037b993c245bbe2da792dac3c63b01159))
* implementation plan for absence and sleep-mode handling ([ddd985b](https://github.com/bunterWolf/Workmory/commit/ddd985b9ca2ea5422859469c167d9b7fd386aec0))


### Tests

* pin the Jest timezone to Europe/Berlin ([5991dfc](https://github.com/bunterWolf/Workmory/commit/5991dfc770d0290bc9d9a0600165db6c680d11ec))

### [0.0.2-beta.5](https://github.com/bunterWolf/Workmory/compare/v0.0.2-beta.4...v0.0.2-beta.5) (2026-11-06)


### Bug Fixes

* find the build artifacts when publishing a release ([284d8c6](https://github.com/bunterWolf/Workmory/commit/284d8c6a6bb65e3deeeea222d15fe8ed077963d0))

### [0.0.2-beta.4](https://github.com/bunterWolf/Workmory/compare/v0.0.2-beta.3...v0.0.2-beta.4) (2026-11-06)


### Features

* real app icons and perceptual OKLCH event colors ([2b3b82b](https://github.com/bunterWolf/Workmory/commit/2b3b82b8894c2ef2dcdb1095237b088ca2666b22))


### Bug Fixes

* publish a release only after every platform has built ([a588903](https://github.com/bunterWolf/Workmory/commit/a588903152986abfdef41d8b203088a34446a9b2))
* repair the links in the generated changelog ([ae54e73](https://github.com/bunterWolf/Workmory/commit/ae54e73fb91c26fe1ef6cb19292c8587df11981d))
* roll the aggregation "today" cache over at local midnight ([77836fd](https://github.com/bunterWolf/Workmory/commit/77836fd91dfcdc63dad6f2b39b0ccc85b67731fe))

### [0.0.2-beta.3](https://github.com/bunterWolf/Workmory/compare/v0.0.2-beta.2...v0.0.2-beta.3) (2026-11-05)


### Features

* add Figma design tokens, typography and bundled Inter 4996134
* add Figma UI primitives (Icon, Button, Toggle, TrackingDot) ccaf2f3
* appearance setting (Auto / Light / Dark) 71fb7e1
* auto-scroll timeline to running block once per day view 65628c7
* compact window and Figma title bar with theme-aware background 3521c8c
* event text color blend from EventInkMix token c798fb4
* Figma footer with day summary and settings entry 0dbd4f9
* Figma settings view replaces settings modal 7145a58
* Figma timeline (hour grid, events, scrollbar) replaces DayOverview a4e3564
* Figma toolbar (date nav, interval trigger, tracking button) replaces Header 8342f82
* hug the timeline range to the tracked blocks, minimal empty state, untranslated Tracking label 8d968ab
* interval pill instead of slider flyout, appearance row in the settings grid f9dca09
* settings button in the title bar, Figma token and event stroke updates d6f749c, closes #f8f7f6 #0000001 #ffffff1
* show live app and window title in running timeline block bab9c0c
* theme-aware inactive hatch in CSS ecba3ec
* timeline geometry per Figma (1px offset, border gap, half-hour marker) 2adc656
* zoom label and wider fade on the interval pill, taller appearance control bc24f68


### Bug Fixes

* build releases on Node 22 74a0068
* **deps:** resolve all Dependabot vulnerabilities (33 → 0) 0fadfba
* don't aggregate the still-running interval 974241b
* handle empty app name or title in the running block title d470b5b
* ignore stale get-day-data responses after a date switch 7a6d2ce
* keep footer summary clear of the menu button at 387px 31e783d
* keep the shown day data when a background reload fails 189dccf
* keep timeline mounted on background reloads so scroll position survives 17be9d4
* lock store location buttons while the existing-file confirmation is open ce65a8e
* make jest test discovery robust to dot-dir worktree paths 6898859
* move nsis config to top-level build configuration 6c3994e
* move the running block when a new aggregation arrives e940aaa
* never let an invalid color throw while rendering a timeline event 8328838
* scope settings scrollbar so it no longer overrides the timeline thumb on hover 9b4dcb9
* size the window by content area so it is exactly 387x499 c34086b
* use allowPrerelease instead of channel for beta auto-updates 3ccc90f
* use local date keys in the renderer so 'today' matches the store 4d9da14
* use NativeImage.toBitmap (getBitmap removed in updated Electron) e31e0d4

### [0.0.1-beta.13](https://github.com/bunterWolf/Chronflow/compare/v0.0.1-beta.12...v0.0.1-beta.13) (2025-05-07)

### [0.0.1-beta.12](https://github.com/bunterWolf/Chronflow/compare/v0.0.1-beta.11...v0.0.1-beta.12) (2025-05-07)

### [0.0.1-beta.11](https://github.com/bunterWolf/Chronflow/compare/v0.0.1-beta.10...v0.0.1-beta.11) (2025-05-07)

### [0.0.1-beta.10](https://github.com/bunterWolf/Chronflow/compare/v0.0.1-beta.9...v0.0.1-beta.10) (2025-05-06)

### [0.0.1-beta.9](https://github.com/bunterWolf/Chronflow/compare/v0.0.1-beta.8...v0.0.1-beta.9) (2025-05-06)

### [0.0.1-beta.8](https://github.com/bunterWolf/Chronflow/compare/v0.0.1-beta.7...v0.0.1-beta.8) (2025-05-06)

### [0.0.1-beta.7](https://github.com/bunterWolf/Chronflow/compare/v0.0.1-beta.6...v0.0.1-beta.7) (2025-05-06)

### [0.0.1-beta.6](https://github.com/bunterWolf/Chronflow/compare/v0.0.1-beta.5...v0.0.1-beta.6) (2025-05-06)

### [0.0.1-beta.5](https://github.com/bunterWolf/Chronflow/compare/v0.0.1-beta.4...v0.0.1-beta.5) (2025-05-06)

### [0.0.1-beta.4](https://github.com/bunterWolf/Chronflow/compare/v0.0.1-beta.3...v0.0.1-beta.4) (2025-05-06)

### [0.0.1-beta.3](https://github.com/bunterWolf/Chronflow/compare/v0.0.1-beta.2...v0.0.1-beta.3) (2025-05-06)

### [0.0.1-beta.2](https://github.com/bunterWolf/Chronflow/compare/v0.0.1-beta.1...v0.0.1-beta.2) (2025-05-06)

### [0.0.1-beta.1](https://github.com/bunterWolf/Chronflow/compare/v0.0.1-beta.0...v0.0.1-beta.1) (2025-05-06)

### [0.0.1-beta.0](https://github.com/bunterWolf/Chronflow/compare/v1.2.0-beta.2...v0.0.1-beta.0) (2025-05-06)

### [1.1.1](https://github.com/bunterWolf/Chronflow/compare/v1.1.0...v1.1.1) (2025-05-05)

### [1.1.1](https://github.com/bunterWolf/Chronflow/compare/v1.1.0...v1.1.1) (2025-05-05)


### Bug Fixes

* Beta Build Process ([8759cfb](https://github.com/bunterWolf/Chronflow/commit/8759cfb59c55bada81814cbd462edcfb8de67b55))
* Beta Build Process ([2de7bee](https://github.com/bunterWolf/Chronflow/commit/2de7bee61bca594fad6dcce1d0e3ba4719d0b32c))
* Beta Build Process ([462270c](https://github.com/bunterWolf/Chronflow/commit/462270c806fee991fb288d61ff93f7fbc5cd1608))
* Beta Build Process ([2811e4e](https://github.com/bunterWolf/Chronflow/commit/2811e4eaa6af45f89d59ac5435ca43f395081b60))
* Beta Update Process ([be6912a](https://github.com/bunterWolf/Chronflow/commit/be6912adbe37ad9ebec8bfc1be89ef11d6dcd5ab))

## [1.1.0](https://github.com/bunterWolf/Chronflow/compare/v1.0.3...v1.1.0) (2025-05-05)


### Features

* Upgrade GitHub Actions auf v4 ([067e89b](https://github.com/bunterWolf/Chronflow/commit/067e89b0b079b9311c0adfd6ca42c10962ea494c))


### Bug Fixes

* Downgrade GitHub Actions auf v3 ([1160c87](https://github.com/bunterWolf/Chronflow/commit/1160c8794bdfd477c724dd7b5155c83b4e46765b))
* Verwende npm install statt npm ci in GitHub Action ([0652085](https://github.com/bunterWolf/Chronflow/commit/065208554b7bb5f1756dd324986b6fe5bb553dea))

## [1.2.0](https://github.com/bunterWolf/Chronflow/compare/v1.0.4...v1.2.0) (2025-05-05)


### Features

* Add cross-platform support for Windows and macOS ([7d671ea](https://github.com/bunterWolf/Chronflow/commit/7d671ea526a9fce04e15c1e44f62fae108d4bbf5))

## [1.1.0](https://github.com/bunterWolf/Chronflow/compare/v1.0.4...v1.1.0) (2025-05-05)


### Features

* Add cross-platform support for Windows and macOS ([7d671ea](https://github.com/bunterWolf/Chronflow/commit/7d671ea526a9fce04e15c1e44f62fae108d4bbf5))

### [1.0.4](https://github.com/bunterWolf/Chronflow/compare/v1.0.3...v1.0.4) (2025-05-05)

### [1.0.3](https://github.com/bunterWolf/Chronflow/compare/v1.0.3-alpha...v1.0.3) (2025-05-04)


### Maintenance

* Auto Update with Github ([b529792](https://github.com/bunterWolf/Chronflow/commit/b529792b0112f364ce913076f332fce6ad88e66f))
