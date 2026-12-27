#!/usr/bin/env bash
# Ikon landmark 3D untuk tiap destinasi: model di build.js, dirender Blender lewat Baku (`ba`), lalu
# digabung menjadi sprite WebP 16 frame di apps/web/public/places. Perlu: ba, ffmpeg.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
out=$here/../../apps/web/public/places
tmp=$(mktemp -d)
session=rent-place-icons
trap 'ba --session $session session.shutdown >/dev/null 2>&1 || true; rm -rf "$tmp"' EXIT

mkdir -p "$out"
ba --session $session session.reset --width 224 --height 224 --fps 24 >/dev/null
ba --session $session script.run --path "$here/build.js" >/dev/null
ba --session $session script.run --path "$here/frames.js" --params "{\"out\":\"$tmp\"}" --timeout_ms 1500000 >/dev/null
for dir in "$tmp"/*/; do
  slug=$(basename "$dir")
  ffmpeg -v error -y -start_number 1 -i "$dir/frame_%04d.png" -vf "format=rgba,tile=16x1:color=0x00000000" -frames:v 1 -c:v libwebp -quality 84 "$out/$slug.webp"
  ffmpeg -v error -y -i "$dir/frame_0001.png" -c:v libwebp -quality 88 "$out/$slug-diam.webp"
done

# Gambar besar 880px untuk halaman destinasi.
ba --session $session session.reset --width 880 --height 880 --fps 24 >/dev/null
ba --session $session script.run --path "$here/build.js" >/dev/null
ba --session $session script.run --path "$here/stills.js" --params "{\"out\":\"$tmp/besar\"}" --timeout_ms 900000 >/dev/null
for dir in "$tmp"/besar/*/; do
  ffmpeg -v error -y -i "$dir/frame_0001.png" -c:v libwebp -quality 86 "$out/$(basename "$dir")-besar.webp"
done
ls "$out" | wc -l
