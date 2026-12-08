<p align="center">
  <img src="resources/icon.png" alt="" width="96" height="96">
</p>

<h1 align="center">Missing Hours</h1>

<p align="center"><strong>Find your missing hours.</strong><br>
Free, automatic time tracking for your PC. No account, no cloud, no telemetry.</p>

<p align="center">
  <a href="https://apps.microsoft.com/detail/9P2JR2B30DG4?mode=direct"><img src="https://get.microsoft.com/images/en-us%20dark.svg" alt="Get it from Microsoft" height="52"></a>
</p>

<p align="center">
  <a href="https://github.com/bunterWolf/Missing-Hours/releases/latest"><img src="https://img.shields.io/github/v/release/bunterWolf/Missing-Hours?label=version" alt="Latest version"></a>
  <img src="https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4" alt="Windows 10 and 11">
  <img src="https://img.shields.io/badge/macOS-experimental-lightgrey" alt="macOS: experimental">
  <img src="https://img.shields.io/badge/languages-12-555" alt="12 languages">
  <a href="https://github.com/bunterWolf/Missing-Hours/actions/workflows/ci.yml"><img src="https://github.com/bunterWolf/Missing-Hours/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/bunterWolf/Missing-Hours" alt="License: GPL-3.0"></a>
</p>

<p align="center">
  <a href="https://www.missing-hours.app"><strong>missing-hours.app</strong></a>
  · <a href="#download">Download</a>
  · <a href="#privacy">Privacy</a>
  · <a href="https://github.com/bunterWolf/Missing-Hours/issues">Feedback</a>
</p>

<p align="center">
  <img src="docs/images/readme-hero.png" alt="Missing Hours showing a workday as a timeline, in light and dark mode" width="720">
</p>

Do you still remember on Friday what you worked on on Tuesday? Missing Hours does. It quietly records which
programs and windows you use, detects breaks and shows every day as a clear timeline, so you can fill in your
timesheet or bill your hours without ever starting a stopwatch. Everything stays on your computer.

## How it works

1. **Install it once.** Missing Hours runs quietly in the background and can start with your computer.
2. **Work as usual.** Every 30 seconds it notes the program in the foreground and its window title, and
   whether you are at your computer.
3. **Look back when you need it.** Open the app and see your day as a timeline of 15, 10 or 5 minute
   blocks: which document, which mailbox, which web page, and when you took a break.

## Features

- **Automatic**: records the active program and window title every 30 seconds. Nothing to start, stop or forget.
- **Breaks detected**: time away from your computer, including sleep mode, shows up as inactive, not as work.
- **Daily timeline**: your day in blocks of 15, 10 or 5 minutes, with your programs' icons and colors;
  consecutive identical blocks are merged.
- **Day summary**: active, inactive and tracked time at a glance.
- **Last 30 days**: browse back through previous days; older days are deleted automatically (the number of days can be changed or the deletion turned off in the settings).
- **Pause with one click** when something is private.
- **Runs in the background** and can start with Windows (a setting; the Microsoft Store version starts with
  Windows by default).
- **Light, dark or automatic** appearance.
- **12 languages**: English, German, French, Spanish, Italian, Portuguese (Brazil), Dutch, Polish, Japanese,
  Korean, Simplified and Traditional Chinese; follows the Windows display language, with dates and times as
  used in your region.
- **Free**: no subscription, no ads, no in-app purchases.

<table>
  <tr>
    <td><img src="docs/images/readme-breaks.png" alt="Breaks show up hatched as inactive time"></td>
    <td><img src="docs/images/readme-zoom.png" alt="Choose 15, 10 or 5 minutes per block"></td>
    <td><img src="docs/images/readme-privacy.png" alt="Settings: no account, no cloud"></td>
  </tr>
</table>

## Who it is for

- **Freelancers and small offices who bill by the hour**: get back the hours you worked but never wrote down.
- **Employees with a timesheet or project bookings**: fill in the week in minutes instead of guessing on
  Friday afternoon.
- **Anyone curious where the day went**: see how long you really spent in email.

Missing Hours is for you, not for your boss: it has no team view, no sync and no way to send your data to
anyone.

## What it does not do

Honest limits, so you know what to expect:

- **No export and no invoices.** It shows you where your time went; you fill in your timesheet or invoice
  yourself, just much faster.
- **No projects, clients or tags.** It shows programs and windows; you decide what belongs to which client.
- **30 days of history by default.** Older days are deleted automatically; the settings change the number of days or turn this off.
- **No sync between devices**, no team or manager view.

## Privacy

- All data is stored only on your computer. Missing Hours sends no recorded data anywhere, neither to us nor to
  third parties.
- No account, no analytics, no telemetry.
- It goes online only for updates: the installer version asks GitHub for new versions, the Microsoft Store
  version is updated by the Store. Fonts and icons come from your computer, nothing is loaded from the internet.
- It sees which window is open, not what you type. No keystrokes, no screenshots.
- Missing Hours is open source, so you can check all of this yourself.

Details in the [privacy policy](PRIVACY.md).

## Download

| Platform | Get it | Updates |
| --- | --- | --- |
| **Windows 10 and 11** (recommended) | [Microsoft Store](https://apps.microsoft.com/detail/9P2JR2B30DG4) | by the Store |
| **Windows 10 and 11** | `Missing-Hours-Setup-<version>-win-x64.exe` from the [latest release](https://github.com/bunterWolf/Missing-Hours/releases/latest) | automatic |
| **macOS 12 and newer** (experimental) | `Missing-Hours-<version>-mac-arm64.zip` (Apple silicon) or `-mac-x64.zip` (Intel) from the [latest release](https://github.com/bunterWolf/Missing-Hours/releases/latest) | download new versions yourself |

**About the Mac version:** it is only signed ad hoc (no Apple developer account yet), so macOS blocks it at
first. After moving the app to "Applications", unblock it once in Terminal with
`xattr -dr com.apple.quarantine "/Applications/Missing Hours.app"`. The Mac version is less tested than the
Windows one. On first start it asks for the macOS permission "Screen Recording" (called "Screen & System Audio
Recording" since macOS 15): macOS only shows window titles of other programs to apps that have it. Missing
Hours records no image, and nothing is recorded until you have granted it. A Mac App Store version is being
prepared (details: [docs/MAC-APP-STORE.md](docs/MAC-APP-STORE.md)).

## Feedback and contributing

Found a bug or missing something? [Open an issue](https://github.com/bunterWolf/Missing-Hours/issues/new/choose).
Pull requests and translation fixes are welcome: please read [CONTRIBUTING.md](CONTRIBUTING.md) first.
Security problems are reported privately, see [SECURITY.md](SECURITY.md). What changed in each version is in
the [releases](https://github.com/bunterWolf/Missing-Hours/releases) and the [changelog](CHANGELOG.md).

Missing Hours is made by Sebastian Wolf, a UX designer.

## Development

Missing Hours is an Electron app with a React renderer and a TypeScript main process. To run it from source:

```
git clone https://github.com/bunterWolf/Missing-Hours.git
cd Missing-Hours
npm install
npm run dev
```

Mock data, tests, builds, icons, Store images and the release process: [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).
How to contribute: [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Copyright (C) 2025-2026 Sebastian Wolf

Missing Hours is free and open source software under the [GNU General Public License v3.0](LICENSE)
(GPL-3.0-only). You may use, study, change and share it, privately and at work. If you publish a changed
version, it must be under the GPL-3.0 too, with its source code.

The license covers the code, not the name: as allowed by section 7(e) of the GPL-3.0, it grants no rights
to "Missing Hours" or the app icon as the name or logo of another product. A changed version you publish
needs its own name and icon.
