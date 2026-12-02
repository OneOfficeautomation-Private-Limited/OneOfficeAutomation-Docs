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
