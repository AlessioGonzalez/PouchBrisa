#!/bin/bash
# Pruebas, aplicación universal (Apple Silicon e Intel), firma local y ZIP.
set -euo pipefail
cd "$(dirname "$0")"
plutil -lint Resources/Info.plist
export PATH="$HOME/.cargo/bin:$PATH"
export MACOSX_DEPLOYMENT_TARGET=14.0
export CARGO_TARGET_DIR="$PWD/Engine/target"
(
    cd Engine
    cargo test --release --locked
    for arch in aarch64 x86_64; do
        cargo build --release --locked --target "$arch-apple-darwin"
    done
)
mkdir -p Bridge/lib
lipo -create Engine/target/{aarch64,x86_64}-apple-darwin/release/libpouchbrisa.a -output Bridge/lib/libpouchbrisa.a
# SwiftPM does not track changes to the archive behind -lpouchbrisa.
swift package clean
swift test
args=(-c release --arch arm64 --arch x86_64)
swift build "${args[@]}"
bin=$(swift build "${args[@]}" --show-bin-path)
app=build/PouchBrisa.app
icons=build/PouchBrisa.iconset
rm -rf "$app" "$icons" build/PouchBrisa-Mac.zip
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources" "$icons"
cp "$bin/PouchBrisa" "$app/Contents/MacOS/"
cp Resources/Info.plist "$app/Contents/"
for n in 16 32 128 256 512; do
    sips -z "$n" "$n" Resources/Icon.png --out "$icons/icon_${n}x${n}.png" >/dev/null
    sips -z "$((n*2))" "$((n*2))" Resources/Icon.png --out "$icons/icon_${n}x${n}@2x.png" >/dev/null
done
iconutil -c icns "$icons" -o "$app/Contents/Resources/PouchBrisa.icns"
rm -rf "$icons"
codesign --force --sign - --timestamp=none "$app"
codesign --verify --strict "$app"
archs=$(lipo -archs "$app/Contents/MacOS/PouchBrisa")
[[ "$archs" == *arm64* && "$archs" == *x86_64* ]] || { echo "Falta una arquitectura: $archs" >&2; exit 1; }
ditto -c -k --norsrc --noextattr --noacl --keepParent "$app" build/PouchBrisa-Mac.zip
echo "Listo: build/PouchBrisa.app y build/PouchBrisa-Mac.zip"
