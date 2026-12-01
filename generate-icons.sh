#!/bin/bash
# Generate PNG icons from the vector SVG
# Requires: rsvg-convert (from librsvg) or Inkscape CLI
# macOS: brew install librsvg
# Linux: sudo apt install librsvg2-bin

cd "$(dirname "$0")/icons"

for size in 16 32 48 128; do
  if command -v rsvg-convert &>/dev/null; then
    rsvg-convert -w $size -h $size icon.svg > icon-$size.png
  elif command -v inkscape &>/dev/null; then
    inkscape icon.svg --export-type=png --export-filename=icon-$size.png --export-width=$size --export-height=$size
  else
    echo "Install rsvg-convert or inkscape to generate PNGs"
    exit 1
  fi
  echo "Generated icon-${size}.png"
done
