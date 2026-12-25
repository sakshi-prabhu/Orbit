#!/usr/bin/env bash
# Makes every app icon from the three drawings in public/icons/:
#   icon.svg           rounded corners: browser tab, Android, the install prompt
#   icon-maskable.svg  square: Android cuts its own shape (circle, squircle...),
#                      and iPhone rounds the corners itself
#   badge.svg          white shape only: the small icon in Android's status bar
# Run it after changing a drawing:  bash scripts/make-icons.sh
# Needs Google Chrome (to draw the SVG) and ImageMagick (to resize).
set -euo pipefail
cd "$(dirname "$0")/.."
icons=public/icons
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

# Chrome draws the SVG at 1024x1024. Its screenshot comes out shorter than the
# window, so the window is made taller and the picture cropped afterwards.
draw() {
  printf '<html><body style="margin:0"><img src="file://%s" width="1024" height="1024" style="display:block"></body></html>' "$PWD/$1" > "$tmp/page.html"
  google-chrome --headless=new --disable-gpu --hide-scrollbars --default-background-color=00000000 \
    --window-size=1024,1300 --screenshot="$tmp/shot.png" "file://$tmp/page.html" > /dev/null 2>&1
  convert "$tmp/shot.png" -crop 1024x1024+0+0 +repage "$2"
}

draw "$icons/icon.svg" "$tmp/icon.png"
draw "$icons/icon-maskable.svg" "$tmp/maskable.png"
draw "$icons/badge.svg" "$tmp/badge.png"

size() { convert "$1" -filter Lanczos -resize "$2x$2" -strip "$3"; }
size "$tmp/icon.png" 192 "$icons/icon-192.png"
size "$tmp/icon.png" 512 "$icons/icon-512.png"
size "$tmp/maskable.png" 512 "$icons/icon-maskable-512.png"
size "$tmp/badge.png" 96 "$icons/badge-96.png"
# Next.js puts these in every page's <head> by itself, because of where they are.
size "$tmp/maskable.png" 180 src/app/apple-icon.png
cp "$icons/icon.svg" src/app/icon.svg
convert "$tmp/icon.png" -filter Lanczos -define icon:auto-resize=48,32,16 src/app/favicon.ico

echo "Icons made:"
ls -la "$icons"/*.png src/app/apple-icon.png src/app/icon.svg src/app/favicon.ico
