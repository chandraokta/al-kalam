# build.ps1 — bangun APK Al-Kalam tanpa Gradle (aapt2 + d8 + apksigner)
# Catatan penting: aapt2 di Windows menulis nama entri aset dengan backslash,
# sehingga AssetManager tidak menemukan "www/index.html". Karena itu aset
# ditambahkan lewat 7-Zip (separator '/'), lalu diverifikasi sebelum signing.
$ErrorActionPreference = "Stop"

$root   = Split-Path -Parent $PSScriptRoot
$proj   = $PSScriptRoot
$sdk    = "C:\Android\Sdk"
$bt     = Join-Path $sdk "build-tools\36.0.0"
$plat   = Join-Path $sdk "platforms\android-35\android.jar"
$javaHome = $env:JAVA_HOME
if (-not $javaHome) { $javaHome = "C:\Program Files\Eclipse Adoptium\jdk-21.0.13.10002-hotspot" }
$javac  = Join-Path $javaHome "bin\javac.exe"
$keytool= Join-Path $javaHome "bin\keytool.exe"

$build  = Join-Path $proj "build"
$assets = Join-Path $proj "assets\www"
$stage  = Join-Path $build "stage"
$dist   = Join-Path $root "dist"
$seven  = "C:\Program Files\7-Zip\7z.exe"

Write-Host "== bersihkan =="
if (Test-Path $build) { Remove-Item $build -Recurse -Force }
if (Test-Path (Join-Path $proj "assets")) { Remove-Item (Join-Path $proj "assets") -Recurse -Force }
New-Item -ItemType Directory -Path $build, $assets -Force | Out-Null
New-Item -ItemType Directory -Path $dist -Force | Out-Null

Write-Host "== salin aset web (hanya yang dipakai) =="
foreach ($f in @("index.html", "manifest.webmanifest", "sw.js", "css", "js", "icons")) {
    $src = Join-Path $root $f
    if (Test-Path $src) { Copy-Item $src $assets -Recurse -Force }
}
$assetCount = (Get-ChildItem $assets -Recurse -File | Measure-Object).Count
Write-Host "   aset: $assetCount berkas"

Write-Host "== ikon =="
$mip = Join-Path $proj "res\mipmap-xxhdpi"
New-Item -ItemType Directory -Path $mip -Force | Out-Null
Copy-Item (Join-Path $root "icons\icon-512.png") (Join-Path $mip "ic_launcher.png") -Force

Write-Host "== kompilasi resource (aapt2, tanpa -A) =="
& (Join-Path $bt "aapt2.exe") compile --dir (Join-Path $proj "res") -o (Join-Path $build "res.zip")
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile gagal" }

& (Join-Path $bt "aapt2.exe") link `
    -o (Join-Path $build "base.apk") `
    -I $plat `
    --manifest (Join-Path $proj "AndroidManifest.xml") `
    -R (Join-Path $build "res.zip") `
    --min-sdk-version 24 --target-sdk-version 35 `
    --version-code 23 --version-name "1.3.2" `
    --auto-add-overlay
if ($LASTEXITCODE -ne 0) { throw "aapt2 link gagal" }

Write-Host "== kompilasi Java =="
$classes = Join-Path $build "classes"
New-Item -ItemType Directory -Path $classes -Force | Out-Null
& $javac -source 17 -target 17 -encoding UTF-8 -classpath $plat -d $classes `
    (Join-Path $proj "java\com\chandraokta\alkalam\MainActivity.java")
if ($LASTEXITCODE -ne 0) { throw "javac gagal" }

Write-Host "== dex (d8) =="
$deckDir = Join-Path $build "dex"
New-Item -ItemType Directory -Path $deckDir -Force | Out-Null
$classJar = Join-Path $build "classes.jar"
Push-Location $classes
& $seven a -tzip $classJar * | Out-Null
Pop-Location
& (Join-Path $bt "d8.bat") --lib $plat --min-api 24 --output $deckDir $classJar
if ($LASTEXITCODE -ne 0) { throw "d8 gagal" }

$apk = Join-Path $build "base.apk"

Write-Host "== masukkan classes.dex =="
& $seven a -tzip $apk (Join-Path $deckDir "classes.dex") | Out-Null
if ($LASTEXITCODE -ne 0) { throw "gagal menambahkan classes.dex" }

Write-Host "== masukkan aset (separator '/') =="
$stageAssets = Join-Path $stage "assets"
New-Item -ItemType Directory -Path (Join-Path $stageAssets "www") -Force | Out-Null
Copy-Item (Join-Path $assets "*") (Join-Path $stageAssets "www") -Recurse -Force
Push-Location $stage
& $seven a -tzip $apk "assets" -r | Out-Null
Pop-Location
if ($LASTEXITCODE -ne 0) { throw "gagal menambahkan aset" }

Write-Host "== verifikasi nama entri =="
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::OpenRead($apk)
$bad = @($zip.Entries | Where-Object { $_.FullName -like "*\*" })
$need = @($zip.Entries | Where-Object { $_.FullName -eq "assets/www/index.html" })
$zip.Dispose()
if ($bad.Count -gt 0) { throw ("entri dengan backslash: " + $bad[0].FullName) }
if ($need.Count -ne 1) { throw "assets/www/index.html tidak ditemukan di APK" }
Write-Host "   OK: assets/www/index.html ada, tanpa backslash"

Write-Host "== zipalign =="
$aligned = Join-Path $build "aligned.apk"
& (Join-Path $bt "zipalign.exe") -f -p 4 $apk $aligned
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
$outApk = Join-Path $dist "al-kalam.apk"
& (Join-Path $bt "apksigner.bat") sign --ks $ks --ks-pass pass:android --key-pass pass:android `
    --ks-key-alias alkalam --min-sdk-version 24 `
    --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true `
    --out $outApk $aligned
if ($LASTEXITCODE -ne 0) { throw "apksigner gagal" }

Write-Host "== verifikasi akhir =="
& (Join-Path $bt "apksigner.bat") verify --print-certs $outApk | Select-String "SHA-256 digest"
& (Join-Path $bt "aapt2.exe") dump badging $outApk | Select-Object -First 5

$size = [Math]::Round((Get-Item $outApk).Length / 1MB, 2)
Write-Host ""
Write-Host "APK siap: $outApk ($size MB)"
