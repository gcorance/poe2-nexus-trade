# POE2 Nexus Trade - Windows Native Messaging Auto-Updater (HKCU, No Admin Required)
# Protocol: Chrome Native Messaging (4-byte LE uint32 length + UTF-8 JSON on stdin/stdout)
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

function Read-NativeMessage {
  $stdin = [System.Console]::OpenStandardInput()
  $lenBuf = New-Object byte[] 4
  $read = $stdin.Read($lenBuf, 0, 4)
  if ($read -lt 4) { return $null }
  $len = [System.BitConverter]::ToUInt32($lenBuf, 0)
  if ($len -eq 0 -or $len -gt 10485760) { return $null }
  $msgBuf = New-Object byte[] $len
  $offset = 0
  while ($offset -lt $len) {
    $n = $stdin.Read($msgBuf, $offset, $len - $offset)
    if ($n -le 0) { break }
    $offset += $n
  }
  $json = [System.Text.Encoding]::UTF8.GetString($msgBuf, 0, $offset)
  return ($json | ConvertFrom-Json)
}

function Write-NativeMessage($obj) {
  $json = ($obj | ConvertTo-Json -Compress -Depth 6)
  $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
  $lenBytes = [System.BitConverter]::GetBytes([uint32]$bytes.Length)
  $stdout = [System.Console]::OpenStandardOutput()
  $stdout.Write($lenBytes, 0, 4)
  $stdout.Write($bytes, 0, $bytes.Length)
  $stdout.Flush()
}

function Copy-TreeContents {
  param(
    [Parameter(Mandatory=$true)][string]$SourceDir,
    [Parameter(Mandatory=$true)][string]$DestinationDir,
    [string[]]$ExcludeNames = @()
  )
  if (-not (Test-Path -LiteralPath $DestinationDir)) {
    New-Item -ItemType Directory -Path $DestinationDir -Force | Out-Null
  }
  foreach ($item in (Get-ChildItem -LiteralPath $SourceDir -Force)) {
    if ($ExcludeNames -contains $item.Name) { continue }
    $destPath = Join-Path $DestinationDir $item.Name
    if ($item.PSIsContainer) {
      Copy-TreeContents -SourceDir $item.FullName -DestinationDir $destPath -ExcludeNames $ExcludeNames
    } else {
      Copy-Item -LiteralPath $item.FullName -Destination $destPath -Force
    }
  }
}

try {
  $req = Read-NativeMessage
  if (-not $req) { exit 0 }

  $extDir = Split-Path -Parent $PSScriptRoot
  $hasGit = (Test-Path (Join-Path $extDir '.git')) -and ($null -ne (Get-Command git -ErrorAction SilentlyContinue))

  if ($req.action -eq 'ping') {
    Write-NativeMessage @{
      ok = $true
      hostVersion = '1.2.0'
      extDir = $extDir
      hasGit = $hasGit
    }
    exit 0
  }

  if ($req.action -eq 'update') {
    $downloadUrl = [string]$req.downloadUrl
    $repo = [string]$req.repo
    $branch = if ($req.branch) { [string]$req.branch } else { 'main' }

    if (-not $downloadUrl -and $repo) {
      $downloadUrl = "https://github.com/$repo/archive/refs/heads/$branch.zip"
    }

    if ($downloadUrl) {
      $tmpZip = Join-Path $env:TEMP ("poe2-nexus-upd-" + [Guid]::NewGuid().ToString('N') + ".zip")
      $tmpDir = Join-Path $env:TEMP ("poe2-nexus-ext-" + [Guid]::NewGuid().ToString('N'))
      try {
        Invoke-WebRequest -Uri $downloadUrl -OutFile $tmpZip -UseBasicParsing -Headers @{ 'User-Agent' = 'POE2-Nexus-Updater/1.2.0' }
        # Extract with .NET directly: Windows PowerShell 5.1's Expand-Archive can
        # fail on some systems due to an incompatible ExtractToDirectory overload.
        Add-Type -AssemblyName System.IO.Compression.FileSystem
        $stageRoot = [System.IO.Path]::GetFullPath($tmpDir)
        $stagePrefix = $stageRoot.TrimEnd('\') + '\'
        $zip = [System.IO.Compression.ZipFile]::OpenRead($tmpZip)
        try {
          foreach ($entry in $zip.Entries) {
            $entryPath = [System.IO.Path]::GetFullPath((Join-Path $stageRoot $entry.FullName))
            if (-not $entryPath.StartsWith($stagePrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
              throw "Unsafe archive entry: $($entry.FullName)"
            }
            if ($entry.FullName.EndsWith('/') -or $entry.FullName.EndsWith('\')) {
              New-Item -ItemType Directory -Path $entryPath -Force | Out-Null
              continue
            }
            $parent = Split-Path -Parent $entryPath
            if (-not (Test-Path -LiteralPath $parent)) {
              New-Item -ItemType Directory -Path $parent -Force | Out-Null
            }
            [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $entryPath, $true)
          }
        } finally {
          $zip.Dispose()
        }

        # Locate folder containing manifest.json
        $srcRoot = $tmpDir
        if (-not (Test-Path (Join-Path $srcRoot 'manifest.json'))) {
          $found = Get-ChildItem -Path $tmpDir -Filter 'manifest.json' -Recurse -Depth 2 | Select-Object -First 1
          if (-not $found) { throw 'Downloaded zip does not contain manifest.json' }
          $srcRoot = $found.Directory.FullName
        }

        # Merge updated files into $extDir without nesting existing directories.
        # Preserve .git and the machine-specific native host registration JSON.
        foreach ($it in (Get-ChildItem -Path $srcRoot -Force)) {
          if ($it.Name -eq '.git') { continue }
          $dest = Join-Path $extDir $it.Name
          if ($it.PSIsContainer) {
            $exclude = @()
            if ($it.Name -eq 'native-updater') { $exclude = @('com.poe2nexus.updater.json') }
            Copy-TreeContents -SourceDir $it.FullName -DestinationDir $dest -ExcludeNames $exclude
          } else {
            Copy-Item -LiteralPath $it.FullName -Destination $dest -Force
          }
        }

        Write-NativeMessage @{
          ok = $true
          method = 'zip'
          extDir = $extDir
          version = [string]$req.version
        }
      } finally {
        if (Test-Path $tmpZip) { Remove-Item $tmpZip -Force -ErrorAction SilentlyContinue }
        if (Test-Path $tmpDir) { Remove-Item $tmpDir -Recurse -Force -ErrorAction SilentlyContinue }
      }
      exit 0
    }

    if ($hasGit) {
      $out = & git -C $extDir pull --ff-only 2>&1 | Out-String
      if ($LASTEXITCODE -ne 0) { throw "git pull failed: $out" }
      Write-NativeMessage @{ ok = $true; method = 'git'; extDir = $extDir; output = $out.Trim() }
      exit 0
    }

    throw 'No downloadUrl provided and directory is not a git repository.'
  }

  Write-NativeMessage @{ ok = $false; error = "Unknown action: $($req.action)" }
} catch {
  Write-NativeMessage @{ ok = $false; error = $_.Exception.Message }
}
