$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$dist = Join-Path (Get-Location) 'dist-windows'
$app = Join-Path $dist 'app'
$runtime = Join-Path $app 'runtime'
$licenses = Join-Path $app 'licenses'
$cache = Join-Path $dist 'packages'
New-Item -Force -Type Directory $runtime,$licenses,$cache | Out-Null
& ./windows/vendor/fetch-7zr.ps1 $runtime
function Get-Package($url,$file,$expected) {
    if (!(Test-Path $file) -or ((Get-FileHash -Algorithm SHA256 $file).Hash -ne $expected)) {
        & curl.exe -fLsS --retry 3 --output $file $url
        if ($LASTEXITCODE -ne 0) { throw "Download failed: $url" }
    }
    if ((Get-FileHash -Algorithm SHA256 $file).Hash -ne $expected) { throw "Package checksum mismatch: $file" }
}
function Extract-Package($file,$destination) {
    New-Item -Force -Type Directory $destination | Out-Null
    & tar.exe -xf $file -C $destination
    if ($LASTEXITCODE -ne 0) { throw "Extraction failed: $file" }
}
$version = '24.22.3'
$nodeZip = Join-Path $cache 'node.zip'
Get-Package "https://nodejs.org/dist/v$version/node-v$version-win-x64.zip" $nodeZip 'e612af99f626ab415ea225af6bce5c971feb448cb5cae250bb1c3fa50c5f7d9f'
Extract-Package $nodeZip $cache
Copy-Item "$cache/node-v$version-win-x64/node.exe" $runtime
Copy-Item "$cache/node-v$version-win-x64/LICENSE" (Join-Path $licenses 'Node.txt')
$viewVersion = '1.0.4370.26'
$viewZip = Join-Path $cache 'webview.zip'
Get-Package "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$viewVersion/microsoft.web.webview2.$viewVersion.nupkg" $viewZip '1c0dacac84b70109b3fd42f90c53a0ba942abc3a87590d7a4e0ccd86e4a06cf4'
$view = Join-Path $cache 'webview'
Extract-Package $viewZip $view
Copy-Item "$view/lib/net462/Microsoft.Web.WebView2.Core.dll","$view/lib/net462/Microsoft.Web.WebView2.WinForms.dll","$view/runtimes/win-x64/native/WebView2Loader.dll" $app
Copy-Item "$view/LICENSE.txt" "$licenses/WebView2-LICENSE.txt"
Copy-Item "$view/NOTICE.txt" "$licenses/WebView2-NOTICE.txt"
& "$runtime/node.exe" worker/build.mjs
if ($LASTEXITCODE -ne 0) { throw 'UI build failed' }
$assets = @('public/index.html','windows/app.mjs','windows/engines.mjs','windows/download.mjs','windows/voicestudio.mjs','windows/voicestudio-routes.mjs','windows/studio.js','windows/studio.html',
    'windows/vendor/speech-engines.json','worker/character.mjs','worker/accounts.mjs','worker/voice-policies.mjs',
    'deploy/vps/jobs.mjs','deploy/vps/aivis-memory.mjs','deploy/vps/aivis-cache.mjs','deploy/vps/aivis-models.json',
    'deploy/vps/cloud-catalog.mjs','deploy/vps/voicevox-versions.json','deploy/vps/sqlite.mjs','deploy/vps/downloads.mjs','deploy/vps/render-job.mjs')
if (Test-Path windows/vendor/kokoro.json) { $assets += 'windows/vendor/kokoro.json' }
foreach ($name in $assets) {
    $target = Join-Path $app $name
    New-Item -Force -Type Directory (Split-Path $target) | Out-Null
    Copy-Item $name $target
}
$csc = Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
& $csc /nologo /utf8output /codepage:65001 /target:winexe /platform:x64 /optimize+ "/out:$app/SRTVoiceStudio.exe" /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:System.Web.Extensions.dll "/reference:$app/Microsoft.Web.WebView2.Core.dll" "/reference:$app/Microsoft.Web.WebView2.WinForms.dll" (Join-Path $PSScriptRoot 'Studio.cs')
if ($LASTEXITCODE -ne 0) { throw 'Desktop launcher compilation failed' }
$iscc = Join-Path ${env:ProgramFiles(x86)} 'Inno Setup 6/ISCC.exe'
if (!(Test-Path $iscc)) { throw 'Install Inno Setup 6 before building the installer.' }
& $iscc (Join-Path $PSScriptRoot 'installer.iss')
if ($LASTEXITCODE -ne 0 -or !(Test-Path "$dist/SRTVoiceStudio-Setup-x64.exe")) { throw 'Installer build failed' }
