#!/usr/bin/env bash
# Render every PlantUML source used by the report into report/figures/<category>/.
# Requires plantuml and GraphViz (dot) on PATH; verify with `plantuml -version` and
# `plantuml -testdot`. Run from anywhere: the script resolves its own directory.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(cd "$here/.." && pwd)"
dpi="${PLANTUML_DPI:-200}"

if ! command -v plantuml >/dev/null 2>&1; then
  echo "plantuml not found on PATH" >&2
  exit 1
fi
if ! plantuml -testdot >/dev/null 2>&1; then
  echo "GraphViz dot is not available to PlantUML" >&2
  exit 1
fi

for category in usecase activity sequence design; do
  src="$here/$category"
  out="$root/figures/$category"
  [ -d "$src" ] || continue
  mkdir -p "$out"
  count=0
  for file in "$src"/*.puml; do
    [ -e "$file" ] || continue
    plantuml -tpng -Sdpi="$dpi" -o "$out" "$file"
    count=$((count + 1))
  done
  # A uniform white border keeps every label clear of the canvas edge, which the
  # PDF scaling otherwise turns into an apparently clipped left or top margin.
  padder=""
  if command -v magick >/dev/null 2>&1; then
    padder=magick
  elif command -v convert >/dev/null 2>&1; then
    padder=convert
  fi
  if [ -n "$padder" ]; then
    for png in "$out"/*.png; do
      [ -e "$png" ] && "$padder" "$png" -bordercolor white -border 40 "$png"
    done
  else
    echo "note: ImageMagick not found; PNGs are rendered without the safety border" >&2
  fi
  echo "rendered $count diagram(s) from $category at ${dpi} dpi -> figures/$category"
done
