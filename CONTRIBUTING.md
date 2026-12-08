# Contributing to Missing Hours

Thank you for taking the time to help. Missing Hours is a small project with one maintainer, so a few
minutes of preparation on your side make it much easier to accept your contribution.

## Ways to help

- **Report a bug**: [open a bug report](https://github.com/bunterWolf/Missing-Hours/issues/new?template=bug_report.yml).
  Please check the [open issues](https://github.com/bunterWolf/Missing-Hours/issues) first.
- **Suggest a feature**: [open a feature request](https://github.com/bunterWolf/Missing-Hours/issues/new?template=feature_request.yml)
  and describe the problem you want to solve, not only the solution.
- **Improve a translation**: the UI texts are in [`src/locales/`](src/locales), one JSON file per language,
  with `en.json` as the reference.
- **Send a pull request**: for anything larger than a small fix, please open an issue first so we can agree
  on the approach before you spend time on it.

Security problems are not reported in public issues: see [SECURITY.md](SECURITY.md).

## Development setup

You need Node.js 22 and npm.

```
git clone https://github.com/bunterWolf/Missing-Hours.git
cd Missing-Hours
npm install
npm run dev        # real tracking
npm run dev:mock   # sample data, nothing is recorded or saved
npm test           # all tests
```

Builds, mock data, screenshots and the release process are described in
[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md). The architecture and the module map are in [CLAUDE.md](CLAUDE.md).
Some internal design and process documents in [`docs/`](docs) are written in German.

## Ground rules

These rules come from what Missing Hours is for. A pull request that breaks one of them can't be merged.

1. **Correct data comes first.** People bill their hours from what Missing Hours shows. Changes to the
   watchers, the heartbeats, the aggregation or the timeline need tests: add or adjust them in
   `src/store/*.test.ts` first, then change the code. The rules are specified in
   [docs/Engineering Design Dokument.md](docs/Engineering%20Design%20Dokument.md) §2.2.
2. **Everything stays local.** No network transmission of recorded data, no analytics, no telemetry, no
   external servers. The only network access is the update check.
3. **Every text in 12 languages.** Every visible text goes through `t()`, and every new or changed key goes
   into all 12 files in `src/locales/` in the same pull request, with real translations. Dates, times and
   durations only through the helpers in `src/i18n/`. After a UI change, run `npm run screenshots` and look at
   the result for at least `de`, `pl`, `ja` and `zh-Hant`.
4. **Keep it simple.** Prefer the existing patterns over new ones, and keep files small.

## Pull requests

- Branch from `main` and name the branch `<type>/<short-topic>`, for example `fix/day-change`.
- Use [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `refactor:`,
  `test:`, `chore:`). The changelog is generated from them.
- Run `npm run build` before you push. It runs the tests, the TypeScript compiler and webpack, the same as
  the CI check on your pull request.
- Leave the version in `package.json`, `CHANGELOG.md` and tags alone; they change only with a release.
- For UI changes, add screenshots (light and dark) to the pull request.

## License and contributor agreement

Missing Hours is licensed under the [GPL-3.0-only](LICENSE). By sending a contribution (code, translations,
images or documentation), you agree that:

1. it is your own work, or you have the right to contribute it;
2. it is published under the GPL-3.0-only, like the rest of the project; and
3. you grant Sebastian Wolf, the maintainer, a perpetual, worldwide, non-exclusive, royalty-free and
   irrevocable license to use, change and publish your contribution, also under other license terms. This
   keeps it possible to ship Missing Hours where the GPL does not fit, such as the Mac App Store.

You keep the copyright to your contribution. Pull requests confirm this agreement with a checkbox in the
pull request template.

Everyone taking part is expected to follow the [Code of Conduct](CODE_OF_CONDUCT.md).
