<#
.SYNOPSIS
  Automatically checks Downloads & Desktop for any PRO HTML/ZIP newer than
  app-update/version.json (htmlVersion). If a newer PRO version is found:
    1) Extracts HTML if ZIP
    2) Applies the 17-column TVC Shift Incident Log Downtime patch (syntax verified)
    3) Imports all feeders/devices/spares into SQLite + JSON + CSV
    4) Publishes a GitHub Release (OTA HTML) and updates app-update/version.json
       so all installed Thai Viet Equipment phones automatically receive the update popup.
#>
$ErrorActionPreference = 'Stop'

$dbRoot = 'C:\Users\LENOVO\.gemini\antigravity\scratch\tfg-tw1-electrical-db'
$appRoot = 'C:\Users\LENOVO\.gemini\antigravity\scratch\tfg-tw1-electrical-android'
$manifestPath = "$dbRoot\app-update\version.json"
$logPath = "$dbRoot\app-update\last_auto_check.log"
$ghExe = 'C:\Program Files\GitHub CLI\gh.exe'
$gitExe = 'C:\Program Files\Git\cmd\git.exe'
$repo = 'tranbqocuoq/tfg-tw1-electrical-db'

$manifest = Get-Content $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
$currentVer = [int]$manifest.htmlVersion

$scanDirs = @('C:\Users\LENOVO\Downloads', 'C:\Users\LENOVO\Desktop')
$candidates = @()
foreach ($dir in $scanDirs) {
  if (Test-Path $dir) {
    Get-ChildItem $dir -File -ErrorAction SilentlyContinue | Where-Object {
      $_.Name -match 'PRO(\d{3,4})' -and ($_.Extension -eq '.html' -or $_.Extension -eq '.zip') -and $_.Name -notmatch '^backup_'
    } | ForEach-Object {
      $v = [int]$Matches[1]
      $candidates += [PSCustomObject]@{ Version = $v; File = $_ }
    }
  }
}

$newest = $candidates | Sort-Object -Property Version, { $_.File.LastWriteTime } -Descending | Select-Object -First 1
$stamp = (Get-Date).ToString('yyyy-MM-dd HH:mm:ss')

if (-not $newest -or $newest.Version -le $currentVer) {
  $msg = "[$stamp] UP_TO_DATE: Current OTA version is PRO $currentVer. No newer PRO file found in Downloads/Desktop."
  Set-Content $logPath $msg -Encoding UTF8
  Write-Host $msg
  exit 0
}

$newVer = $newest.Version
$srcFile = $newest.File
Write-Host "[$stamp] FOUND NEW VERSION: PRO $newVer ($($srcFile.FullName))"

$workDir = "$dbRoot\imports\auto_pro$newVer"
New-Item -ItemType Directory -Force -Path $workDir | Out-Null
$targetHtml = "$workDir\pro$newVer.html"

if ($srcFile.Extension -eq '.zip') {
  Expand-Archive -Path $srcFile.FullName -DestinationPath "$workDir\unzipped" -Force
  $foundHtml = Get-ChildItem "$workDir\unzipped" -Recurse -Filter '*.html' | Sort-Object Length -Descending | Select-Object -First 1
  if (-not $foundHtml) { throw "No HTML found inside $($srcFile.Name)" }
  Copy-Item $foundHtml.FullName $targetHtml -Force
} else {
  Copy-Item $srcFile.FullName $targetHtml -Force
}

Write-Host "1/4 Applying 17-column TVC Downtime + AI Copilot + Multi-User RBAC + Mobile BI Theme..."
node "$dbRoot\scripts\patch_tvc17_downtime.mjs" $targetHtml
node "$dbRoot\scripts\patch_tvc_ai_copilot.mjs" $targetHtml
node "$dbRoot\scripts\patch_tvc_rbac_admin.mjs" $targetHtml
node "$dbRoot\scripts\patch_tvc_mobile_bi_theme.mjs" $targetHtml
node "$dbRoot\scripts\patch_tvc_mobile_gfx.mjs" $targetHtml

Write-Host "2/4 Importing PRO $newVer into SQLite + JSON + CSV..."
node "$dbRoot\scripts\import_pro_html.mjs" $targetHtml
Copy-Item $targetHtml "$appRoot\app\src\main\assets\scada\pro130.html" -Force
Copy-Item $targetHtml "$dbRoot\app\index.html" -Force
node "$dbRoot\scripts\patch_tvc_ios_pwa.mjs" "$dbRoot\app\index.html"

$tag = "pro$newVer"
$assetName = "pro$newVer.html"
Write-Host "3/4 Publishing GitHub Release $tag..."
& $ghExe release create $tag $targetHtml --repo $repo --title "Thai Viet SCADA PRO $newVer (OTA Auto-Update)" --notes "Tu dong cap nhat tu $($srcFile.Name) — Tich hop san form Downtime 17 cot song ngu TVC & dong bo Google Sheets v5."

Write-Host "4/4 Updating app-update/version.json and pushing to main..."
$manifest.htmlVersion = $newVer
$manifest.htmlLabel = "PRO $newVer"
$manifest.htmlUrl = "https://github.com/$repo/releases/download/$tag/$assetName"
$manifest.htmlNotes = "Tu dong cap nhat PRO $newVer ($($srcFile.Name)) — Tich hop san Downtime 17 cot TVC & Google Sheets Auto-Sync."
$manifest | ConvertTo-Json -Depth 4 | Set-Content $manifestPath -Encoding UTF8

& $gitExe -C $dbRoot add app-update/version.json db/ data/
& $gitExe -C $dbRoot commit -m "Auto-update OTA to PRO $newVer from $($srcFile.Name)"
& $gitExe -C $dbRoot push origin main

$okMsg = "[$stamp] PUBLISHED_OTA: Successfully updated Database & published PRO $newVer to GitHub Release $tag."
Set-Content $logPath $okMsg -Encoding UTF8
Write-Host $okMsg
