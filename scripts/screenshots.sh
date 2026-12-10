#!/usr/bin/env bash
# Regenerates README (2x) and store (1280x800) screenshots from the demo page. Needs Google Chrome.
set -euo pipefail
cd "$(dirname "$0")/.."
CH="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
npx vite build --config demo/vite.config.ts >/dev/null
python3 -m http.server 4173 --bind 127.0.0.1 --directory .output/demo >/dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER' EXIT
sleep 1

cap() { # name query scale outdir [width height page]
  "$CH" --headless=new --disable-gpu --hide-scrollbars --force-prefers-reduced-motion \
    --force-device-scale-factor="$3" --window-size="${5:-1280},${6:-800}" --virtual-time-budget=4000 \
    --screenshot="$4/$1.png" "http://127.0.0.1:4173/${7:-index.html}?$2" 2>/dev/null
}
for target in "2 docs/screenshots" "1 store/screenshots"; do
  set -- $target
  cap 1-compare     "tab&compact&compare=2,4&layout=split&collapsed" "$1" "$2"
  cap 2-inline      "tab&compact&rev=2" "$1" "$2"
  cap 3-formatting  "tab&compact&rev=3" "$1" "$2"
  cap 4-source      "tab&compact&rev=4&mode=source&layout=split" "$1" "$2"
  cap 5-collapsed   "tab&compact&rev=4&collapsed" "$1" "$2"
done
cap popup "on" 2 docs/screenshots 332 236 popup.html
# Opera add-ons (612x408)
mkdir -p store/opera
cap 1-compare    "tab&compact&compare=2,4&layout=split&collapsed" 0.5 store/opera 1224 816
cap 2-inline     "tab&compact&rev=2" 0.5 store/opera 1224 816
cap 3-formatting "tab&compact&rev=3" 0.5 store/opera 1224 816
cap 5-collapsed  "tab&compact&rev=4&collapsed" 0.5 store/opera 1224 816
# App Store iPad 13" (2752x2064 landscape)
mkdir -p store/ipad
cap 1-compare    "tab&compact&compare=2,4&layout=split&collapsed" 2 store/ipad 1376 1032
cap 2-inline     "tab&compact&rev=2" 2 store/ipad 1376 1032
cap 3-formatting "tab&compact&rev=3" 2 store/ipad 1376 1032
cap 4-source     "tab&compact&rev=4&mode=source&layout=split" 2 store/ipad 1376 1032
"$CH" --headless=new --disable-gpu --hide-scrollbars --allow-file-access-from-files --window-size=440,280 \
  --screenshot=store/promo-tile-440x280.png "file://$PWD/assets/promo-tile.html" 2>/dev/null
rsvg-convert -w 128 -h 128 assets/store-icon.svg -o store/store-icon-128.png
rsvg-convert -w 64 -h 64 assets/icon.svg -o store/opera-icon-64.png
echo "Screenshots written to docs/screenshots and store/screenshots"
