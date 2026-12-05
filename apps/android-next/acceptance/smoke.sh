#!/usr/bin/env bash
set -euo pipefail
out=apps/android-next/app/build/acceptance
mkdir -p "$out"
capture() {
  adb shell dumpsys activity activities > "$out/activities.txt" || true
  adb logcat -d -t 2000 > "$out/logcat.txt" || true
  adb exec-out screencap -p > "$out/screen.png" || true
}
trap capture EXIT
adb shell input keyevent KEYCODE_WAKEUP
adb shell wm dismiss-keyguard
adb install -r apps/android-next/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -W -n com.eazinvoice.foundation/.MainActivity
for i in $(seq 1 30); do
  adb shell rm -f /sdcard/dev01.xml
  if adb shell uiautomator dump /sdcard/dev01.xml >/dev/null && adb shell cat /sdcard/dev01.xml > "$out/workspace.xml"; then
    if grep -q 'Synthetic fixture' "$out/workspace.xml" && grep -q 'Dashboard' "$out/workspace.xml" && grep -q 'Sample Company A' "$out/workspace.xml"; then
      echo "Android fixture launch and initial workspace verified"
      exit 0
    fi
  fi
  sleep 2
done
cat "$out/workspace.xml" >&2 || true
echo "Expected Android fixture workspace not rendered" >&2
exit 1
