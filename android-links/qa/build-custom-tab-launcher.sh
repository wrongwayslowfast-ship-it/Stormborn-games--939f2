#!/usr/bin/env bash
set -euo pipefail
OUT=/tmp/worlds-qa-launcher
SDK="$ANDROID_HOME/platforms/android-34/android.jar"
BT="$ANDROID_HOME/build-tools/34.0.0"
mkdir -p "$OUT/classes" "$OUT/dex"
cat >"$OUT/AndroidManifest.xml" <<'XML'
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="com.stormborn.qa">
 <uses-sdk android:minSdkVersion="23" android:targetSdkVersion="34"/>
 <application android:label="Worlds QA launcher">
  <activity android:name=".MainActivity" android:exported="true"/>
 </application>
</manifest>
XML
cat >"$OUT/MainActivity.java" <<'JAVA'
package com.stormborn.qa;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
public class MainActivity extends Activity {
 @Override public void onCreate(Bundle state) {
  super.onCreate(state);
  Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("https://stormborngames.netlify.app/restore-app.html?qa-customtab=1"));
  i.setPackage("com.android.chrome");
  Bundle extras = new Bundle();
  extras.putBinder("android.support.customtabs.extra.SESSION", null);
  i.putExtras(extras);
  startActivity(i);
  finish();
 }
}
JAVA
javac -source 8 -target 8 -classpath "$SDK" -d "$OUT/classes" "$OUT/MainActivity.java"
"$BT/d8" --lib "$SDK" --output "$OUT/dex" "$OUT/classes/com/stormborn/qa/MainActivity.class"
"$BT/aapt" package -f -M "$OUT/AndroidManifest.xml" -I "$SDK" -F "$OUT/unsigned.apk"
(cd "$OUT/dex" && zip -q "$OUT/unsigned.apk" classes.dex)
"$BT/zipalign" -f 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"
keytool -genkeypair -keystore "$OUT/qa.jks" -storepass android -keypass android -alias qa -keyalg RSA -keysize 2048 -validity 7 -dname "CN=Disposable Worlds QA"
"$BT/apksigner" sign --ks "$OUT/qa.jks" --ks-pass pass:android --key-pass pass:android --out "$OUT/launcher.apk" "$OUT/aligned.apk"
