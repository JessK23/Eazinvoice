#!/usr/bin/env bash
set -euo pipefail
adb install -r apps/android-next/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -W -n com.eazinvoice.foundation/.MainActivity
for i in $(seq 1 20); do
  adb shell uiautomator dump /sdcard/dev01.xml >/dev/null
  adb shell cat /sdcard/dev01.xml > /tmp/dev01.xml
  if grep -q 'Synthetic fixture' /tmp/dev01.xml && grep -q 'Dashboard' /tmp/dev01.xml && grep -q 'Sample Company A' /tmp/dev01.xml; then
    echo "Android fixture launch and initial workspace verified"
    exit 0
  fi
  sleep 2
done
echo "Expected Android fixture workspace not rendered" >&2
exit 1
