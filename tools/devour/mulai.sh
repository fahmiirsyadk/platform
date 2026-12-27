#!/bin/sh
set -eu
hash=$(printf %s "$DEVOUR_KEY" | sha256sum | cut -d ' ' -f 1)
surat='"server": "mailpit:1025", "tls": "off"'
if [ -n "${RESEND_API_KEY:-}" ]; then surat="\"server\": \"smtp.resend.com:465\", \"tls\": \"implicit\", \"user\": \"resend\", \"password\": \"$RESEND_API_KEY\""; fi
umask 077
sed -e "s/\"server\": \"mailpit:1025\", \"tls\": \"off\"/$surat/" -e "s/pemantau@reroute.test/$MAIL_FROM/" -e "s/STAFF_EMAIL/$STAFF_EMAIL/" /reroute/pantau.json > /tmp/pantau.json
exec devour serve --listen 0.0.0.0:4318 --retention-days 14 --ingest-key-hash "$hash" --uptime /tmp/pantau.json
