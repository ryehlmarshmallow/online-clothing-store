#!/usr/bin/env bash
# Shrink a report PDF by downsampling its embedded raster images.
#
# Text, vectors (PlantUML diagrams rendered as PNG still count as images),
# bookmarks, links and the page layout are untouched: only the embedded
# bitmap images are resampled to DPI and re-encoded as JPEG.
#
# Usage:
#   ./scripts/shrink-pdf.sh [source.pdf] [output.pdf]
#
# Defaults: main.pdf -> main-10mb.pdf at 170 dpi (~9.3 MiB for the 158-page report).
# The /ebook preset alone (150 dpi) lands near 7.2 MiB; 180 dpi overshoots 10 MB.
# Override with DPI=150 ./scripts/shrink-pdf.sh ...
set -euo pipefail

cd "$(dirname "$0")/.."

src="${1:-main.pdf}"
dst="${2:-main-10mb.pdf}"
dpi="${DPI:-170}"

command -v gs >/dev/null || { echo "Ghostscript (gs) is required." >&2; exit 1; }
[ -f "$src" ] || { echo "Source PDF not found: $src" >&2; exit 1; }

gs -sDEVICE=pdfwrite \
   -dCompatibilityLevel=1.7 \
   -dPDFSETTINGS=/ebook \
   -dColorImageResolution="$dpi" \
   -dGrayImageResolution="$dpi" \
   -dMonoImageResolution=400 \
   -dDetectDuplicateImages=true \
   -dNOPAUSE -dQUIET -dBATCH \
   -sOutputFile="$dst" "$src"

orig=$(stat -c %s "$src")
new=$(stat -c %s "$dst")
printf '%s: %s bytes -> %s: %s bytes (%.1f%%, images at %s dpi)\n' \
  "$src" "$orig" "$dst" "$new" \
  "$(awk -v n="$new" -v o="$orig" 'BEGIN { print 100 * n / o }')" "$dpi"
