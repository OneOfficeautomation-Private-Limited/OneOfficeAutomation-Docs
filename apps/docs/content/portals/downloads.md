---
title: "Using the Downloads portal"
description: "Download the installers your licence covers, read the release notes and check each file."
---

The Downloads portal, https://downloads.oneofficeautomation.com, has every published release of One CommandCenter,
OneAgentStudio and OneRunner: the setup packages, the release notes and a checksum for each file.

## Download a release

1. **Sign in** with your oneofficeautomation.com account ([your account](account.md)).
2. **Choose the release.** The newest is first; a sandbox preview is marked as one.
3. **Press Download** beside the file. Files your company's licences cover download straight away.
   **Request access** instead of Download means none of the licences linked to your e-mail covers that file (for
   example a file for another edition): ask your company's administrator or your partner.
4. **Check the file** before you install it. Each file's SHA-256 is on the page; on Windows run
   `certutil -hashfile FILE SHA256`, on Linux `sha256sum FILE`. With an installed release,
   `ooa release verify` checks every file against the signed list
   ([upgrades and releases](../infrastructure/10-upgrades-releases-and-patching.md)).

A licence counts while it is active, expiring or in its grace days. A change in the Licences portal (a new contact, a
new licence) is seen by Downloads within 10 minutes.

## What changed in a release

Each release has its notes: what is new, what was fixed and what to check before upgrading, also as PDF and Word
files.

## Downloads from scripts

Scripts that fetch releases use a **download key** instead of a person's sign-in. Your company's administrator makes
one in the Licences portal, on the customer's page under **Download keys**, and can revoke it there.

| The script gets | What it means |
|---|---|
| `401 Unknown or revoked download key` | The key is wrong or was revoked, or the customer is no longer active |
| `403 Not in the licence of …` | The customer's licences do not cover that file |

## If something goes wrong

| You see | What to do |
|---|---|
| The sign-in page | Your account has no access to Downloads yet: see [your account](account.md) |
| **Request access** | Your licences do not cover the file; ask your administrator or partner |
| "Your licences could not be checked" | Try again in a minute |
| "Not on this server yet" | Raise a ticket in [Support](support.md) |
