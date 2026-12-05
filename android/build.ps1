# build.ps1 — bangun APK Al-Kalam tanpa Gradle (aapt2 + d8 + apksigner)
$ErrorActionPreference = "Stop"

$root   = Split-Path -Parent $PSScriptRoot          # quran-player
$proj   = $PSScriptRoot                              # quran-player/android
$sdk    = "C:\Android\Sdk"
$bt     = Join-Path $sdk "build-tools\36.0.0"
$plat   = Join-Path $sdk "platforms\android-35\android.jar"
$javaHome = $env:JAVA_HOME
if (-not $javaHome) { $javaHome = "C:\Program Files\Eclipse Adoptium\jdk-21.0.13.10002-hotspot" }
$javac  = Join-Path $javaHome "bin\javac.exe"
$keytool= Join-Path $javaHome "bin\keytool.exe"

$build  = Join-Path $proj "build"
$assets = Join-Path $proj "assets\www"
$dist   = Join-Path $root "dist"
$seven  = "C:\Program Files\7-Zip\7z.exe"

Write-Host "== bersihkan =="
if (Test-Path $build) { Remove-Item $build -Recurse -Force }
if (Test-Path $assets) { Remove-Item $assets -Recurse -Force }
New-Item -ItemType Directory -Path $build, $assets | Out-Null
New-Item -ItemType Directory -Path $dist -Force | Out-Null

Write-Host "== salin aset web =="
$skip = @("android", "dist", "tools", "node_modules", ".git", ".chrome-cache")
Get-ChildItem $root -Force | Where-Object {
    $skip -notcontains $_.Name -and $_.Name -notlike "preview-*" -and $_.Name -notlike "*.log"
} | ForEach-Object {
    Copy-Item $_.FullName -Destination $assets -Recurse -Force
}
# dist & tools tidak ikut; hapus bila tersalin
foreach ($x in @("dist", "tools")) {
    $p = Join-Path $assets $x
    if (Test-Path $p) { Remove-Item $p -Recurse -Force }
}
Write-Host ("   aset: " + ((Get-ChildItem $assets -Recurse -File | Measure-Object).Count) + " berkas")

Write-Host "== ikon =="
$icon = Join-Path $root "icons\icon-512.png"
$mip = Join-Path $proj "res\mipmap-xxhdpi"
New-Item -ItemType Directory -Path $mip -Force | Out-Null
Copy-Item $icon (Join-Path $mip "ic_launcher.png") -Force

Write-Host "== kompilasi resource (aapt2) =="
& (Join-Path $bt "aapt2.exe") compile --dir (Join-Path $proj "res") -o (Join-Path $build "res.zip")
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile gagal" }

& (Join-Path $bt "aapt2.exe") link `
    -o (Join-Path $build "base.apk") `
    -I $plat `
    --manifest (Join-Path $proj "AndroidManifest.xml") `
    -R (Join-Path $build "res.zip") `
    -A (Join-Path $proj "assets") `
    --min-sdk-version 24 --target-sdk-version 35 `
    --version-code 2 --version-name "1.0.1" `
    --auto-add-overlay
if ($LASTEXITCODE -ne 0) { throw "aapt2 link gagal" }

Write-Host "== kompilasi Java =="
$classes = Join-Path $build "classes"
New-Item -ItemType Directory -Path $classes -Force | Out-Null
& $javac -source 17 -target 17 -encoding UTF-8 -classpath $plat -d $classes `
    (Join-Path $proj "java\com\chandraokta\alkalam\MainActivity.java")
if ($LASTEXITCODE -ne 0) { throw "javac gagal" }

Write-Host "== dex (d8) =="
$dexDir = Join-Path $build "dex"
New-Item -ItemType Directory -Path $dexDir -Force | Out-Null
$classJar = Join-Path $build "classes.jar"
Push-Location $classes
& $seven a -tzip $classJar * | Out-Null
Pop-Location
& (Join-Path $bt "d8.bat") --lib $plat --min-api 24 --output $dexDir $classJar
if ($LASTEXITCODE -ne 0) { throw "d8 gagal" }

Write-Host "== masukkan classes.dex =="
& $seven a -tzip (Join-Path $build "base.apk") (Join-Path $dexDir "classes.dex") | Out-Null
if ($LASTEXITCODE -ne 0) { throw "gagal menambahkan classes.dex" }

Write-Host "== zipalign =="
$aligned = Join-Path $build "aligned.apk"
& (Join-Path $bt "zipalign.exe") -f -p 4 (Join-Path $build "base.apk") $aligned
if ($LASTEXITCODE -ne 0) { throw "zipalign gagal" }

Write-Host "== keystore =="
$ks = Join-Path $proj "alkalam.keystore"
if (-not (Test-Path $ks)) {
    & $keytool -genkeypair -v -keystore $ks -alias alkalam `
        -keyalg RSA -keysize 2048 -validity 10000 `
        -storepass android -keypass android `
        -dname "CN=Al-Kalam, OU=Personal, O=Al-Kalam, L=Indonesia, C=ID" | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "keytool gagal" }
}

Write-Host "== tanda tangan =="
$apk = Join-Path $dist "al-kalam.apk"
& (Join-Path $bt "apksigner.bat") sign --ks $ks --ks-pass pass:android --key-pass pass:android `
    --out $apk $aligned
if ($LASTEXITCODE -ne 0) { throw "apksigner gagal" }

Write-Host "== verifikasi =="
& (Join-Path $bt "apksigner.bat") verify --print-certs $apk
& (Join-Path $bt "aapt2.exe") dump badging $apk | Select-Object -First 6

$size = [Math]::Round((Get-Item $apk).Length / 1MB, 2)
Write-Host ""
Write-Host "APK siap: $apk ($size MB)"
