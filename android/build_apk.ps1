# -*- coding: utf-8 -*-
# بناء APK لتطبيق «الأوراد المختارة» باستخدام أدوات Android SDK مباشرة (بلا Gradle)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$site = Join-Path $root "site"
$android = $PSScriptRoot
$sdk = Join-Path $env:LOCALAPPDATA "Android\Sdk"
$bt = Join-Path $sdk "build-tools\34.0.0"
$platform = Join-Path $sdk "platforms\android-34\android.jar"
$jdk = "C:\Program Files\Eclipse Adoptium\jdk-21.0.13.10002-hotspot"
if (!(Test-Path (Join-Path $jdk "bin\javac.exe"))) { $jdk = $env:JAVA_HOME }
$env:JAVA_HOME = $jdk
$javac = Join-Path $jdk "bin\javac.exe"
$keytool = Join-Path $jdk "bin\keytool.exe"
$build = Join-Path $android "build"
$dist = Join-Path $root "dist"
$assets = Join-Path $android "assets\www"

if (Test-Path $build) { Remove-Item -Recurse -Force $build }
foreach ($d in @($build, (Join-Path $build "gen"), (Join-Path $build "classes"), (Join-Path $build "dex"), $dist, (Join-Path $android "assets"))) {
  New-Item -ItemType Directory -Force -Path $d | Out-Null
}
if (Test-Path $assets) { Remove-Item -Recurse -Force $assets }
New-Item -ItemType Directory -Force -Path $assets | Out-Null
Get-ChildItem $site -Force | Where-Object { $_.Name -notmatch '^_' } | ForEach-Object {
  Copy-Item $_.FullName -Destination $assets -Recurse -Force
}
$wwwCount = (Get-ChildItem $assets -Recurse -File).Count
Write-Host "www files: $wwwCount"

& python (Join-Path $root "tools\make_icons.py")
if ($LASTEXITCODE -ne 0) { throw "icons failed" }

& "$bt\aapt2.exe" compile --dir (Join-Path $android "res") -o (Join-Path $build "res.zip")
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed" }
# نمرّر مجلد assets الأب حتى تصبح المسارات داخل الحزمة assets/www/...
& "$bt\aapt2.exe" link -o (Join-Path $build "base.apk") -I $platform --manifest (Join-Path $android "AndroidManifest.xml") -R (Join-Path $build "res.zip") -A (Join-Path $android "assets") --java (Join-Path $build "gen") --auto-add-overlay --min-sdk-version 24 --target-sdk-version 34
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }

$sources = @((Join-Path $android "src\com\rifaee\awrad\MainActivity.java"), (Join-Path $build "gen\com\rifaee\awrad\R.java"))
& $javac -encoding UTF-8 -source 8 -target 8 -bootclasspath $platform -classpath $platform -d (Join-Path $build "classes") $sources
if ($LASTEXITCODE -ne 0) { throw "javac failed" }

$classes = @(Get-ChildItem (Join-Path $build "classes") -Recurse -Filter *.class | ForEach-Object { $_.FullName })
& "$bt\d8.bat" --lib $platform --min-api 24 --output (Join-Path $build "dex") @classes
if ($LASTEXITCODE -ne 0) { throw "d8 failed" }

& python (Join-Path $root "tools\add_dex.py") (Join-Path $build "base.apk") (Join-Path $build "dex\classes.dex") (Join-Path $build "unsigned.apk")
if ($LASTEXITCODE -ne 0) { throw "add dex failed" }

& "$bt\zipalign.exe" -f -p 4 (Join-Path $build "unsigned.apk") (Join-Path $build "aligned.apk")
if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }

$ks = Join-Path $android "rifaee-release.keystore"
if (!(Test-Path $ks)) {
  & $keytool -genkeypair -keystore $ks -alias rifaee -keyalg RSA -keysize 2048 -validity 10000 -storepass rifaee2026 -keypass rifaee2026 -dname "CN=Rifaee Book, OU=App, O=Rifaee, L=Damascus, C=SY"
  if ($LASTEXITCODE -ne 0) { throw "keytool failed" }
}
$out = Join-Path $dist "Al-Awrad-Al-Mukhtara-1.0.apk"
& "$bt\apksigner.bat" sign --ks $ks --ks-pass pass:rifaee2026 --key-pass pass:rifaee2026 --out $out (Join-Path $build "aligned.apk")
if ($LASTEXITCODE -ne 0) { throw "apksigner sign failed" }
& "$bt\apksigner.bat" verify --verbose $out
if ($LASTEXITCODE -ne 0) { throw "apksigner verify failed" }
Get-Item $out | Select-Object FullName, Length
