# Developing Missing Hours

How to run, test, build and release Missing Hours. What the app does and how to download it: [README](../README.md). Guidance for AI assistants and the full module map: [CLAUDE.md](../CLAUDE.md).

## Prerequisites

- Node.js (v20+)
- npm or yarn

## Setup

1. Clone the repository
   ```
   git clone https://github.com/bunterWolf/Missing-Hours.git
   cd Missing-Hours
   ```

2. Install dependencies
   ```
   npm install
   ```

3. Run in development mode
   ```
   npm run dev
   ```

## Using Mock Data

For development and testing purposes, you can use sample mock data instead of tracking real activity:

```
npm start -- --mock-data
```

When using mock data:
- The application will load sample activity data from `public/mock-data.json` instead of tracking real activity.
- No actual activity will be tracked.
- Tracking controls will be disabled.
- Mock data will not be saved to disk.
- There is no onboarding. To look at one of its screens (`o1`, `o2`, `o3`, `o4`, `m1`, `m2`, `m3`, `m1b`), add `--onboarding=<screen>` (and `--onboarding-platform=darwin` for the Mac texts, `--onboarding-platform=store` for O4 of the Microsoft Store package); nothing is saved or requested.

This is useful for:
- UI development without waiting for real data
- Testing functionality without actual tracking
- Presentations and demos

## Building and Releasing

### Local Development Build

To create a development build:
```bash
npm run build
```

This will:
1. Run tests
2. Compile TypeScript
3. Bundle with webpack

### Creating Installers

To build installers for your current platform:
```bash
npm run dist
```

Platform-specific builds:
- Windows: `npm run dist:win`
- macOS: `npm run dist:mac`

The build process will:
1. Create platform-specific installers in the `release` directory
2. Generate auto-update files (latest.yml for Windows, latest-mac.yml for macOS)
3. Create installers with the following features:
   - Windows:
     - NSIS installer (.exe)
     - Desktop and Start Menu shortcuts
     - Auto-update support
   - macOS:
     - x64 and arm64 builds
     - ZIP archive
     - Auto-update support

### App Icon

All icon files come from the master drawings in `resources/icon-source/` (160 × 160 viewBox, each fills
its canvas): `windows-kachel.svg` (white tile for Windows and the Store), `windows-unplated-hell.svg` /
`-dunkel.svg` (ticks without a tile for the light / dark taskbar) and `kachel-hell.svg` (macOS tile on Apple's
icon grid). `kachel-dunkel.svg` and `logo-hell.svg` / `-dunkel.svg` are kept for a later dark macOS icon and the
website. Icons of 24 px and smaller get 25 % bolder ticks, up to 32 px 12 %. After changing a master, run:
```bash
npm run icons
```
and commit the generated files: `resources/icon.ico` (Windows, 16–256 px), `resources/icon.png`
(1024 px, window icon outside Windows), `resources/icon.icns` (macOS), the Microsoft Store assets in
`resources/appx/` (scale and targetsize variants, with tile and without) and the Partner Center tile icon in
`resources/store/`.

### Store Images

`npm run store-screenshots` makes the 5 Store images in every language: for the Microsoft Store (3840 × 2160,
`store-screenshots/microsoft/<language>/`, with the listing texts to copy as `listing.md`, plus the Partner
Center import folders) and for the Mac App Store (2880 × 1800, `store-screenshots/mac/<language>/`). Images 1
and 4 show the real app with a demo workday; the Mac images show the app's own Mac title bar. The design is
the Claude Design canvas "Missing Hours Store-Bilder" (motifs in `store/motifs.js`, layout in
`store/template/`). The texts live in `store/listing/`; details in [MICROSOFT-STORE.md](MICROSOFT-STORE.md).
Make the images on Windows with the demo day's programs installed (Office and Edge), so the timeline shows
the real icons and brand colors.

### README Images

The images in `docs/images/` come from the English Store images of the set before 2026-12-07
(`store-screenshots/microsoft/en/`): `readme-hero.png` is `00-hero.png` cropped to the two windows
(x 760–3040, y 80–2160) and scaled to 1200 px wide; `readme-breaks.png`, `readme-zoom.png` and
`readme-privacy.png` are `02-breaks.png`, `04-zoom.png` and `05-privacy.png` scaled to 1280 × 720. The
current set has none of these motifs any more (`store/motifs.js`); new README images would come from
`01-start.png`, `04-sum.png` and the others, scaled to 1280 × 720. Keep them as full-color PNGs (a 256-color
palette loses the tracking dot and the program icons). Make them on Windows with the demo day's programs
installed, so the timeline shows the real icons and brand colors.

### Creating a Release

To create a new release:
```bash
npm run release
```

This will:
1. Update the version number
2. Generate the changelog
3. Create a git tag
4. Push to GitHub
5. Trigger the GitHub Actions workflow that will:
   - Run the tests and build the installers for all platforms
   - Create the GitHub Release with all files, once every platform has succeeded

See [RELEASE-PROZESS.md](RELEASE-PROZESS.md) for details and troubleshooting.

## Beta Testing

### Creating a Beta Release

To create a beta version for testing, from a beta branch (`beta` or `beta/*`):
```bash
npm run release:beta
```

This will:
1. Create a version with beta tag (e.g., v1.1.0-beta.0)
2. Generate a changelog
3. Push the branch and the tag
4. Trigger the GitHub Actions workflow, which builds the installers and creates a GitHub Pre-Release

See [BETA-RELEASE-PROZESS.md](BETA-RELEASE-PROZESS.md) for the full process, including how the version number continues.

### Setting Up Beta Testers

Beta testers need to opt-in to receive beta updates:

1. **In the app**: turn on the beta updates toggle in the settings.

2. **Manual installation**:
   - Download the beta installer from GitHub Pre-Releases
   - Install the beta version
   - Turn on the toggle to receive newer beta versions automatically

### Beta Testing Workflow

1. **Developer**:
   - Make changes
   - Run `npm run release:beta`
   - Monitor feedback from beta testers

2. **Beta Testers**:
   - Enable beta updates
   - Use the application normally
   - Report bugs and feedback
   - Get automatic updates for new beta versions

3. **Final Release**:
   When beta testing is successful:
   - Run `npm run release`
   - This creates the final version
   - All users receive the update

### Notes
- Beta versions are clearly marked (e.g., v1.1.0-beta.0)
- Only opted-in devices receive beta updates
- Beta releases are marked as pre-releases on GitHub
- Regular users won't see or receive beta updates
- You can release multiple beta versions (beta.1, beta.2, etc.)


## Data storage

Activity data is stored in the app's user data directory (on Windows `%APPDATA%\missing-hours`, on macOS
`~/Library/Application Support/missing-hours`; the Microsoft Store version may use its package folder, see
[MICROSOFT-STORE.md](MICROSOFT-STORE.md)). The location can no longer be changed in the settings; a
folder chosen in an older version stays in use. Days older than 30 days are deleted automatically; the settings change the number of days or turn this off.

