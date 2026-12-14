# Genera los ZIP listos para subir a Chrome Web Store y Firefox Add-ons.
# No incluye tokens ni sesiones: todo se guarda en chrome.storage.local del usuario.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$extensionDir = Join-Path $root 'extension'
$releasesDir = Join-Path $root 'releases'
New-Item -ItemType Directory -Force -Path $releasesDir | Out-Null

$manifest = Get-Content -LiteralPath (Join-Path $extensionDir 'manifest.json') -Raw | ConvertFrom-Json
$version = $manifest.version

# Control de seguridad: ningún archivo de sesión/credenciales dentro del paquete.
$forbidden = Get-ChildItem -LiteralPath $extensionDir -Recurse -File |
    Where-Object { $_.Name -match '(?i)(session|token|credential|auth\.json|epic-session|gog-auth|xbox-auth)' }
if ($forbidden) {
    throw ("Se encontraron archivos que no deben ir en el paquete:`n" + ($forbidden.FullName -join "`n"))
}

function New-StoreZip {
    param([string]$Destination, [string]$ManifestSource, [switch]$Firefox)

    Remove-Item -LiteralPath $Destination -Force -ErrorAction SilentlyContinue
    $archive = [System.IO.Compression.ZipFile]::Open($Destination, [System.IO.Compression.ZipArchiveMode]::Create)
    try {
        $files = Get-ChildItem -LiteralPath $extensionDir -Recurse -File | Where-Object {
            $_.Name -ne 'manifest.firefox.json' -and
            $_.Name -ne 'icon-crop-preview.png' -and
            -not ($Firefox -and $_.Name -eq 'manifest.json')
        }
        foreach ($file in $files) {
            $relative = $file.FullName.Substring($extensionDir.Length + 1).Replace('\', '/')
            [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
                $archive, $file.FullName, $relative, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
        }
        # MPL-2.0 exige que el texto de licencia acompañe cada copia.
        $license = Join-Path $root 'LICENSE'
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
            $archive, $license, 'LICENSE', [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
        # Firefox necesita que el manifest se llame manifest.json.
        if ($Firefox) {
            $firefoxManifest = Join-Path $extensionDir 'manifest.firefox.json'
            [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
                $archive, $firefoxManifest, 'manifest.json', [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
        }
    }
    finally { $archive.Dispose() }
}

$chromeZip = Join-Path $releasesDir "gamer-dragon-chrome-v$version.zip"
$firefoxZip = Join-Path $releasesDir "gamer-dragon-firefox-v$version.zip"
New-StoreZip -Destination $chromeZip -ManifestSource 'manifest.json'
New-StoreZip -Destination $firefoxZip -ManifestSource 'manifest.firefox.json' -Firefox

Write-Output "Versión: $version"
Write-Output "Chrome/Brave: $chromeZip"
Write-Output "Firefox:      $firefoxZip"
Get-Item -LiteralPath $chromeZip, $firefoxZip | Select-Object Name, Length | Format-Table -AutoSize
