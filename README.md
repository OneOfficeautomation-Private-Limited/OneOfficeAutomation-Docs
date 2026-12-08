# docs.oneofficeautomation.com

Product documentation per release: guides, a page for every Help link the product shows, every command and error code.

One of four ONEOFFICEAUTOMATION portals, each in its own repository: `OneOfficeAutomation-Docs`, `-Support`,
`-Downloads` and `-Store`. They run on the same Hostinger VPS as the main website, each with its own folder, nginx site and
HTTPS certificate, and change nothing of the main website (`OneOfficeAutomation-Website`).

## Layout

| Folder | What's in it |
|---|---|
| `apps/docs` | Docusaurus site. `scripts/generate.mjs` writes its pages from a Platform checkout (guides, Help keys, `docs/reference/action-catalog.jsonl`, `docs/reference/error-codes.md`); `scripts/check-help.mjs` fails the build if a Help address has no page; hand-written pages in `apps/docs/content/<path>.md` replace generated ones. |
| `packages/brand` | The portals' look (`brand.css`, logo, icons, fonts; light theme), the same in all four portal repositories. The docs site copies it in at build time (`apps/docs/scripts/sync-brand.mjs`). |
| `deploy/vps` | `setup-portals.sh` (one-time, root), the deploy and rollback scripts run by GitHub Actions, the nginx site |
| `.github/workflows` | `ci.yml` (tests on every pull request), `deploy-docs.yml` |
| `docs/SETUP.md` | Hostinger DNS, VPS and GitHub steps |

## Work on it

Node 22 or later. Run `npm install` once at the root.

```
npm test
npm run generate -- --platform C:\OOA\OneOfficeAutomation-Platform
npm run build           # apps/docs/dist, then checks every Help address
```

## Sign-in gate

While the portals are not open yet, docs.oneofficeautomation.com can sit behind an owner-only sign-in: strangers see a "Coming soon" page
at `/` and the browser's sign-in box everywhere else. It is off until the owner runs `gate.sh on` as root on the VPS.
The files are in `deploy/vps/gate/`, the deploy workflow copies the page and the sign-in file to the server, and CI
tests it with a real nginx. How it works, how to switch it on or off and how to change the password:
[docs/SIGN-IN-GATE.md](docs/SIGN-IN-GATE.md).

Setting it up on the server: [docs/SETUP.md](docs/SETUP.md).
