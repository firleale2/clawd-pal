# Builds dist\clawd-pal-setup.exe with the C# compiler that comes with Windows.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$dist = Join-Path $root 'dist'
New-Item -ItemType Directory -Force $dist | Out-Null
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$zip = Join-Path $dist 'mod.zip'
if (Test-Path $zip) { Remove-Item $zip }
$archive = [System.IO.Compression.ZipFile]::Open($zip, 'Create')
try {
  $files = @(Get-Item (Join-Path $root '.claude-plugin\marketplace.json'), (Join-Path $root 'LICENSE')) + @(Get-ChildItem (Join-Path $root 'clawd-pal') -Recurse -File | Where-Object { $_.Name -notlike '*.test.tsx' -and $_.FullName -notlike '*\.claude-plugin\types\*' })
  foreach ($file in $files) {
    $name = $file.FullName.Substring($root.Length + 1).Replace('\', '/')
    [void][System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $file.FullName, $name)
  }
} finally { $archive.Dispose() }
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
& $csc /nologo /target:winexe /optimize+ /codepage:65001 "/out:$dist\clawd-pal-setup.exe" "/win32icon:$PSScriptRoot\clawd.ico" "/win32manifest:$PSScriptRoot\app.manifest" "/resource:$zip,mod.zip" "/resource:$PSScriptRoot\clawd.png,clawd.png" /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll "$PSScriptRoot\Setup.cs"
if ($LASTEXITCODE -ne 0) { throw 'The compiler failed.' }
Get-Item "$dist\clawd-pal-setup.exe" | Select-Object Name, Length
