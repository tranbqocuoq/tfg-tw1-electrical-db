param(
  [Parameter(Mandatory = $true)]
  [string]$ProHtmlPath
)

$ErrorActionPreference = 'Stop'
$dbRoot = 'C:\Users\LENOVO\.gemini\antigravity\scratch\tfg-tw1-electrical-db'
$appRoot = 'C:\Users\LENOVO\.gemini\antigravity\scratch\tfg-tw1-electrical-android'
$gradleBat = 'C:\Users\LENOVO\.gradle\wrapper\dists\gradle-9.6.0-bin\42k10rwplmzkhuboz9kdazi7s\gradle-9.6.0\bin\gradle.bat'
$gitExe = 'C:\Program Files\Git\cmd\git.exe'

Write-Host "1/4 Importing $ProHtmlPath into SQLite + JSON + CSV..."
node "$dbRoot\scripts\import_pro_html.mjs" $ProHtmlPath

Write-Host '2/4 Syncing updated SCADA HTML into Android App assets...'
Copy-Item $ProHtmlPath "$appRoot\app\src\main\assets\scada\pro130.html" -Force

Write-Host '3/4 Committing & pushing updated Database to GitHub...'
& $gitExe -C $dbRoot add .
& $gitExe -C $dbRoot commit -m "Sync latest PRO HTML update into TFG TW1 Database"
& $gitExe -C $dbRoot push origin main

Write-Host '4/4 Rebuilding Android APK...'
$env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
& $gradleBat -p $appRoot :app:assembleDebug --offline --no-daemon

Write-Host "DONE! Updated APK ready at: $appRoot\app\build\outputs\apk\debug\app-debug.apk"
