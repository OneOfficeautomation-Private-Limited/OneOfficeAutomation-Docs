# docs portal

docs.oneofficeautomation.com, built with Docusaurus from a Platform checkout. See the "How the docs site works" section of the main README.

```
npm run generate -- --platform C:\OOA\OneOfficeAutomation-Platform
npm run build    # dist/, then fails if a Help address the product shows has no page
npm run serve    # http://localhost:3200/0.2.0/
```

Notes:
- `package.json` has no `"type": "module"` on purpose: with it, webpack treats Docusaurus' generated files as strict
  modules and the build fails with `require.resolveWeak is not a function`. Config files are `.mjs` instead.
- Hand-written pages go in `content/<same path>.md` and replace the generated page.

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
