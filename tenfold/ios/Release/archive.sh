#!/bin/bash
# Run from tenfold/ios after xcodegen generate. Does not sign or upload.
set -euo pipefail
build=${1:?Specify a positive build number}
[[ "$build" =~ ^[1-9][0-9]{0,3}$ ]] || exit 2
xcodebuild -version
sdk=$(xcrun --sdk iphoneos --show-sdk-version)
if (( ${sdk%%.*} < 26 )); then
  echo 'Select Xcode with the iOS 26 SDK or newer' >&2
  exit 1
fi
out=$(mktemp -d "${RUNNER_TEMP:-${TMPDIR:-/tmp}}/tenfold-archive.XXXXXXXX")
archive="$out/Tenfold.xcarchive"
xcodebuild -quiet -project Tenfold.xcodeproj -scheme Tenfold -configuration Release \
  -destination 'generic/platform=iOS' -archivePath "$archive" \
  -derivedDataPath "$out/DerivedData" CURRENT_PROJECT_VERSION="$build" \
  CODE_SIGNING_ALLOWED=NO archive
python3 Release/check.py "$archive/Products/Applications/Tenfold.app" "$build"
echo "Unsigned archive: $archive"
