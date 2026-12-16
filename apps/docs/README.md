# docs portal

docs.oneofficeautomation.com, built with Docusaurus from a Platform checkout. See the "How the docs site works" section of the main README.

```
npm run generate -- --platform C:\OOA\OneOfficeAutomation-Platform
npm run build    # dist/, then fails if a Help address the product shows has no page
npm run serve    # http://localhost:3200/1.0.0/ (the version in the Platform checkout)
```

Notes:
- `package.json` has no `"type": "module"` on purpose: with it, webpack treats Docusaurus' generated files as strict
  modules and the build fails with `require.resolveWeak is not a function`. Config files are `.mjs` instead.
- Hand-written pages go in `content/<same path>.md` and replace the generated page.
- Version: the site is built for the version in the Platform's `platform/build.gradle.kts`. A development version
  (`1.0.0-dev`) is published as its release (`/1.0.0/`), so the addresses do not change when the release ships.
  The site holds one version; an address under another version (`/0.2.0/...`, a dev build's `/1.0.0-dev/...`) opens
  the same page in this one (`src/latest-address.js`).

## Help links (`/go`, 16 Dec 2026)

Every Docs and Video link in the product goes to one address of this site:
`/go?k=<key>&v=<product version>&kind=doc|video&t=<name on screen>` (keys such as `page:devices`,
`command:excel.open-workbook`, `error:RUN.INPUT_MISSING`). `/go` looks the key up and opens the page or video, or
shows "Coming soon" with the name, a link to the docs and a search. So a link is changed here, never in the product.

- Docs pages: every key in `help-keys.json` (made by `npm run generate` from the product) has its page already.
- **`links/links.json`** is the one file to edit by hand, then push to main (live after the deploy, no product release):
  - `videos`: `"page:devices": "https://..."`: a key with no video shows "Video coming soon".
  - `docs`: a page that moved, as a docs path (`pages/runner-machines`) or a full https address.
  - `comingSoon`: keys whose docs page exists but is not ready yet.
  - `names`: the name the Coming soon page shows, when the key's own is not good enough.
- A wrong entry fails the build (`scripts/links.mjs`), so a typo never reaches the site.
- Version: `v` equal to this site's version opens `/<version>/`; any other (a development build, an older release)
  opens `/latest/`.
- Only paths of this site and https addresses written in the table are ever opened; `t` is shown as text only.
- The product's Help menu uses keys too (G3): `menu:user-guide`, `menu:release-notes`, `menu:support`,
  `menu:feedback`. An https address may hold `{v}`, the product's version; with none (or not a version), the part from
  the `#` that holds it is left out, so Release notes opens the release page at its top: the latest release.
- Files: `links/` (the table, the page, `resolve.mjs`: the lookup, also served as `/go/resolve.js`), `scripts/links.mjs`
  (the build step), `test/links.test.mjs`.

## Look (packages/brand)

- `npm run build` and `npm start` first run `scripts/sync-brand.mjs`: it copies `packages/brand/brand/` (logo, favicon,
  fonts) to `static/brand/` and writes the colour tokens and font faces of `packages/brand/brand.css` to
  `src/brand-tokens.css`. Both are made files, not committed; change `packages/brand` instead. Everything is served by
  the site itself (the docs CSP allows only `'self'`).
- `src/custom.css` maps the brand onto Docusaurus (white header with the logo and "Docs", Poppins headings, Inter text,
  blue actions, navy code blocks). `brand.css` itself is not loaded: its `.row`, `.hero`, `.card`, `.badge` and element
  rules would fight Docusaurus' own classes. Light theme only (no colour switch).
- `src/theme/Footer` is the portals' four-column navy footer; `src/theme/DocItem/Footer` adds "Was this page helpful?"
  with a plain link to the support portal (nothing is tracked).
- The home page is `docs/index.mdx`, written by the generator and drawn by `src/components/DocsHome` (hero with search,
  tiles, popular topics). Tiles and topics only appear for pages and headings that exist.

## Screenshots

Real product screenshots (1440x900 PNG) go in `static/img/shots/`, named after Help keys: `page-<name>.png` for
`page:<name>`, `studio-<name>.png` for `studio:<name>` (any key works: `docs:inbox` -> `docs-inbox.png`), plus the named
views `console-overview.png` (also the home page's hero), `agents.png`, `studio.png`, `templates-store.png`, `runs.png`
and `documents.png`. The generator puts a framed `<figure class="shot">` after a product page's intro when its picture
exists; `shots.json` gives pages a named view when they have none (`pages`) and places named views in the user-guide
chapters after a heading (`chapters`, heading without its number). A missing picture is skipped, so the build never
points at an image that is not there; a heading named in `shots.json` that has gone is reported by `generate`.
Never commit made-up pictures.

## Last updated

`generate` puts each page's date in its front matter: the Platform commit that last changed its source (the guide file,
the command catalogue, the error list, or the files the product pages are read from). With a shallow Platform checkout
there is no history, so no dates are written and the site shows none.

## Frame, lists and error numbers (enterprise batch, 12 Dec 2026)

- `src/theme/Navbar` draws the shared frame (packages/portal-frame): More sites (the only links to other portals),
  an icon per tree entry, Fold menu, Full screen (Escape leaves it), Language. Fold / full screen are kept in the
  `ooa_rail` cookie; `static/frame-rail.js` puts the state on `<html data-rail>` before the page is drawn and
  `scripts/sync-brand.mjs` writes `src/frame-docs.css` (the frame's rules for it, from frame.css; not committed).
- Error codes, Commands and Product pages are list pages in the page kit's look A (`src/components/ListPage`, kit.css):
  search, filters, sort, chips, grouped list, numbered table, 25/50/100 rows. The state is in the address and read in
  the browser; the built HTML shows the first page. The generator writes `<part>/index.mdx` and `<part>/_list.json`.
  The groups the lists use are in `data/groups.json`.
- Every error code has a fixed reference `E-<area>-<code>` (E-0121-001) kept in `data/error-numbers.json`. `generate`
  adds new areas and codes at the end and never renumbers; it says when it added numbers: **commit the file then**.
  `test/numbers.test.mjs` checks the file (unique numbers, nothing changed since main; with `OOA_PLATFORM_DIR`, that
  every code has a number).
- Languages: `i18n/README.md`.
