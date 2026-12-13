# Licence-based downloads: handover and support notes (13 Dec 2026)

A signed-in person can download only the installation files their licences cover. Staff and the downloads portal's
admins can download everything. Scripts use a download key. This page says how it fits together, how to switch it
on, and what support checks when a customer cannot download.

## 1. The pieces

| Piece | Repo | What it does |
|---|---|---|
| Release script | Platform, `platform/scripts/publish-customer-release.ps1` | Signs the manifest with a rule per file (`requires`). Copies the installers to the downloads server's private folder. Attaches only the manifest and the SBOM to the public GitHub release. |
| Customer-Build | `OneOfficeAutomation-Customer-Build` | The public GitHub releases: signed manifest and SBOM (checksums for everyone). Installers only up to 0.1.1. |
| Downloads site | Downloads, `apps/downloads` | Shows each file with its rule. The Download buttons go to `/get/<release>/<file>`; the page script changes a button to **Request access** when the person's licences do not cover it. |
| Download service | Downloads, `deploy/vps/sso-gate/downloads.mjs` | Checks the rule on every download. Logs it, sends it to Licenses, and hands the file to nginx from `/srv/portals/downloads/files`. |
| Entitlements | Licenses, `src/modules/entitlements` | Answers what a person or a download key may download. Logs product downloads. Download keys on the customer's page. |

The rules a file can carry: `public` (everyone signed in), `any-licence` (the default), `edition:<Edition>`
(Community, Standard, Enterprise), `feature:<code>`. A licence counts while it is active, expiring or in its grace
days. Replaced, withdrawn and expired licences do not count.

## 2. Switching it on (owner, on the server)

Keys and passwords go only in the settings files on the server, never in a repo or a chat.

1. Make one random key: `openssl rand -hex 32`.
2. Licenses settings file: `SERVICE_KEY_DOWNLOADS=<the key>`, then restart Licenses.
3. `/srv/portals/downloads/shared/sso.env`: the same key and the `DL_*` lines (Downloads repo,
   `deploy/vps/sso-gate/README.md`, "Licence-checked downloads"). Then run `sudo bash sso-gate.sh on downloads`.
4. In the Downloads repo, set the repository variable `DOWNLOADS_LICENSED=on`. The next deploy copies the files of
   the shown release from GitHub into the private folder and switches the buttons to `/get/`.
5. On the owner's PC, for the release script: set `OOA_DOWNLOADS_SSH=deploy@<server>` (and `OOA_DOWNLOADS_SSH_KEY`
   if the SSH key is not ssh's default). From the next release the installers go to the server, not to GitHub.
6. Optional: in Licenses, Setup → Webhooks, subscribe a hook to `release.downloaded`.

To switch it off again: set `DOWNLOADS_LICENSED` to off (the buttons go back to GitHub for releases that still have
their installers there), or take the `DL_*` lines out and run `sso-gate.sh on downloads` again. Releases published
with installers only on the server cannot be downloaded while it is off: publish them with `-Installers github` instead.

## 3. Support: "I cannot download"

| The customer sees | What it means | What support checks |
|---|---|---|
| The sign-in page | Not signed in, or no access to the downloads portal | Their oneofficeautomation.com account has the downloads portal (admin → Portals). |
| **Request access** / "Not in your licence" | None of the licences linked to their e-mail covers the file's rule | In Licenses: is their e-mail a contact of the customer (Customers → the customer → Contacts)? Does the customer have a licence in force, and of the edition the file needs? A partner person: is the customer's partner code their partner company? |
| "Your licences could not be checked" (503) | Licenses did not answer, or the partners portal did not | Licenses and Partners are up. It clears by itself; ask them to try again in a minute. |
| "Not on this server yet" | The file is listed but not in the private folder | The deploy's "Release files to the server" step, or the release script's copy. Run the release script's copy again for that release. |
| Script: `401 Unknown or revoked download key` | The key is wrong, revoked, or its customer is not active | Customers → the customer → Download keys: the first characters of the key, its state, when it was last used. |
| Script: `403 Not in the licence of …` | The key's customer has no licence for that file | Same as Request access, for the key's customer. |

A change in Licenses (a new contact, a new licence, a revoked key) is seen by the downloads site within 10 minutes.

## 4. Where to look

- Every product download: Licenses → Licences → **Product downloads** (counts by file, every download, CSV), and on
  the customer's page ("Product downloads", the last 20).
- On the server: `/srv/portals/downloads/shared/downloads.log` (one JSON line a download). Lines Licenses has not
  taken yet wait in `downloads.log.unsent` and are sent again every 5 minutes.
- The sign-in service's log: `pm2 logs ooa-sso-downloads`.
- Admins of the downloads portal see the counts on the page itself (from the log).

## 5. Still open

- Releases 0.1.0 and 0.1.1 still have their installers on the public GitHub release. Removing those assets closes
  the last public copy. Do it only once the server has them (the deploy copies the files of the releases the site
  shows when `DOWNLOADS_LICENSED=on`), and
  only with the owner's OK.
- The public releases page on GitHub Pages (`ooa release page`) lists only the manifest and the SBOM of new releases.
