#!/usr/bin/env bash
# Builds the store packages into release/:
#   *.aab for Google Play, *.apk for Huawei AppGallery.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ ! -f credentials/keystore.properties ]; then
  echo "No upload key. Run scripts/make-upload-key.sh first, or see README.md to use an existing key." >&2
  exit 1
fi

export JAVA_HOME="${JAVA_HOME:-$(/usr/libexec/java_home -v 17)}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
export NODE_ENV=production

version=$(node -p "require('./app.json').expo.version")
code=$(node -p "require('./app.json').expo.android.versionCode")

npx expo prebuild --platform android --clean --no-install
cd android
./gradlew bundleRelease --console=plain
mkdir -p ../release
cp app/build/outputs/bundle/release/app-release.aab "../release/prayer-times-$version-$code-google-play.aab"
# Huawei phones are ARM only, which keeps the APK small.
./gradlew assembleRelease -PreactNativeArchitectures=armeabi-v7a,arm64-v8a --console=plain
cp app/build/outputs/apk/release/app-release.apk "../release/prayer-times-$version-$code-appgallery.apk"
cd ..

apksigner=$(ls -d "$ANDROID_HOME"/build-tools/*/apksigner | sort -V | tail -1)
"$apksigner" verify --print-certs "release/prayer-times-$version-$code-appgallery.apk" | head -4
ls -lh release/
