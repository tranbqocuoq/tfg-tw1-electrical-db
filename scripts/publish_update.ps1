<#
.SYNOPSIS
  Publish a new OTA HTML update (PRO 131+) and/or a new Android APK release to GitHub Releases
  so every installed "Thai Viet Equipment" phone automatically receives an in-app update popup.

.EXAMPLE (OTA HTML update only — phones update in 1 tap without reinstalling APK):
  .\scripts\publish_update.ps1 -Tag "pro131" -HtmlVersion 131 -HtmlPath "C:\Users\LENOVO\Downloads\PRO131.html" -Notes "PRO 131: Fix 15 Pelleting Roof clashes"

.EXAMPLE (New APK + HTML release):
  .\scripts\publish_update.ps1 -Tag "v1.31.0" -HtmlVersion 131 -HtmlPath "C:\Users\LENOVO\Downloads\PRO131.html" -ApkVersionCode 6 -ApkVersionName "1.31.0" -Notes "Update PRO 131 + App v1.31.0"
#>
param(
  [Parameter(Mandatory = $true)]
  [string]$Tag,
  [int]$HtmlVersion = 0,
  [string]$HtmlPath = '',
  [int]$ApkVersionCode = 0,
  [string]$ApkVersionName = '',
  [string]$Notes = 'Cập nhật mới Thai Viet Equipment'
)

$ErrorActionPreference = 'Stop'
$repo = 'tranbqocuoq/tfg-tw1-electrical-db'
$dbRoot = 'C:\Users\LENOVO\.gemini\antigravity\scratch\tfg-tw1-electrical-db'
$appRoot = 'C:\Users\LENOVO\.gemini\antigravity\scratch\tfg-tw1-electrical-android'
$manifestPath = "$dbRoot\app-update\version.json"
$ghExe = 'C:\Program Files\GitHub CLI\gh.exe'
$gitExe = 'C:\Program Files\Git\cmd\git.exe'
$gradleBat = 'C:\Users\LENOVO\.gradle\wrapper\dists\gradle-9.6.0-bin\42k10rwplmzkhuboz9kdazi7s\gradle-9.6.0\bin\gradle.bat'

$manifest = Get-Content $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
$assetsToUpload = @()

if ($HtmlPath -and (Test-Path $HtmlPath)) {
  Write-Host "1) Importing $HtmlPath into Database & copying to Android assets..."
  node "$dbRoot\scripts\import_pro_html.mjs" $HtmlPath
  Copy-Item $HtmlPath "$appRoot\app\src\main\assets\scada\pro130.html" -Force

  $htmlFileName = if ($HtmlVersion -gt 0) { "pro$HtmlVersion.html" } else { "pro_latest.html" }
  $stagedHtml = "$env:TEMP\$htmlFileName"
  Copy-Item $HtmlPath $stagedHtml -Force
  $assetsToUpload += $stagedHtml

  if ($HtmlVersion -gt 0) {
    $manifest.htmlVersion = $HtmlVersion
    $manifest.htmlLabel = "PRO $HtmlVersion"
  }
  $manifest.htmlUrl = "https://github.com/$repo/releases/download/$Tag/$htmlFileName"
  $manifest.htmlNotes = $Notes
}

if ($ApkVersionCode -gt 0 -and $ApkVersionName) {
  Write-Host "2) Rebuilding APK v$ApkVersionName (code $ApkVersionCode)..."
  $gradleFile = "$appRoot\app\build.gradle.kts"
  $gradleText = Get-Content $gradleFile -Raw -Encoding UTF8
  $gradleText = [regex]::Replace($gradleText, 'versionCode\s*=\s*\d+', "versionCode = $ApkVersionCode")
  $gradleText = [regex]::Replace($gradleText, 'versionName\s*=\s*"[^"]+"', "versionName = `"$ApkVersionName`"")
  Set-Content $gradleFile $gradleText -Encoding UTF8

  $env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
  & $gradleBat -p $appRoot :app:assembleDebug --offline --no-daemon

  $apkName = "ThaiVietEquipment-v$ApkVersionName.apk"
  $stagedApk = "$env:TEMP\$apkName"
  Copy-Item "$appRoot\app\build\outputs\apk\debug\app-debug.apk" $stagedApk -Force
  $assetsToUpload += $stagedApk

  $manifest.apkVersionCode = $ApkVersionCode
  $manifest.apkVersionName = $ApkVersionName
  $manifest.apkUrl = "https://github.com/$repo/releases/download/$Tag/$apkName"
  $manifest.apkNotes = $Notes
}

Write-Host "3) Creating GitHub Release $Tag..."
& $ghExe release create $Tag @assetsToUpload --repo $repo --title "Thai Viet Equipment $Tag" --notes $Notes

Write-Host "4) Updating app-update/version.json and pushing to GitHub..."
$manifest | ConvertTo-Json -Depth 4 | Set-Content $manifestPath -Encoding UTF8
& $gitExe -C $dbRoot add .
& $gitExe -C $dbRoot commit -m "Publish update $Tag ($Notes)"
& $gitExe -C $dbRoot push origin main

Write-Host "DONE! Installed phones will automatically see update $Tag on next launch."
