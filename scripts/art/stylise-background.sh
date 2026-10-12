#!/usr/bin/env bash
# Turn a family photo into a faded ink-and-watercolour game background.
# Usage: scripts/art/stylise-background.sh <photo> [crop-top-fraction]
# Writes .local/family-art/background.png (ignored; family photos are never committed).
set -euo pipefail
photo=$1
top=${2:-0.145}
root=$(cd "$(dirname "$0")/../.." && pwd)
work="$root/.local/tmp/background"
mkdir -p "$work" "$root/.local/family-art"

# This ImageMagick build cannot read HEIC; macOS sips can.
sips -s format png "$photo" --out "$work/source.png" >/dev/null

# 16:9 crop; the top fraction places a shelf or floor near the game's ground line.
magick "$work/source.png" -auto-orient -gravity north -crop "100%x75%+0+%[fx:int(h*$top)]" +repage \
  -resize 1280x720^ -gravity north -extent 1280x720 "$work/crop.png"
# Watercolour: painterly smoothing, softened colour, faded towards the paper.
magick "$work/crop.png" -kuwahara 4 -modulate 128,85 -level 0%,92% -posterize 10 -blur 0x1.2 \
  \( -size 1280x720 xc:'#f7f2e7' \) +swap -compose blend -define compose:args=40,60 -composite "$work/wash.png"
# Ink: strong edges only, slightly thickened and kept light so the game's ink reads first.
magick "$work/crop.png" -colorspace gray -blur 0x1.5 -canny 0x1+8%+24% -morphology Dilate Disk:0.8 \
  -negate -evaluate multiply 1 +level 45%,100% "$work/ink.png"
magick "$work/wash.png" "$work/ink.png" -compose multiply -composite -strip "$root/.local/family-art/background.png"
echo "Wrote .local/family-art/background.png"
