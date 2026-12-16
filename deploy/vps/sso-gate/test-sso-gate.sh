#!/usr/bin/env bash
# Tests the single sign-on in front of a static portal (sso-gate.sh, nginx/sso.conf, server.mjs) with a real nginx 1.24
# as on the server. It makes a scratch copy of this repository's portal site the way certbot leaves it, puts the
# owner-only gate on (gate.sh), then switches single sign-on on (which takes the gate out in the same change), asks what
# a stranger, a signed-in person and a search engine would get, and switches it off again.
# Needs nginx, curl, openssl and node. CI runs it; on a PC: bash deploy/vps/sso-gate/test-sso-gate.sh
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../../.." && pwd)"
GATE_HERE="$REPO/deploy/vps/gate"
CONF="$(ls "$REPO"/deploy/vps/nginx/*.conf | head -n 1)"   # this repository's portal site
APP="$(basename "$CONF" .conf)"
HOST="$APP.oneofficeautomation.com"
HTTPS=8443
HTTP=8080
W="$(mktemp -d)"
UP_PID=""
cleanup() {
  if [ -f "$W/svc.pid" ]; then kill "$(cat "$W/svc.pid")" 2>/dev/null || true; fi
  nginx -p "$W" -c "$W/nginx.conf" -e "$W/error.log" -s stop 2>/dev/null || true
  if [ -n "$UP_PID" ]; then kill "$UP_PID" 2>/dev/null || true; fi
  rm -rf "$W"
}
trap cleanup EXIT

case "$APP" in
  docs)      KIND=static; PROBE=/latest/ ;;
  downloads) KIND=static; PROBE=/index.html ;;
  support)   KIND=node; PORT=3101; PROBE=/help ;;
  store)     KIND=node; PORT=3102; PROBE=/items ;;
  *) echo "Unknown portal $APP" >&2; exit 2 ;;
esac
echo "==> Testing single sign-on for $APP ($CONF) with $(nginx -v 2>&1)"

# --- a scratch nginx with the site as certbot leaves it ---------------------------------------------------------
mkdir -p "$W/sites-available" "$W/sites-enabled" "$W/snippets" "$W/conf.d" "$W/tmp" "$W/srv/$APP/current" \
  "$W/srv/$APP/holding" "$W/up"
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj "/CN=$HOST" -keyout "$W/key.pem" -out "$W/cert.pem" 2>/dev/null
cat > "$W/nginx.conf" <<EOF
worker_processes 1;
pid $W/nginx.pid;
events { worker_connections 64; }
http {
    include /etc/nginx/mime.types;
    default_type application/octet-stream;
    access_log off;
    client_body_temp_path $W/tmp/body;
    proxy_temp_path $W/tmp/proxy;
    fastcgi_temp_path $W/tmp/fastcgi;
    uwsgi_temp_path $W/tmp/uwsgi;
    scgi_temp_path $W/tmp/scgi;
    include $W/conf.d/*.conf;
    include $W/sites-enabled/*;
}
EOF
SITE="$W/sites-available/ooa-portal-$APP"
{
  sed -e '/^[[:space:]]*listen[[:space:]]/d' -e "s#/srv/portals/$APP#$W/srv/$APP#g" "$CONF" |
    awk -v cert="$W/cert.pem" -v key="$W/key.pem" -v port="$HTTPS" '
      { line[NR] = $0 }
      END {
        for (i = NR; i > 0; i--) if (line[i] ~ /^}/) { last = i; break }
        for (i = 1; i <= NR; i++) {
          if (i == last) {
            print ""
            print "    listen " port " ssl; # managed by Certbot"
            print "    ssl_certificate " cert "; # managed by Certbot"
            print "    ssl_certificate_key " key "; # managed by Certbot"
          }
          print line[i]
        }
      }'
  cat <<EOF

server {
    if (\$host = $HOST) {
        return 301 https://\$host\$request_uri;
    } # managed by Certbot

    listen $HTTP;
    server_name $HOST;
    return 404; # managed by Certbot
}
EOF
} > "$SITE"
ln -s "$SITE" "$W/sites-enabled/ooa-portal-$APP"
cp "$SITE" "$W/site.original"

# the portal's content: pages that only the owner may see
echo '<p>REAL HOME</p>' > "$W/srv/$APP/current/index.html"
echo '<p>not here</p>' > "$W/srv/$APP/current/404.html"
mkdir -p "$W/srv/$APP/current/latest"
echo '<p>REAL CONTENT</p>' > "$W/srv/$APP/current/latest/index.html"
echo 'Back soon' > "$W/srv/$APP/holding/holding.html"
if [ "$KIND" = node ]; then
  echo '<p>REAL HOME</p>' > "$W/up/index.html"
  echo '<p>REAL CONTENT</p>' > "$W/up/help"
  echo '<p>REAL CONTENT</p>' > "$W/up/items"
  python3 -m http.server "$PORT" --bind 127.0.0.1 --directory "$W/up" >/dev/null 2>&1 &
  UP_PID=$!
fi
case "$APP" in downloads) WANT_PROBE='REAL HOME' ;; *) WANT_PROBE='REAL CONTENT' ;; esac

nginx -p "$W" -c "$W/nginx.conf" -e "$W/error.log"
for i in $(seq 1 20); do
  curl -sk -o /dev/null --resolve "$HOST:$HTTPS:127.0.0.1" "https://$HOST:$HTTPS/robots.txt" && break
  sleep 0.25
done


GATE_ENV=(GATE_TESTING=1 GATE_SITES_DIR="$W/sites-available" GATE_SNIPPETS_DIR="$W/snippets" GATE_CONFD_DIR="$W/conf.d"
  GATE_BACKUP_DIR="$W/backups" GATE_NGINX_CONF="$W/nginx.conf" GATE_DIR="$W/gate" GATE_HTTPS_PORT="$HTTPS"
  "GATE_NGINX=nginx -p $W -c $W/nginx.conf -e $W/error.log"
  "GATE_RELOAD=nginx -p $W -c $W/nginx.conf -e $W/error.log -s reload" "GATE_CURL_EXTRA=-k")
export SSO_TESTING=1 SSO_SITES_DIR="$W/sites-available" SSO_SNIPPETS_DIR="$W/snippets" SSO_BACKUP_DIR="$W/backups" \
  SSO_PORTALS_DIR="$W/srv" SSO_HTTPS_PORT="$HTTPS" SSO_CURL_EXTRA="-k" \
  SSO_NGINX="nginx -p $W -c $W/nginx.conf -e $W/error.log" SSO_RELOAD="nginx -p $W -c $W/nginx.conf -e $W/error.log -s reload"

# a stand-in for PM2: start, reload and delete the service with node
mkdir -p "$W/bin"
cat > "$W/bin/pm2" <<PM2
#!/usr/bin/env bash
case "\$1" in
  describe) [ -f "$W/svc.pid" ] && kill -0 "\$(cat "$W/svc.pid")" 2>/dev/null ;;
  start) pm_exec_path="\$2" node --env-file="$W/srv/$APP/shared/sso.env" "$W/bin/wrapper.cjs" >"$W/svc.log" 2>&1 & echo \$! > "$W/svc.pid" ;;
  reload) kill "\$(cat "$W/svc.pid")"; sleep 0.3; pm_exec_path="$W/srv/$APP/sso-gate/server.mjs" node --env-file="$W/srv/$APP/shared/sso.env" "$W/bin/wrapper.cjs" >>"$W/svc.log" 2>&1 & echo \$! > "$W/svc.pid" ;;
  delete) if [ -f "$W/svc.pid" ]; then kill "\$(cat "$W/svc.pid")"; rm -f "$W/svc.pid"; fi ;;
  save) ;;
esac
PM2
chmod +x "$W/bin/pm2"
# like PM2's ProcessContainerFork.js: argv[1] is the wrapper, the file to run is in pm_exec_path
echo 'import(require("url").pathToFileURL(process.env.pm_exec_path).href);' > "$W/bin/wrapper.cjs"
export PATH="$W/bin:$PATH"

case "$APP" in docs) SPORT=3111 ;; downloads) SPORT=3112 ;; esac
mkdir -p "$W/srv/$APP/shared"
SESS="$W/srv/$APP/shared/sso-sessions.json"
cat > "$W/srv/$APP/shared/sso.env" <<ENVF
SSO_PORTAL=$APP
SSO_SITE_NAME=Test $APP
SSO_BASE_URL=https://$HOST
SSO_ISSUER=https://oneofficeautomation.com
SSO_CLIENT_ID=$APP
SSO_CLIENT_SECRET=test-secret
SSO_KEY=$(openssl rand -hex 32)
SSO_PORT=$SPORT
SSO_DATA=$SESS
SSO_ADMIN_EMAILS=owner@b.c
ENVF
# a signed-in person: a session in the session file (the service reads it at start)
TOKEN="test-session-token-1234567890"
KEYHASH="$(printf '%s' "$TOKEN" | sha256sum | cut -d' ' -f1)"
NOWMS="$(($(date +%s) * 1000))"
# and the owner: Admin on the portal, employee sign-in with two steps, named in SSO_ADMIN_EMAILS (the owner-only notes)
OTOKEN="test-owner-token-0987654321"
OKEYHASH="$(printf '%s' "$OTOKEN" | sha256sum | cut -d' ' -f1)"
printf '{"sessions":{"%s":{"sub":"s1","sid":"sid1","email":"a@b.c","role":"Member","refresh":"v1.x.y.z","idToken":"x","nextCheck":%s,"unreachableSince":null,"at":%s,"usedAt":%s},"%s":{"sub":"s2","sid":"sid2","email":"owner@b.c","role":"Admin","staff":true,"refresh":"v1.x.y.z","idToken":"x","nextCheck":%s,"unreachableSince":null,"at":%s,"usedAt":%s}},"logins":{},"seen":{}}' \
  "$KEYHASH" "$((NOWMS + 3600000))" "$NOWMS" "$NOWMS" "$OKEYHASH" "$((NOWMS + 3600000))" "$NOWMS" "$NOWMS" > "$SESS"
COOKIE="ooa_sso_$APP=$TOKEN"
OCOOKIE="ooa_sso_$APP=$OTOKEN"

FAILS=0
H="$W/headers"; B="$W/body"
get() { # <path> [cookie] [extra curl options]: status code; headers in $H, body in $B
  local c=()
  if [ -n "${2:-}" ]; then c=(-H "Cookie: $2"); fi
  # shellcheck disable=SC2086
  curl -sk -D "$H" -o "$B" -w '%{http_code}' --max-time 10 "${c[@]}" ${3:-} --resolve "$HOST:$HTTPS:127.0.0.1" "https://$HOST:$HTTPS$1" || true
}
check() { # <what> <status got> <status wanted> [body must hold] [headers must hold]
  local ok=1
  [ "$2" = "$3" ] || ok=0
  if [ -n "${4:-}" ] && ! grep -q -- "$4" "$B"; then ok=0; fi
  if [ -n "${5:-}" ] && ! grep -qi -- "$5" "$H"; then ok=0; fi
  if [ "$ok" = 1 ]; then echo "  ok    $1"; else echo "  FAIL  $1 (got $2, wanted $3${4:+, body with \"$4\"}${5:+, header \"$5\"})"; FAILS=$((FAILS + 1)); fi
}
refuse() { if grep -q REAL "$B"; then echo "  FAIL  $1 (got $2 with content)"; FAILS=$((FAILS + 1)); else echo "  ok    $1 ($2)"; fi; }
case "$APP" in downloads) PAGE=/index.html ;; *) PAGE=/latest/ ;; esac
PAGE_ENC="$(printf '%s' "$PAGE" | sed 's#/#%2F#g')"

echo "==> The owner-only gate first (as on the server today)"
printf 'test-owner:%s\n' "$(printf '%s\n' 'Test-Pass-1234' | openssl passwd -6 -stdin)" > "$W/htpasswd.tmp"
env "${GATE_ENV[@]}" bash "$GATE_HERE/gate.sh" on "$APP" >/dev/null
cp "$W/htpasswd.tmp" "$W/gate/htpasswd"
check "gate on: a content page asks for the owner sign-in" "$(get "$PAGE")" 401 "" "WWW-Authenticate: Basic"

echo "==> Single sign-on on (takes the gate out in the same change)"
bash "$HERE/sso-gate.sh" on "$APP"
check "no gate lines left in the site" "$(grep -c '; # ooa-portal-gate$' "$SITE" || true)" 0
check "one sign-on line in the site" "$(grep -c '; # ooa-portal-sso$' "$SITE")" 1

echo "==> Signed out"
check "content page: the sign-in page" "$(get "$PAGE")" 401 "Customer or partner sign in"
refuse "content page gives nothing away" "$(get "$PAGE")"
get "$PAGE" >/dev/null
if grep -qi 'WWW-Authenticate' "$H"; then echo "  FAIL  a browser sign-in box is still asked for"; FAILS=$((FAILS + 1)); else echo "  ok    no browser sign-in box"; fi
check "the sign-in button carries the page" "$(get "$PAGE")" 401 "next=$PAGE_ENC"
check "noindex header" "$(get "$PAGE")" 401 "" "X-Robots-Tag: noindex"
if [ "$APP" = downloads ]; then check "front page: the sign-in page, 200" "$(get /)" 200 "data-ooa-sso"; fi
check "unknown page: the sign-in page, nothing given away" "$(get /no-such-page)" 401 "data-ooa-sso"
check "robots.txt: list nothing" "$(get /robots.txt)" 200 "Disallow: /"
check "the page's look" "$(get /_sso/assets/sso.css)" 200 "Poppins"
check "sign-out call open (GET is not it)" "$(get /api/sso/backchannel-logout)" 404
code="$(get /api/sso/backchannel-logout '' "-X POST -d logout_token=bad")"
if [ "$code" = 400 ] || [ "$code" = 503 ]; then echo "  ok    a bad sign-out token is refused ($code)"; else echo "  FAIL  bad sign-out token answered $code"; FAILS=$((FAILS + 1)); fi
refuse "/_sso/../ does not reach content" "$(get "/_sso/..$PAGE" '' --path-as-is)"
refuse "/_sso/..%2F does not reach content" "$(get "/_sso/..%2F..$PAGE" '' --path-as-is)"
refuse "/robots.txt/.. does not reach content" "$(get "/robots.txt/..$PAGE" '' --path-as-is)"
refuse "/_sso/check from outside gives nothing" "$(get /_sso/check)"
refuse "an unknown session" "$(get "$PAGE" "ooa_sso_$APP=wrong-token")"
refuse "the owner gate password no longer opens it" "$(get "$PAGE" '' '-u test-owner:Test-Pass-1234')"
code="$(curl -s -o /dev/null -w '%{http_code}' --resolve "$HOST:$HTTP:127.0.0.1" "http://$HOST:$HTTP$PAGE" || true)"
check "port 80 still sends to HTTPS" "$code" 301

echo "==> Signed in"
check "content page" "$(get "$PAGE" "$COOKIE")" 200 "REAL"
check "the site's own security headers are kept" "$(get "$PAGE" "$COOKIE")" 200 "" "Content-Security-Policy"

echo "==> Owner-only notes (/admin-notes/)"
NOTES="$W/srv/$APP/admin-notes"
check "sso-gate.sh made the notes folder" "$([ -d "$NOTES" ] && echo yes)" yes
printf '<!doctype html><title>n</title><p>OWNERNOTE index</p>' > "$NOTES/index.html"
printf '<!doctype html><title>n</title><p>OWNERNOTE hostinger</p>' > "$NOTES/hostinger.html"
secret() { if grep -q OWNERNOTE "$B"; then echo "  FAIL  $1 (got $2 with a note)"; FAILS=$((FAILS + 1)); else echo "  ok    $1 ($2)"; fi; }
check "signed out: the sign-in page" "$(get /admin-notes/)" 401 "Customer or partner sign in"
secret "signed out gives no note" "$(get /admin-notes/hostinger.html)"
check "signed in, not the owner: Owner only" "$(get /admin-notes/hostinger.html "$COOKIE")" 403 "Owner only"
secret "not the owner gives no note" "$(get /admin-notes/hostinger.html "$COOKIE")"
check "  ... and offers Employee sign-in back to the note" "$(get /admin-notes/hostinger.html "$COOKIE")" 403 "next=%2Fadmin-notes%2Fhostinger.html&amp;as=staff"
check "  ... and still reads the rest of the site" "$(get "$PAGE" "$COOKIE")" 200 "REAL"
check "the owner: the notes' front page" "$(get /admin-notes/ "$OCOOKIE")" 200 "OWNERNOTE index"
check "the owner: a note" "$(get /admin-notes/hostinger.html "$OCOOKIE")" 200 "OWNERNOTE hostinger"
check "  ... never cached" "$(get /admin-notes/hostinger.html "$OCOOKIE")" 200 "" "Cache-Control: no-store"
check "  ... not for search engines" "$(get /admin-notes/hostinger.html "$OCOOKIE")" 200 "" "X-Robots-Tag: noindex"
check "  ... no framing" "$(get /admin-notes/hostinger.html "$OCOOKIE")" 200 "" "X-Frame-Options: DENY"
check "the owner: an unknown note" "$(get /admin-notes/nothing.html "$OCOOKIE")" 404
check "the owner: no folder listing" "$(get /admin-notes/ "$OCOOKIE")" 200 "OWNERNOTE index"
rm "$NOTES/index.html"
check "  ... not even without an index page" "$(get /admin-notes/ "$OCOOKIE")" 403
printf '<!doctype html><title>n</title><p>OWNERNOTE index</p>' > "$NOTES/index.html"
code="$(get "/admin-notes/../shared/sso.env" "$OCOOKIE" --path-as-is)"
if grep -q SSO_KEY "$B"; then echo "  FAIL  /admin-notes/../ reached the settings file"; FAILS=$((FAILS + 1)); else echo "  ok    /admin-notes/../ does not reach the settings file ($code)"; fi
code="$(get "/admin-notes..%2Fshared%2Fsso.env" "$OCOOKIE" --path-as-is)"
if grep -q SSO_KEY "$B"; then echo "  FAIL  /admin-notes..%2F reached the settings file"; FAILS=$((FAILS + 1)); else echo "  ok    /admin-notes..%2F does not reach the settings file ($code)"; fi
secret "/_sso/check-admin from outside gives nothing" "$(get /_sso/check-admin "$OCOOKIE")"
check "  ... it is internal only" "$(get /_sso/check-admin "$OCOOKIE")" 404

echo "==> On again changes nothing"
bash "$HERE/sso-gate.sh" on "$APP" >/dev/null
check "one sign-on line in the site" "$(grep -c '; # ooa-portal-sso$' "$SITE")" 1
check "still signed in after the service restart" "$(get "$PAGE" "$COOKIE")" 200 "REAL"

echo "==> Public pages (SSO_PAGES=public): the pages open for everyone, the owner-only notes do not"
printf 'SSO_PAGES=public\n' >> "$W/srv/$APP/shared/sso.env"
bash "$HERE/sso-gate.sh" on "$APP"
check "one sign-on line in the site" "$(grep -c '; # ooa-portal-sso$' "$SITE")" 1
check "signed out: a content page opens" "$(get "$PAGE")" 200 "REAL"
check "  ... with the site's own security headers" "$(get "$PAGE")" 200 "" "Content-Security-Policy"
check "  ... still not for search engines (a separate choice)" "$(get "$PAGE")" 200 "" "X-Robots-Tag: noindex"
check "signed out: the notes are the sign-in page" "$(get /admin-notes/hostinger.html)" 401 "Customer or partner sign in"
secret "signed out gives no note" "$(get /admin-notes/hostinger.html)"
check "signed in, not the owner: Owner only" "$(get /admin-notes/hostinger.html "$COOKIE")" 403 "Owner only"
secret "not the owner gives no note" "$(get /admin-notes/hostinger.html "$COOKIE")"
check "the owner: a note" "$(get /admin-notes/hostinger.html "$OCOOKIE")" 200 "OWNERNOTE hostinger"
check "the sign-in service still answers" "$(get /_sso/assets/sso.css)" 200 "Poppins"
refuse "/_sso/check from outside gives nothing" "$(get /_sso/check)"
check "status names the mode" "$(bash "$HERE/sso-gate.sh" status | grep -c "ON (public)")" 1
sed -i 's/^SSO_PAGES=public$/SSO_PAGES=signed-in/' "$W/srv/$APP/shared/sso.env"
bash "$HERE/sso-gate.sh" on "$APP" >/dev/null
check "back to signed-in: a content page is the sign-in page" "$(get "$PAGE")" 401 "Customer or partner sign in"
printf 'SSO_PAGES=everyone\n' >> "$W/srv/$APP/shared/sso.env"
if bash "$HERE/sso-gate.sh" on "$APP" >/dev/null 2>&1; then echo "  FAIL  SSO_PAGES=everyone was taken"; FAILS=$((FAILS + 1)); else echo "  ok    an unknown SSO_PAGES is refused"; fi
check "  ... and the site still asks for a sign-in" "$(get "$PAGE")" 401 "Customer or partner sign in"
sed -i '/^SSO_PAGES=/d' "$W/srv/$APP/shared/sso.env"

echo "==> Off"
bash "$HERE/sso-gate.sh" off "$APP"
check "no sign-on line left" "$(grep -c '; # ooa-portal-sso$' "$SITE" || true)" 0
check "content page is public again" "$(get "$PAGE")" 200 "REAL"
secret "the notes are not public with the sign-in off" "$(get /admin-notes/hostinger.html)"

if [ "$FAILS" -gt 0 ]; then
  echo "!! $FAILS check(s) failed. nginx error log:"; tail -n 30 "$W/error.log" || true
  echo "!! service log:"; tail -n 30 "$W/svc.log" || true
  exit 1
fi
echo "==> All checks passed for $APP."
