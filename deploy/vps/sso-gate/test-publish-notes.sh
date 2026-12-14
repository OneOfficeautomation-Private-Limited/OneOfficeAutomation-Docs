#!/usr/bin/env bash
# Tests publish-admin-notes.sh (the notes' publish key's forced command) in a scratch folder. CI runs it.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
W="$(mktemp -d)"; trap 'rm -rf "$W"' EXIT
export ADMIN_NOTES_DIR="$W/notes"
FAILS=0
ok() { echo "  ok    $1"; }
bad() { echo "  FAIL  $1"; FAILS=$((FAILS + 1)); }
pack() { (cd "$1" && tar -czf - .); }
run() { bash "$HERE/publish-admin-notes.sh" >"$W/out" 2>&1; }

echo "==> publish-admin-notes.sh"
if pack "$W" | run; then bad "works without the notes folder"; else grep -q "No $ADMIN_NOTES_DIR" "$W/out" && ok "refuses when the notes folder is missing" || bad "wrong message: $(cat "$W/out")"; fi
mkdir -p "$ADMIN_NOTES_DIR"; echo old > "$ADMIN_NOTES_DIR/old.html"

mkdir -p "$W/good"; echo '<p>index</p>' > "$W/good/index.html"; echo '<p>h</p>' > "$W/good/hostinger.html"; echo 'body{}' > "$W/good/notes.css"
if pack "$W/good" | run; then ok "publishes .html and .css"; else bad "good pages refused: $(cat "$W/out")"; fi
[ "$(ls "$ADMIN_NOTES_DIR" | tr '\n' ' ')" = "hostinger.html index.html notes.css " ] && ok "replaces the old pages" || bad "folder holds: $(ls -A "$ADMIN_NOTES_DIR")"
[ ! -e "$ADMIN_NOTES_DIR/.incoming" ] && ok "leaves no work folder" || bad ".incoming left"
[ "$(stat -c %a "$ADMIN_NOTES_DIR/index.html")" = 640 ] && ok "pages are 640 (owner and group read only)" || bad "mode $(stat -c %a "$ADMIN_NOTES_DIR/index.html")"

refused() { # <what> <folder>
  if pack "$2" | run; then bad "$1 was accepted"; else ok "refuses $1"; fi
  [ -f "$ADMIN_NOTES_DIR/hostinger.html" ] && [ ! -e "$ADMIN_NOTES_DIR/.incoming" ] || bad "$1: the published pages were changed"
}
mkdir -p "$W/js"; cp "$W/good/"* "$W/js/"; echo 'alert(1)' > "$W/js/x.js"; refused "a script file" "$W/js"
mkdir -p "$W/sub/inner"; cp "$W/good/"* "$W/sub/"; echo x > "$W/sub/inner/a.html"; refused "a sub-folder" "$W/sub"
mkdir -p "$W/link"; cp "$W/good/"* "$W/link/"; ln -s /etc/passwd "$W/link/passwd.html"; refused "a link" "$W/link"
mkdir -p "$W/name"; cp "$W/good/"* "$W/name/"; echo x > "$W/name/Bad Name.html"; refused "an odd file name" "$W/name"
mkdir -p "$W/dot"; cp "$W/good/"* "$W/dot/"; echo x > "$W/dot/.htaccess"; refused "a hidden file" "$W/dot"
mkdir -p "$W/noindex"; echo x > "$W/noindex/a.html"; refused "pages without index.html" "$W/noindex"
# a link built straight into the archive (does not depend on the local tar)
python3 - "$W/link2.tgz" <<'PY'
import sys, tarfile, io
with tarfile.open(sys.argv[1], 'w:gz') as t:
    for n in ('index.html', 'notes.css'):
        d = b'x'; i = tarfile.TarInfo('./' + n); i.size = len(d); t.addfile(i, io.BytesIO(d))
    i = tarfile.TarInfo('./passwd.html'); i.type = tarfile.SYMTYPE; i.linkname = '/etc/passwd'; t.addfile(i)
PY
if run < "$W/link2.tgz"; then bad "a link inside the archive was accepted"; else ok "refuses a link inside the archive"; fi
[ -f "$ADMIN_NOTES_DIR/hostinger.html" ] && [ ! -e "$ADMIN_NOTES_DIR/passwd.html" ] || bad "link case: the published pages were changed"
if head -c 20000100 /dev/zero | run; then bad "an upload over 20 MB was accepted"; else grep -q "20 MB" "$W/out" && ok "refuses an upload over 20 MB" || bad "wrong message: $(cat "$W/out")"; fi
if printf 'not a tar' | run; then bad "junk was accepted"; else ok "refuses junk"; fi
# a path that tries to leave the folder
mkdir -p "$W/esc"; cp "$W/good/"* "$W/esc/"
(cd "$W/esc" && tar -czf "$W/esc.tgz" --transform 's#^\./hostinger.html#../../escaped.html#' ./index.html ./hostinger.html ./notes.css 2>/dev/null) || true
if run < "$W/esc.tgz"; then :; fi
[ ! -e "$W/escaped.html" ] && [ ! -e "$(dirname "$W")/escaped.html" ] && ok "nothing is written outside the folder" || bad "a file escaped the folder"

if [ "$FAILS" -gt 0 ]; then echo "!! $FAILS check(s) failed"; exit 1; fi
echo "==> All checks passed."
