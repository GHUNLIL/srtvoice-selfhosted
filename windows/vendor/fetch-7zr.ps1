param([Parameter(Mandatory=$true)][string]$Destination)
$ErrorActionPreference = 'Stop'
New-Item -Force -ItemType Directory $Destination | Out-Null
$file = Join-Path $Destination '7zr.exe'
$hash = 'e80db2dad715a6c5adabe292d31ed54e11f4e9b99ca349827b50573b175891bc'
& curl.exe -fLsS --retry 3 --output $file https://github.com/ip7z/7zip/releases/download/26.06/7zr.exe
if ($LASTEXITCODE -ne 0 -or (Get-FileHash -Algorithm SHA256 $file).Hash -ne $hash) {
    throw 'Failed to download the verified official 7-Zip extractor.'
}
Copy-Item (Join-Path $PSScriptRoot '7-Zip.txt') (Join-Path $Destination '7-Zip.txt') -Force
