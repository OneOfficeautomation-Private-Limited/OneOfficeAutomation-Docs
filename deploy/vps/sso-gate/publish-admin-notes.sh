#!/usr/bin/env bash
# The only thing the owner-only notes' publish key can do on the VPS (README.md, "Owner-only notes"). It is installed as
# a forced command in the deploy user's authorized_keys, so whatever the SSH client asks for, this script runs instead:
#   command="/srv/portals/bin/publish-admin-notes.sh",restrict ssh-ed25519 AAAA... admin-notes-publish
# It reads a .tar.gz of the built notes on stdin (at most 20 MB), accepts only plain .html and .css files with simple names,
# and replaces the contents of the notes folder. No shell, no other command, no other folder.
set -euo pipefail
D="${ADMIN_NOTES_DIR:-/srv/portals/docs/admin-notes}"
if [ ! -d "$D" ]; then cat > /dev/null; echo "No $D: run sso-gate.sh on docs first." >&2; exit 1; fi
umask 027
N="$D/.incoming"
rm -rf "$N"
mkdir "$N"
trap 'rm -rf "$D/.incoming"' EXIT
A="$N/upload.tgz"
head -c 20000001 > "$A"
if [ "$(stat -c %s "$A")" -gt 20000000 ]; then echo "Refused: more than 20 MB." >&2; exit 1; fi
# before unpacking: every entry must be a plain file, or the top folder itself (no links, devices or sub-folders)
if ! LIST="$(tar -tvzf "$A" 2>/dev/null)"; then echo "Refused: not a readable .tar.gz of the notes." >&2; exit 1; fi
if printf '%s\n' "$LIST" | grep -v -e '^-' -e '^d[^ ]* .* \./$' -e '^$' | grep -q .; then
  echo "Refused: only .html and .css files with simple names, nothing else." >&2; exit 1
fi
mkdir "$N/x"
if ! tar -xzf "$A" -C "$N/x" --no-same-owner --no-same-permissions 2>/dev/null; then
  echo "Refused: not a readable .tar.gz of the notes." >&2; exit 1
fi
rm -f "$A"
N="$N/x"
# only plain files directly in the folder, named like page.html or notes.css
BAD="$(find "$N" -mindepth 1 \( ! -type f -o ! -regex '.*/[a-z0-9-]+\.\(html\|css\)' -o -path "$N/*/*" \) -print | head -n 5)"
if [ -n "$BAD" ]; then echo "Refused: only .html and .css files with simple names, nothing else." >&2; exit 1; fi
if [ ! -f "$N/index.html" ]; then echo "Refused: index.html is missing." >&2; exit 1; fi
find "$D" -mindepth 1 -maxdepth 1 ! -name .incoming -exec rm -rf {} +
mv "$N"/* "$D"/
echo "Published: $(cd "$D" && ls | tr '\n' ' ')"
