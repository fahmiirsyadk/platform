#!/bin/sh
# Menyalakan n8n di dalam kontainernya. Kredensial dan workflow dari folder ini dipasang lebih dulu,
# hanya kalau berkasnya berubah sejak terakhir dipasang, supaya ubahan di layar n8n tidak tertimpa setiap kali menyala.
set -e
cd /reroute
tanda=/home/node/.n8n/reroute.sha256
isi=$(cat kredensial.json workflow/*.json | sha256sum)
if [ "$(cat "$tanda" 2>/dev/null)" != "$isi" ]; then
  if [ ! -e "$tanda" ]; then
    # Kunci enkripsinya baru dibuat saat n8n menyala pertama kali, dan tanpa itu kredensialnya ditolak.
    # Di port lain, supaya belum dianggap siap.
    N8N_PORT=5677 n8n start & n8n=$!
    until wget -q --spider http://127.0.0.1:5677/healthz/readiness 2>/dev/null; do kill -0 $n8n; sleep 1; done
    kill $n8n; wait $n8n || true
  fi
  n8n import:credentials --input=kredensial.json
  n8n import:workflow --separate --input=workflow
  # Setiap perintah n8n butuh belasan detik untuk menyala, jadi ketiganya diaktifkan bersamaan.
  n8n publish:workflow --id=reroutePesan0001 & pesan=$!
  n8n publish:workflow --id=rerouteLapor0001 & lapor=$!
  n8n publish:workflow --id=rerouteRekap0001
  wait $pesan
  wait $lapor
  echo "$isi" > "$tanda"
fi
exec /docker-entrypoint.sh "$@"
