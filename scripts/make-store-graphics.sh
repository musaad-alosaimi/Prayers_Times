#!/bin/sh
# Renders the store icon and feature graphic. Requires rsvg-convert and ImageMagick.
set -eu
cd "$(dirname "$0")/.."
out=store/graphics
mkdir -p "$out"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

magick assets/images/icon.png -resize 512x512 "$out/icon-512.png"
magick assets/images/icon.png -resize 216x216 "$out/icon-216-appgallery.png"

emblem=$(magick assets/images/splash-icon.png -resize 420x420 png:- | base64 | tr -d '\n')
cat > "$tmp/feature.svg" <<SVG
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1024" height="500" viewBox="0 0 1024 500">
<defs><linearGradient id="sky" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="#17685E"/><stop offset="1" stop-color="#04242B"/>
</linearGradient></defs>
<rect width="1024" height="500" fill="url(#sky)"/>
<g fill="#fff" fill-opacity="0.7"><circle cx="90" cy="70" r="3"/><circle cx="300" cy="40" r="2"/><circle cx="520" cy="90" r="3"/><circle cx="690" cy="45" r="2"/><circle cx="960" cy="120" r="3"/><circle cx="60" cy="300" r="2"/></g>
<image x="40" y="40" width="420" height="420" xlink:href="data:image/png;base64,$emblem"/>
<g fill="#fff" text-anchor="middle" font-family="Helvetica Neue, Arial">
<text x="720" y="225" font-size="68" font-weight="700" font-family="Geeza Pro">مواقيت الصلاة</text>
<text x="720" y="305" font-size="52" font-weight="700">Prayer Times</text>
<text x="720" y="362" font-size="28" fill="#F2C14E">Prayer times · Qibla · Azkar</text>
</g>
</svg>
SVG
rsvg-convert "$tmp/feature.svg" -o "$tmp/feature.png"
# Google Play rejects a feature graphic with transparency.
magick "$tmp/feature.png" -background '#04242B' -alpha remove -alpha off "$out/feature-graphic-1024x500.png"
