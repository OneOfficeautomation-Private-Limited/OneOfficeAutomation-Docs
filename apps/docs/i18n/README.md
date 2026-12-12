# Languages

English is the docs site's language (`defaultLocale: 'en'`). Another language is added by adding files; no code changes:

1. `packages/portal-frame/text/<code>.json` and its line in `LANGUAGES` (`packages/portal-frame/text.mjs`): the frame's
   and the lists' words. Change it in one portal repository and copy the folder to the others.
2. A folder here named after the language, for example `i18n/hi/`. `docusaurus.config.mjs` makes every folder here a
   locale, and the Language menu in the rail lists it. Inside it, the Docusaurus layout:
   - `code.json`: Docusaurus' own words (`npx docusaurus write-translations --locale hi` writes it);
   - `docusaurus-plugin-content-docs/current/<same path as docs/>.md`: translated pages. A page without a
     translation is shown in English.

The language's pages are then built under `/<code>/` (`npm run build -- --locale hi` builds one language).
