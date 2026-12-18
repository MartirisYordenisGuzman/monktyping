#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
APP_NAME="Monktyping"
APP_BUNDLE="$ROOT_DIR/${APP_NAME}.app"
CONTENTS="$APP_BUNDLE/Contents"
MACOS_DIR="$CONTENTS/MacOS"
RES_DIR="$CONTENTS/Resources"
ICONSET_DIR="$ROOT_DIR/.build_icon/AppIcon.iconset"

echo "Building ${APP_NAME}.app..."

rm -rf "$APP_BUNDLE" "$ROOT_DIR/.build_icon"
mkdir -p "$MACOS_DIR" "$RES_DIR"

MODULE_CACHE="/tmp/monktyping-module-cache"
mkdir -p "$MODULE_CACHE"

# 1. Compile native macOS Swift executable (AppKit + WebKit)
CLANG_MODULE_CACHE_PATH="$MODULE_CACHE" swiftc \
  -O \
  -module-cache-path "$MODULE_CACHE" \
  -target arm64-apple-macosx14.0 \
  -framework AppKit \
  -framework WebKit \
  "$ROOT_DIR/macos/Sources/Monktyping/main.swift" \
  -o "$MACOS_DIR/$APP_NAME"

# 2. Bundle web application assets
cp -R "$ROOT_DIR/web" "$RES_DIR/web"

# 3. Generate macOS AppIcon.icns directly
CLANG_MODULE_CACHE_PATH="$MODULE_CACHE" swift -module-cache-path "$MODULE_CACHE" "$ROOT_DIR/macos/generate_icon.swift" "$RES_DIR/AppIcon.icns"

# 4. Create Info.plist
cat > "$CONTENTS/Info.plist" << 'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>en</string>
  <key>CFBundleExecutable</key>
  <string>Monktyping</string>
  <key>CFBundleIconFile</key>
  <string>AppIcon</string>
  <key>CFBundleIdentifier</key>
  <string>com.monktyping.app</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>Monktyping</string>
  <key>CFBundleDisplayName</key>
  <string>Monktyping</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>1.0.0</string>
  <key>CFBundleVersion</key>
  <string>1</string>
  <key>LSMinimumSystemVersion</key>
  <string>14.0</string>
  <key>NSHighResolutionCapable</key>
  <true/>
  <key>NSPrincipalClass</key>
  <string>NSApplication</string>
</dict>
</plist>
EOF

# 5. Ad-hoc sign so macOS launches cleanly
codesign --force --deep --sign - "$APP_BUNDLE" 2>/dev/null || true

echo "Done! Built native app at: $APP_BUNDLE"
