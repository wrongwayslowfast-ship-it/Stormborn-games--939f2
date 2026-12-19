#!/usr/bin/env bash
set -euo pipefail
PACKAGE=com.stormborn.worldpuzzles
HOST=stormborngames.netlify.app
APK=$(find /tmp/worlds-apk -type f -name '*.apk' -print -quit)
test -n "$APK"
adb install -r "$APK"
adb shell pm verify-app-links --re-verify "$PACKAGE"
# Android verifies domains asynchronously. Poll only within this diagnostic job.
for i in $(seq 1 12); do
  adb shell pm get-app-links "$PACKAGE" | tee /tmp/worlds-app-links.txt
  if grep -F "$HOST: verified" /tmp/worlds-app-links.txt; then break; fi
  sleep 10
done
# Use a deliberately fake code: never redeem any real player's credentials.
URL="https://$HOST/app-link#restore=AAAAAAAAAAAAAAAAAAAAAA.BBBBBBBBBBBBBBBBBBBBBB"
adb shell cmd package resolve-activity --brief -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d "$URL" | tee /tmp/worlds-resolve.txt
adb shell am force-stop "$PACKAGE"
adb shell am start -W -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d "$URL" -p "$PACKAGE" | tee /tmp/worlds-launch.txt
grep -F "$PACKAGE" /tmp/worlds-launch.txt
# Verify actual WebView has received the synthetic credential, not merely opened.
for i in $(seq 1 15); do
  adb shell uiautomator dump /sdcard/worlds-handoff.xml >/dev/null 2>&1 || true
  adb shell cat /sdcard/worlds-handoff.xml > /tmp/worlds-ui.xml || true
  if grep -Eq 'pairing code expired|Save link not accepted|Checking your existing game save|Could not reach your online save|Online save unavailable' /tmp/worlds-ui.xml; then
    echo 'Native app received the fake restore link and displayed a recovery state.'
    break
  fi
  sleep 2
done
grep -Eq 'pairing code expired|Save link not accepted|Checking your existing game save|Could not reach your online save|Online save unavailable' /tmp/worlds-ui.xml
grep -F "$HOST: verified" /tmp/worlds-app-links.txt
grep -F "$PACKAGE" /tmp/worlds-resolve.txt
