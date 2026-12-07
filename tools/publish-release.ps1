# publish-release.ps1 — unggah APK ke GitHub Releases
# Memakai kredensial git yang sudah tersimpan (token tidak pernah dicetak).
$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$apk  = Join-Path $root "dist\al-kalam.apk"
if (-not (Test-Path $apk)) { throw "APK belum dibangun: $apk" }

$repo = "chandraokta/al-kalam"

# versi dari manifest
$manifest = Get-Content (Join-Path $root "android\AndroidManifest.xml") -Raw
$versionName = ([regex]::Match($manifest, 'android:versionName="([^"]+)"')).Groups[1].Value
$versionCode = ([regex]::Match($manifest, 'android:versionCode="([^"]+)"')).Groups[1].Value
if (-not $versionName) { throw "versionName tidak ditemukan" }
$tag = "v$versionName"
$assetName = "al-kalam-$versionName.apk"

# token dari kredensial git (tidak dicetak)
$cred = ("protocol=https`nhost=github.com`n`n" | git credential fill) -split "`n"
$token = ($cred | Where-Object { $_ -match '^password=' }) -replace '^password=', ''
$user  = ($cred | Where-Object { $_ -match '^username=' }) -replace '^username=', ''
if (-not $token) { throw "token github tidak ditemukan di kredensial git" }

$headers = @{
  Authorization = "token $token"
  "User-Agent"  = "al-kalam-release"
  Accept        = "application/vnd.github+json"
}

function Api($method, $url, $body) {
  if ($body) {
    return Invoke-RestMethod -Method $method -Uri $url -Headers $headers -Body ($body | ConvertTo-Json -Depth 6) -ContentType "application/json"
  }
  return Invoke-RestMethod -Method $method -Uri $url -Headers $headers
}

Write-Host "== cari release $tag =="
$release = $null
try { $release = Api GET "https://api.github.com/repos/$repo/releases/tags/$tag" } catch { }

if (-not $release) {
  Write-Host "== buat release $tag =="
  $notes = @"
APK Android Al-Kalam $versionName (versionCode $versionCode).

Aplikasi Qur'an player dengan metode menghafal dari kitab *أسهل طريقة لحفظ القرآن الكريم*.
Aset dibundel di dalam APK; audio diunduh per ayat saat diputar dan disimpan untuk offline.
"@
  $release = Api POST "https://api.github.com/repos/$repo/releases" @{
    tag_name         = $tag
    name             = "Al-Kalam $versionName"
    body             = $notes
    target_commitish = "main"
    draft            = $false
    prerelease       = $false
  }
}

# hapus aset lama dengan nama sama (bila ada), lalu unggah
foreach ($a in @($release.assets)) {
  if ($a.name -eq $assetName) {
    Write-Host "== hapus aset lama: $($a.name) =="
    Api DELETE "https://api.github.com/repos/$repo/releases/assets/$($a.id)" | Out-Null
  }
}

Write-Host "== unggah $assetName =="
$uploadUrl = ($release.upload_url -replace '\{\?[^}]*\}', '') + "?name=$assetName"
$bytes = [System.IO.File]::ReadAllBytes($apk)
$resp = Invoke-RestMethod -Method POST -Uri $uploadUrl -Headers @{
  Authorization = "token $token"
  "User-Agent"  = "al-kalam-release"
  Accept        = "application/vnd.github+json"
} -Body $bytes -ContentType "application/vnd.android.package-archive"

Write-Host ""
Write-Host "Release : https://github.com/$repo/releases/tag/$tag"
Write-Host "Halaman : https://github.com/$repo/releases/latest"
Write-Host "Unduhan : $($resp.browser_download_url)"
