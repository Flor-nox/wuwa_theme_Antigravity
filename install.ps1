<#
.SYNOPSIS
  Install one or all Wuthering Waves theme plugins from wuwa_theme_Antigravity into Antigravity.
.EXAMPLE
  .\install.ps1
  .\install.ps1 -Theme dream-pivot-collection
#>
param(
  [string]$Theme = ''
)

$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$themesRoot = Join-Path $repoRoot 'themes'
$pluginsRoot = Join-Path $env:USERPROFILE '.gemini\config\plugins'

New-Item -ItemType Directory -Force -Path $pluginsRoot | Out-Null

$manifests = Get-ChildItem -Path $themesRoot -Recurse -Filter 'plugin.json' -File |
  Where-Object {
    $parent = Split-Path -Parent $_.FullName
    (Test-Path (Join-Path $parent 'themes'))
  }

if ($Theme) {
  $manifests = $manifests | Where-Object {
    (Split-Path -Leaf (Split-Path -Parent $_.FullName)) -eq $Theme
  }
}

if (-not $manifests -or $manifests.Count -eq 0) {
  Write-Error "No matching theme plugin found (Theme='$Theme')."
  exit 1
}

foreach ($m in $manifests) {
  $srcDir = Split-Path -Parent $m.FullName
  $dirName = Split-Path -Leaf $srcDir
  $dstDir = Join-Path $pluginsRoot $dirName

  New-Item -ItemType Directory -Force -Path $dstDir | Out-Null
  Copy-Item -Path $m.FullName -Destination $dstDir -Force

  $readme = Join-Path $srcDir 'README.md'
  if (Test-Path $readme) {
    Copy-Item -Path $readme -Destination $dstDir -Force
  }

  foreach ($sub in @('themes', 'assets')) {
    $s = Join-Path $srcDir $sub
    $d = Join-Path $dstDir $sub
    if (Test-Path $s) {
      if (Test-Path $d) { Remove-Item -Path $d -Recurse -Force }
      Copy-Item -Path $s -Destination $d -Recurse -Force
    }
  }

  Write-Host "Installed: $dirName -> $dstDir" -ForegroundColor Green
}

Write-Host ""
Write-Host "Open Antigravity -> Settings > Appearance > Preset (or Customizations) to apply."
