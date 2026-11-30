#!/usr/bin/env bash
# Crea dist/SoporteLoL-<versión>-portable.exe: un solo archivo con la app dentro.
set -e
cd "$(dirname "$0")/.."
VER=$(node -p "require('./package.json').version")
rm -f build/launcher/payload.zip
(cd dist/win-unpacked && zip -q -r -6 ../../build/launcher/payload.zip .)
sha256sum build/launcher/payload.zip | cut -c1-12 > build/launcher/payload.id
(cd build/launcher && GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "-H windowsgui -s -w" -o ../../dist/SoporteLoL-$VER-portable.exe .)
node build/set-exe-icon.mjs "dist/SoporteLoL-$VER-portable.exe" "$VER"
rm -f build/launcher/payload.zip
ls -la "dist/SoporteLoL-$VER-portable.exe"
