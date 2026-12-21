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

  foreach ($docFile in @('README.md', 'LICENSE', 'NOTICE', 'THIRD_PARTY_NOTICES.md')) {
    $p = Join-Path $srcDir $docFile
    if (Test-Path $p) {
      Copy-Item -Path $p -Destination $dstDir -Force
    }
  }

  foreach ($sub in @('themes', 'assets', 'sidecars')) {
    $s = Join-Path $srcDir $sub
    $d = Join-Path $dstDir $sub
    if (Test-Path $s) {
      if ($sub -ne 'sidecars' -and (Test-Path $d)) { Remove-Item -Path $d -Recurse -Force }
      New-Item -ItemType Directory -Force -Path $d | Out-Null
      Copy-Item -Path (Join-Path $s '*') -Destination $d -Recurse -Force
    }
  }

  $rtSrc = Join-Path $srcDir 'runtime'
  $rtDst = Join-Path $dstDir 'runtime'
  if (Test-Path $rtSrc) {
    $existingCfg = $null
    $dstCfgPath = Join-Path $rtDst 'config.json'
    if (Test-Path $dstCfgPath) {
      $existingCfg = Get-Content $dstCfgPath -Raw -Encoding UTF8
    }
    if (Test-Path $rtDst) { Remove-Item -Path $rtDst -Recurse -Force }
    Copy-Item -Path $rtSrc -Destination $rtDst -Recurse -Force
    if ($existingCfg) {
      $utf8NoBom = New-Object System.Text.UTF8Encoding $false
      [System.IO.File]::WriteAllText($dstCfgPath, $existingCfg, $utf8NoBom)
    } elseif (Test-Path (Join-Path $rtDst 'config.example.json')) {
      Copy-Item -Path (Join-Path $rtDst 'config.example.json') -Destination $dstCfgPath -Force
    }
  }

  Write-Host "Installed: $dirName -> $dstDir" -ForegroundColor Green
  if (Test-Path $rtDst) {
    Write-Host "  Optional isolated runtime ready at: $rtDst\dream-pivot-ctl.mjs"
  }
}

Write-Host ""
Write-Host "Open Antigravity -> Settings > Appearance > Preset (or Customizations) to apply."
