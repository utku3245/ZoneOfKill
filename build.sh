#!/usr/bin/env bash
# ZoneOfKill derleme betiği
#   dist/ZoneOfKill-win32-x64/  -> Windows uygulaması
#   build/ZoneOfKill.zip        -> tam oyun (yeni oyuncular için)
#   build/game.asar             -> otomatik güncelleme dosyası (sadece oyun kodu)
set -euo pipefail
cd "$(dirname "$0")"
VER=$(node -p "require('./package.json').version")
rm -rf dist build && mkdir -p build
npx @electron/packager . ZoneOfKill --platform=win32 --arch=x64 --out=dist --overwrite \
  --ignore="node_modules/three/(examples|src)" --ignore="node_modules/three/build/three\.(cjs|webgpu|tsl|core|module\.min)" --ignore="node_modules/peerjs/dist/.*\.map$" \
  --ignore="^/(dist|build|updates)" --ignore="^/build\.sh$" \
  --electron-version="$(node -p "require('electron/package.json').version")"
# Güncelleme paketi: sadece oyunun kendisi
STAGE=$(mktemp -d)
cp index.html game.js tex.js icon.png "$STAGE/"
cp -r vendor "$STAGE/"
mkdir -p "$STAGE/node_modules/three/build" "$STAGE/node_modules/peerjs/dist"
cp node_modules/three/build/three.module.js "$STAGE/node_modules/three/build/"
cp node_modules/peerjs/dist/peerjs.min.js "$STAGE/node_modules/peerjs/dist/"
echo "{\"version\":\"$VER\"}" > "$STAGE/version.json"
npx @electron/asar pack "$STAGE" build/game.asar
rm -rf "$STAGE"
# Repodaki güncelleme klasörü (oyunlar buradan güncellenir)
rm -rf updates && mkdir -p updates
cp build/game.asar "updates/game-$VER.asar"
SIZE=$(stat -c %s build/game.asar); SHA=$(sha256sum build/game.asar | cut -d' ' -f1)
echo "{\"version\":\"$VER\",\"file\":\"game-$VER.asar\",\"size\":$SIZE,\"sha256\":\"$SHA\"}" > updates/latest.json
# İndirme zip'i (GitHub tek dosyada 100 MB sınırı: sadece Türkçe/İngilizce dil dosyaları, lisans metni ayrı)
(cd dist && rm -rf ZoneOfKill && cp -r ZoneOfKill-win32-x64 ZoneOfKill \
  && find ZoneOfKill/locales -type f ! -name 'en-US.pak' ! -name 'tr.pak' -delete \
  && mv ZoneOfKill/LICENSES.chromium.html ../build/ \
  && zip -qr9 ../build/ZoneOfKill.zip ZoneOfKill)
ls -lh build/
echo "Sürüm: v$VER"
