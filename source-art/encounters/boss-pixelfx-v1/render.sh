#!/bin/sh
# Pass the upstream pixelfx checkout as $1. Only verified render modules are imported.
set -eu
dir=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
node "$dir/render.mjs" "$1" >"$tmp/impact.rgba"
ffmpeg -loglevel error -f rawvideo -pixel_format rgba -video_size 136x144 -i "$tmp/impact.rgba" -vf "scale=68:72:flags=lanczos,pad=136:72:34:0:color=black@0" -pix_fmt rgba -f rawvideo "$tmp/small.rgba"
ffmpeg -loglevel error -y -f rawvideo -pixel_format rgba -video_size 136x72 -i "$tmp/small.rgba" -vf tile=1x8 -frames:v 1 "$dir/impact.png"
python3 "$dir/pack.py"
