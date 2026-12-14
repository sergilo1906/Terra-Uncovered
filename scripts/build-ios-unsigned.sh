#!/usr/bin/env bash
# Compila per a iPhone físic i empaqueta l'app sense signar. La signatura es fa al PC.
set -euo pipefail
cd "$(dirname "$0")/.."
export TERRA_STANDALONE=1 TERRA_BETA=1
shopt -s nullglob
workspaces=(ios/*.xcworkspace)
if [[ ${#workspaces[@]} -ne 1 ]]; then
  echo "Expected exactly one iOS workspace" >&2
  exit 1
fi
workspace="${workspaces[0]}"
scheme="$(basename "$workspace" .xcworkspace)"
derived="$PWD/dist/ios-personal-build"
output="$PWD/dist/ios-personal"
mkdir -p "$output"
xcodebuild -workspace "$workspace" -scheme "$scheme" \
  -configuration Release -sdk iphoneos -destination 'generic/platform=iOS' \
  -derivedDataPath "$derived" CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO \
  CODE_SIGN_IDENTITY="" build
apps=("$derived"/Build/Products/Release-iphoneos/*.app)
if [[ ${#apps[@]} -ne 1 ]]; then
  echo "Expected exactly one device app" >&2
  exit 1
fi
app="${apps[0]}"
plist="$app/Info.plist"
identifier="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$plist")"
[[ "$identifier" == "app.terrauncovered.mobile" ]]
# Validem la versió de l'IPA contra la configuració del commit que s'ha compilat.
[[ "$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$plist")" == "$(node -p 'require("./app.json").expo.version')" ]]
[[ "$(/usr/libexec/PlistBuddy -c 'Print :CFBundleVersion' "$plist")" == "$(node -p 'require("./app.json").expo.ios.buildNumber')" ]]
/usr/libexec/PlistBuddy -c 'Print :CFBundleSupportedPlatforms' "$plist" | grep -qw iPhoneOS
/usr/libexec/PlistBuddy -c 'Print :UIBackgroundModes' "$plist" | grep -qw location
executable="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleExecutable' "$plist")"
lipo -archs "$app/$executable" | grep -qw arm64
test -s "$app/main.jsbundle"
staging="$(mktemp -d)"
trap 'rm -rf "$staging"' EXIT
mkdir "$staging/Payload"
ditto "$app" "$staging/Payload/$(basename "$app")"
rm -f "$output/Terra-Uncovered.ipa"
ditto -c -k --keepParent "$staging/Payload" "$output/Terra-Uncovered.ipa"
cd "$output"
unzip -tq Terra-Uncovered.ipa
shasum -a 256 Terra-Uncovered.ipa > SHA256SUMS.txt
echo "Unsigned device IPA ready for local signing; installation is not verified."
