# Single sign-on for the static portals (docs, downloads)

People sign in with their oneofficeautomation.com account. Only people whose account has access to this portal
(admin → Portals on oneofficeautomation.com, the `ooa_portals` claim) see any page. Everyone else gets the
"Sign in to <portal>" page; people without access get "No access yet" with a **Request access** link.

Store and Support do the same inside their app (`packages/portal-core`, `SSO=on` and `SSO_PRIVATE=on`). The rules
are the identity contract (Platform repo, `docs/integration/identity-contract.md`, section 9).

## How it works

- A small Node service (`server.mjs`, no dependencies) runs under PM2 as `ooa-sso-<app>` on 127.0.0.1
  (docs 3111, downloads 3112).
- nginx asks it before every page (`auth_request /_sso/check`). A 401 shows its sign-in page instead of the page
  (200 at `/`, 401 elsewhere). The site's files stay plain files.
- Sign-in: authorization code with PKCE, `state` and `nonce`, bound to the browser by a short cookie. The ID token is
  checked (signature with .com's keys, issuer, audience, time, nonce, verified e-mail). The refresh token is sealed
  with `SSO_KEY` (AES-256-GCM) in the session file; the browser only gets a random session cookie
  (`ooa_sso_<app>`, HttpOnly, Secure, SameSite=Lax).
- Every 15 minutes (at the next page) the refresh token is used. Signed out on .com, switched off, or access removed:
  the session ends. .com unreachable: the session goes on for at most 60 minutes. A session not used for 14 days ends.
- Sign-out: `/_sso/signout` (a button) ends the session, revokes the token and goes on to .com's sign-out. .com signs
  people out here through `POST /api/sso/backchannel-logout` (by `sid` or `sub`, each token once).
- Open without signing in: `/_sso/*` (sign-in, callback, sign-out, the page's look), the sign-out call from .com, and
  `/robots.txt` (list nothing). Every answer carries `X-Robots-Tag: noindex, nofollow`.

## Files

| File | What it is |
|---|---|
| `server.mjs` | The service. Settings from the environment (the settings file). |
| `oidc.mjs` | Sealing, the .com client, the ID token check: a copy of the tested functions in portal-core's `modules/sso.mjs` (Store and Support repos). Keep them the same. |
| `assets/` | The page's look: logo, CSS, fonts (same look as the portals). |
| `nginx/sso.conf` | The nginx rules; `sso-gate.sh` writes `/etc/nginx/snippets/ooa-portal-sso-<app>.conf` from it. |
| `sso-gate.sh` | Root script: `on`, `off`, `status`. |
| `sync-sso-gate.sh` | Runs in the deploy workflow: brings the service files to the server and reloads it (once it is on). |
| `test.mjs` | The service against a fake oneofficeautomation.com (`node --test`). |
| `test-sso-gate.sh` | With a real nginx 1.24: gate on, then single sign-on on (gate out in the same change), signed out, signed in, path tricks, off. CI runs both. |

## Settings file

`/srv/portals/<app>/shared/sso.env`, owned by the deploy user, mode 600. Values only on the server. The static
portals have no `shared` folder at first: `install -d -o deploy -g deploy -m 750 /srv/portals/<app>/shared`.

```
SSO_PORTAL=docs
SSO_SITE_NAME=Docs
SSO_BASE_URL=https://docs.oneofficeautomation.com
SSO_ISSUER=https://oneofficeautomation.com
SSO_CLIENT_ID=docs
SSO_CLIENT_SECRET=<from: node scripts/identity-client.mjs secret docs, in the Website's folder; shown once>
SSO_KEY=<openssl rand -hex 32, made on the server>
SSO_PORT=3111
SSO_DATA=/srv/portals/docs/shared/sso-sessions.json
SSO_ADMIN_EMAILS=<owner e-mail; docs only, for /admin-notes/; empty = nobody>
SSO_PAGES=<signed-in (default) or public; see "Public pages">
```

The registry entry on .com (admin → Portals → the portal): sign-in return address `https://<app>.oneofficeautomation.com/_sso/callback`,
after sign-out `https://<app>.oneofficeautomation.com/_sso/signed-out`, sign-out call
`https://<app>.oneofficeautomation.com/api/sso/backchannel-logout`. Then switch the entry on.

## Public pages

`SSO_PAGES=public` in the settings file, then `sudo bash sso-gate.sh on <app>`: the site's pages open for everyone,
while the owner-only notes still ask for the owner's sign-in and the sign-in service keeps answering. `sso-gate.sh`
leaves out the two lines of `nginx/sso.conf` marked `# pages-signed-in`, writes `# pages: public` at the top of the
rules file, and checks that a content page opens and `/admin-notes/` still gives the sign-in page; if either answer is
wrong, the site file and the rules as they were are put back. `sso-gate.sh status` shows `ON (public)` or
`ON (signed-in)`. Back: `SSO_PAGES=signed-in` (or delete the line) and `on` again. Any other value is refused before
anything changes.

The pages still carry `X-Robots-Tag: noindex` and robots.txt still lists nothing, so search engines do not list
them; letting them in is a separate choice. Decided 16 Dec 2026: docs is public (customers read it without an account;
the product's Help links open it directly).

## Owner-only notes (`/admin-notes/`, docs)

A small part of the docs site for the owner alone: the credentials and keys maps (names, places and what each does;
**never passwords or key values**, which stay in a password manager). The notes are written in a **private** repository
(not this public one), turned into plain HTML there, and copied by its deploy to `/srv/portals/docs/admin-notes/` on
the VPS, outside the site's release folder. This repository only holds the lock.

Who gets in (`/_sso/check-admin`, every request): a person who is **Admin on docs** (admin → Portals on .com), signed in
with **Employee sign in** (an employee account and two-step sign-in), and whose e-mail is in **`SSO_ADMIN_EMAILS`** in
`sso.env`. Signed out: the sign-in page. Anyone else: an "Owner only" page that offers Employee sign-in. The employee
mark is checked again every 15 minutes with .com; losing the Admin role, the employee account or the access closes the
notes at once. Nobody gets in while `SSO_ADMIN_EMAILS` is empty, or while the sign-in service is down (nginx's check
fails, so nothing is shown). With single sign-on off, `/admin-notes/` does not exist on the site (404). Every answer
is `no-store`, `noindex`, and cannot be framed; there is no folder listing.

Switching it on (once, as root, after this repository's change is deployed):

```
# 1. name the owner (comma-separated e-mails of oneofficeautomation.com accounts)
echo 'SSO_ADMIN_EMAILS=<your e-mail>' >> /srv/portals/docs/shared/sso.env
# 2. reinstall the nginx rules (makes /srv/portals/docs/admin-notes, owned by deploy, group www-data, mode 2750)
sudo bash sso-gate.sh on docs
```

Then give your own account the Admin role on docs (admin → Portals), sign in on docs with **Employee sign in**, and open
`https://docs.oneofficeautomation.com/admin-notes/`. The private repository's README says how notes are published.

How notes reach the server: the private repository has its **own SSH key** for the `deploy` user (private
repositories cannot use this organisation's secrets on its GitHub plan). On the VPS that key is locked to
[`publish-admin-notes.sh`](publish-admin-notes.sh) by a forced command, so it cannot open a shell or run anything else:

```
install -D -m 755 publish-admin-notes.sh /srv/portals/bin/publish-admin-notes.sh
# one line in /home/deploy/.ssh/authorized_keys (back the file up first):
command="/srv/portals/bin/publish-admin-notes.sh",restrict ssh-ed25519 AAAA... admin-notes-publish
```

The script takes a `.tar.gz` of the built notes on stdin (at most 20 MB), refuses anything but plain `.html` and `.css`
files with simple names directly in the archive (no links, sub-folders, scripts or hidden files), requires
`index.html`, and replaces the contents of `/srv/portals/docs/admin-notes/` with pages readable by `deploy` and nginx
only. `test-publish-notes.sh` checks it; CI runs it. To withdraw the key, delete its line from `authorized_keys`.

## Switching

```
sudo bash sso-gate.sh on docs      # service + nginx; the owner-only gate of the site goes out in the same change
sudo bash sso-gate.sh status
sudo bash sso-gate.sh off docs     # the site is PUBLIC afterwards: run deploy/vps/gate/gate.sh on docs to close it
```

Undo after a bad change: `sso-gate.sh off <app>` and `gate.sh on <app>`; the site file as it was is in
`/etc/nginx/ooa-portal-backups/`.
