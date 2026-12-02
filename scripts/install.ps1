[CmdletBinding()]
param(
    [string]$InstallDir = (Join-Path $env:LOCALAPPDATA "Programs\FreeOnlineAIPlatform"),
    [string]$Ref = "main",
    [switch]$NoStart
)
$ErrorActionPreference = "Stop"
if ($PSVersionTable.PSVersion.Major -lt 7) { throw "PowerShell 7 or newer is required. Run this installer from pwsh." }
function Assert-Command([string]$Name, [string]$Hint) {
    if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) { throw "$Name is required. $Hint" }
}
Assert-Command "docker" "Install Docker Desktop, enable WSL 2 Linux containers, and start the engine."
docker compose version | Out-Null
if ($LASTEXITCODE -ne 0) { throw "Docker Compose v2 is required." }
Assert-Command "git" "Install Git for Windows and reopen PowerShell 7."
$legacyInstallDir = Join-Path $env:LOCALAPPDATA "Programs\FreeAIPlatform"
if (-not $PSBoundParameters.ContainsKey("InstallDir") -and (Test-Path -LiteralPath $legacyInstallDir) -and $legacyInstallDir -ne $InstallDir) {
    throw "A legacy Free AI installation exists at $legacyInstallDir. Use its existing free-ai command and back up its database before any migration."
}
if (Test-Path -LiteralPath $InstallDir) { throw "Install directory already exists: $InstallDir. Use the installed free-ai command to update." }
$parent = Split-Path -Parent $InstallDir
New-Item -ItemType Directory -Path $parent -Force | Out-Null
git clone --depth 1 --branch $Ref https://github.com/online-life/free-online-ai-platform.git $InstallDir
if ($LASTEXITCODE -ne 0) { throw "Could not download Free Online AI Platform source." }
$cli = Join-Path $InstallDir "scripts\free-ai.ps1"
$bin = Join-Path $InstallDir "bin"
New-Item -ItemType Directory -Path $bin -Force | Out-Null
$shim = Join-Path $bin "free-ai.cmd"
@"
@echo off
pwsh -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\scripts\free-ai.ps1" %*
"@ | Set-Content -LiteralPath $shim -Encoding ASCII
$userPath = [Environment]::GetEnvironmentVariable("Path", "User")
if (($userPath -split ";") -notcontains $bin) {
    [Environment]::SetEnvironmentVariable("Path", (($userPath.TrimEnd(";") + ";" + $bin).Trim(";")), "User")
}
$env:Path = "$bin;$env:Path"
Write-Host ""
Write-Host "FREE AI MR. JOE PLATFORM installed at $InstallDir"
Write-Host "Open a new PowerShell 7 window to use 'free-ai' from any directory."
if (-not $NoStart) { & $shim install }
else { Write-Host "Start later with: free-ai install" }
