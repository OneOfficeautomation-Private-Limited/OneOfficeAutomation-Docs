# Setting up docs.oneofficeautomation.com on the Hostinger VPS

These steps need you (accounts, DNS and the server's root login). They change nothing of the main website.

## 1. DNS in Hostinger hPanel

Domains > `oneofficeautomation.com` > DNS / Nameservers > Manage DNS records: an **A** record `docs` pointing at the VPS IP
address (the same as the main site's `@` record). Check from your PC: `nslookup docs.oneofficeautomation.com`.

## 2. On the VPS (root, once)

```
git clone https://github.com/OneOfficeautomation-Private-Limited/OneOfficeAutomation-Docs
cd OneOfficeAutomation-Docs/deploy/vps
sudo bash setup-portals.sh docs
sudo certbot --nginx -d docs.oneofficeautomation.com
```

Later changes to the setup: `git pull` in that folder and run `setup-portals.sh docs` again (it only adds what is missing).

## 3. GitHub secrets (OneOfficeAutomation-Docs > Settings > Secrets and variables > Actions)

The same values as the main website's deploy secrets (the same server and `deploy` user):

| Secret | Value |
|---|---|
| `VPS_HOST` | the server's IP address or host name |
| `VPS_USER` | `deploy` |
| `VPS_SSH_KEY` | the private deploy key (the main site's, or a new one added to `/home/deploy/.ssh/authorized_keys`) |
| `VPS_KNOWN_HOSTS` | output of `ssh-keyscan -p 22 <VPS_HOST>` |
| `VPS_PORT` | only if SSH is not on port 22 |

## 4. First deployment

Actions > **Deploy docs** > Run workflow (`deploy`, Platform ref `master`, or a release tag such as `v0.2.0`).
It takes about 10 minutes: it generates the pages from the Platform repository, builds the site and fails if any
Docs link the product shows has no page. After that it runs every night.

The product already links to `https://docs.oneofficeautomation.com/<version>/...`, so the links start working as soon as
this is live. `/` and `/latest/` go to the newest version.

**Servers without internet access:** a company can host the built site (`apps/docs/dist`, or the release archive from the
Deploy docs run) on its own web server at the root of a host name, for example `https://ooa-docs.example.local/`, and
point **Settings > General > Help links** at it.
