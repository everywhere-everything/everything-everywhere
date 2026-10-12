#!/usr/bin/env bash
# Cut a drawing out of a photo along a hand-traced polygon, keeping its paper border like a sticker.
# Use when colour masks fail, e.g. paint that matches the card it is glued to.
# Usage: scripts/art/cutout-polygon.sh <photo> <outline.txt> <output.png>
#   outline.txt holds "x,y x,y ..." in the auto-oriented photo scaled to 1200 px on its long side.
set -euo pipefail
photo=$1 outline=$2 output=$3
root=$(cd "$(dirname "$0")/../.." && pwd)
work="$root/.local/tmp/cutout"
mkdir -p "$work"
# sips reads HEIC; -auto-orient applies the phone's rotation so outline coordinates match what you see.
sips -s format png -Z 1200 "$photo" --out "$work/source.png" >/dev/null
magick "$work/source.png" -auto-orient "$work/upright.png"
size=$(magick identify -format '%wx%h' "$work/upright.png")
# Shrink the outline slightly so no backing card shows at the edge.
magick -size "$size" xc:black -fill white -draw "polygon $(cat "$outline")" -morphology Erode Disk:7 -blur 0x1.2 "$work/mask.png"
# Lift greyish photo paper towards the game's warm paper colour.
magick "$work/upright.png" -level 4%,82% -color-matrix "1.04 0 0  0 1.0 0  0 0 0.9" -modulate 100,118 \
  "$work/mask.png" -alpha off -compose copy_opacity -composite -trim +repage -resize x300 -strip "$output"
echo "Wrote $output"
