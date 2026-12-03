# missing-hours.app

The website of [Missing Hours](https://github.com/bunterWolf/Missing-Hours), served by GitHub Pages at
**https://missing-hours.app**.

This is the `gh-pages` branch. It has **no shared history with the app** (orphan branch) and is never merged into
`main` or `beta/*`, nor they into it. A push to `gh-pages` publishes the site within about a minute; app releases
don't touch it, and it doesn't touch them. Don't delete this branch during branch cleanup.

## Layout

| Path | What | Edit by hand? |
| --- | --- | --- |
| `_design/src/home.html` | The landing page body with `[[…]]` placeholders for texts, times and durations | Yes |
| `_design/src/locales/<lang>.json` | All texts of one language (`en.json` is the reference), plus its locale, Store link and OG image | Yes |
| `_design/src/legal/<page>.<lang>.html` | Imprint and privacy text per language (English is used where a language has none) | Yes |
| `_design/src/partials/logo.svg` | The wordmark in header and footer | Rarely |
| `_design/build.mjs` | Builds every page in every language, the 404 page and `sitemap.xml`; holds the language list | When adding a language |
| `index.html`, `de/`, `imprint/`, `privacy/`, `404.html`, `sitemap.xml` | **Generated** by the build. Committed, because GitHub Pages serves the branch as it is | No |
| `assets/site.css` | Styles (from the Claude Design canvas, unused rules removed) | Yes |
| `assets/site.js` | Light/dark toggle, remembered language, download block for the visitor's system and its install menu, hero animation | Yes |
| `assets/release.js` | Points the download buttons at the newest stable release, via the GitHub API | Rarely |
| `_design/check.mjs` | Checks that the pages are built, languages complete, links, assets, copy rules, SEO data and app facts. Run before every commit | When adding rules |
| `_design/og.html` | Source of the share images `assets/og.png` and `assets/og-<lang>.png` (`?lang=de`, `?lang=zh-Hant`) | When the copy changes |
| `_design/specs/`, `_design/plans/` | Design decisions and implementation plans | Yes |
| `_design/v1/` | Archive: the Claude Design export of v1 and the converter that built it (tag `site-v1`) | No |
| `assets/fonts.css`, `assets/fonts/` | Inter, self-hosted (no Google Fonts) | No |
| `assets/page.css` | Extra styles of the text pages | Yes |
| `CNAME` | Custom domain for GitHub Pages | No |
| `BingSiteAuth.xml` | Proves ownership to Bing Webmaster Tools (Google Search Console uses a DNS TXT record). Keep it | No |
| `.nojekyll` | Serve files as they are (no Jekyll) | No |

No build tools, no dependencies: the scripts need only Node 18+.

## Change the site

1. Edit the sources in `_design/src/` (or `assets/site.css`, `assets/site.js`). A text change goes into **every**
   `locales/<lang>.json`.
2. `node _design/build.mjs` writes the pages.
3. `node _design/check.mjs`. It must print `check: ok`.
4. Preview (below) in every language, at phone width and in dark mode, then commit sources and built pages together.

Bigger changes happen on a branch (for example `site-v3`). `gh-pages` is only fast-forwarded to it once the
change is approved. v4 (the Claude Design canvas "Missing Hours Landing Page", artboard "Final Website Design", Site15) was
carried over by hand: the design is a guide, the copy follows the shipped app (v4 describes 1.4.0). The design's
Mac App Store links are left out until the app is in the Mac App Store.

## Languages

Every language has its own URL: English (the default) at `/`, the others under `/<lang>/` (`/de/`). Each page names
all its translations with `hreflang` (plus `x-default` = English), and `sitemap.xml` lists them, so search engines
show each visitor the page in their language.

Visitors land in their language on their own: a small script at the top of `/` reads the browser's languages and
sends the visitor to `/<lang>/` if that comes before English in their list (folders are lower case: `/pt-br/`,
`/zh-hans/`; Chinese goes by script or region, zh-TW/HK/MO to `/zh-hant/`, other Portuguese to `/pt-br/`). The language
menu in the header (globe button) links to the same page in each language; a click there is remembered in `localStorage` (`mh-lang`) and
wins over the browser language from then on. Search engines crawl without a language preference, stay on `/` and
reach the other languages through the links and the sitemap. Other pages never redirect.

**Add a language** (the site has the app's 12 languages):

1. Copy `_design/src/locales/en.json` to `<lang>.json` and translate every value; set `meta.locale` (with the
   typical region, it decides 12- or 24-hour times), `meta.ogLocale`, `meta.store` (`hl`/`gl`) and `meta.ogImage`.
   Take the app's own words for the app parts (`app.*`) from `src/locales/<lang>.json` in the app repository.
2. Add the code to `LANGS` in `_design/build.mjs` and a `MUST` list in `_design/check.mjs`.
3. Optional: `_design/src/legal/imprint.<lang>.html` and `privacy.<lang>.html`; otherwise the English text is shown.
4. Render the share image (`_design/og.html`, add the texts there) and check the layout at phone width: long words
   (Polish, German) and CJK need a look, not just a passing check. In CJK, keep numbers and units together with a
   no-break space (`\u00a0`) where a heading may wrap.

**Preview**

```bash
python -m http.server 8765
```

Then open http://localhost:8765 (your browser language may send you on to `/de/`; the switch in the header
brings you back and is remembered). Check a phone width and dark mode too.

**Preview to share (private, works on the phone)**

`node _design/preview.mjs` writes `.preview/` (git-ignored) and prints the `files` map. Claude publishes
`.preview/index.html` with that map to the private artifact https://claude.ai/artifact/KoRzK4VKvM5k6kZcyDa2T6
(the working branch, currently `site-v3`); v4 has its own preview at https://claude.ai/artifact/Wk6o6s2Y2YhbqvPinBA6QE. Inside the artifact the GitHub release lookup is blocked, so the
download button shows the fallback version.

**Publish**

```bash
git push origin gh-pages
```

Build status: `gh api repos/bunterWolf/Missing-Hours/pages/builds/latest` (or the repository's Actions tab,
"pages build and deployment").

## Theme

The header has a light/dark switch. An inline script in every page's `<head>` sets `html.th-light` or `html.th-dark`
before the page draws: the visitor's choice (`localStorage` key `mh-theme`) or else the system setting. Without
script, `assets/site.css` follows the system through `prefers-color-scheme`.

## Download button and version

The download blocks exist once per system (Windows, Mac, Linux, `[data-os]`); the HTML shows Windows and
`assets/site.js` switches to the visitor's system. The Windows installer links (`data-download`) point at a fixed
installer (`FALLBACK_VERSION` in `_design/build.mjs`). In the browser, `assets/release.js` asks GitHub for the latest
release (pre-releases, i.e. betas, are skipped) and switches them to its `Missing-Hours-Setup-<version>-win-x64.exe`. New app releases therefore show up on the site
without a change here. Update the fallback now and then, and if the installer's file name pattern ever changes,
update `release.js`.

## Statistics

The site has no analytics script. Numbers come from the outside:

- **Google Search Console** (domain property, verified by a TXT record at Namecheap) and **Bing Webmaster Tools**
  (verified by `BingSiteAuth.xml`): searches, impressions, clicks, countries, per language. Don't remove either proof.
- **GitHub downloads**: `gh api repos/bunterWolf/Missing-Hours/releases --jq '.[] | .tag_name + " " + ([.assets[] | select(.name | endswith(".exe") or endswith(".zip")) | .download_count] | add | tostring)'`
- **Microsoft Store** (Partner Center > Acquisitions): the Store links on the site carry the campaign ID
  `cid=website-en` / `cid=website-de` (`meta.store` in the locale files), so installs that came from the site show up
  under those campaigns.

## Domain and DNS

`missing-hours.app` is registered at Namecheap. DNS (Namecheap > Domain List > Manage > Advanced DNS):

| Type | Host | Value |
| --- | --- | --- |
| A | `@` | `185.199.108.153` |
| A | `@` | `185.199.109.153` |
| A | `@` | `185.199.110.153` |
| A | `@` | `185.199.111.153` |
| AAAA | `@` | `2606:50c0:8000::153` |
| AAAA | `@` | `2606:50c0:8001::153` |
| AAAA | `@` | `2606:50c0:8002::153` |
| AAAA | `@` | `2606:50c0:8003::153` |
| CNAME | `www` | `bunterwolf.github.io.` |
| TXT | `_github-pages-challenge-bunterWolf` | (code from GitHub > Settings > Pages > Verified domains) |

`www.missing-hours.app` redirects to `missing-hours.app`. `.app` domains only work over HTTPS (HSTS preload);
GitHub Pages issues the certificate and "Enforce HTTPS" is on. The verified-domain TXT record stops anyone else
from claiming the domain on GitHub Pages.
