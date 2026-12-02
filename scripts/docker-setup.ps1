[CmdletBinding()]
param(
    [switch]$SkipHealthWait,
    [int]$HealthTimeoutSeconds = 300
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
Set-Location $Root

function Assert-Command {
    param([string]$Name, [string]$InstallHint)
    if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
        throw "$Name is required. $InstallHint"
    }
}

function New-CryptoHex {
    param([int]$Bytes = 32)
    $buffer = New-Object byte[] $Bytes
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($buffer) } finally { $rng.Dispose() }
    return ([Convert]::ToHexString($buffer)).ToLowerInvariant()
}

function New-CryptoBase64 {
    param([int]$Bytes = 32)
    $buffer = New-Object byte[] $Bytes
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($buffer) } finally { $rng.Dispose() }
    return [Convert]::ToBase64String($buffer)
}

function Get-FreePort {
    param([int]$StartPort, [int]$RangeBase)
    for ($offset = 0; $offset -lt 10000; $offset++) {
        $candidate = $RangeBase + (($StartPort - $RangeBase + $offset) % 10000)
        $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $candidate)
        try {
            $listener.Start()
            return $candidate
        }
        catch { }
        finally { try { $listener.Stop() } catch { } }
    }
    throw "No free host port was found in the requested local port range."
}

Assert-Command -Name "docker" -InstallHint "Install Docker Desktop and start its Linux-container engine."
docker compose version | Out-Null
if ($LASTEXITCODE -ne 0) { throw "Docker Compose v2 is required. Update Docker Desktop." }

$EnvPath = Join-Path $Root ".env"
if (-not (Test-Path -LiteralPath $EnvPath)) {
    $userName = [Environment]::UserName.ToLowerInvariant()
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try { $userHash = [Convert]::ToHexString($sha.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($userName))).ToLowerInvariant() }
    finally { $sha.Dispose() }
    $seed = [Convert]::ToUInt32($userHash.Substring(0, 8), 16)
    $apiPort = Get-FreePort -StartPort (30000 + ($seed % 10000)) -RangeBase 30000
    $webPort = Get-FreePort -StartPort (40000 + ($seed % 10000)) -RangeBase 40000
    $lines = @(
        "POSTGRES_ADMIN_PASSWORD=$(New-CryptoHex)"
        "APP_DB_PASSWORD=$(New-CryptoHex)"
        "BOOTSTRAP_TOKEN=$(New-CryptoHex)"
        "SECRETS_MASTER_KEY=$(New-CryptoBase64)"
        "COMPOSE_PROJECT_NAME=freeai-u$($userHash.Substring(0, 10))"
        "FREE_AI_API_PORT=$apiPort"
        "FREE_AI_WEB_PORT=$webPort"
    )
    $encoding = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllLines($EnvPath, $lines, $encoding)
    Write-Host "Created private .env with per-user Compose identity and ports."
}
else {
    # Existing installations keep their original Compose project and data volume.
    $existing = Get-Content -LiteralPath $EnvPath
    $append = @()
    if (-not ($existing | Where-Object { $_ -match '^COMPOSE_PROJECT_NAME=' })) { $append += "COMPOSE_PROJECT_NAME=free-ai-platform" }
    if (-not ($existing | Where-Object { $_ -match '^FREE_AI_API_PORT=' })) { $append += "FREE_AI_API_PORT=3000" }
    if (-not ($existing | Where-Object { $_ -match '^FREE_AI_WEB_PORT=' })) { $append += "FREE_AI_WEB_PORT=4173" }
    if ($append.Count -gt 0) { Add-Content -LiteralPath $EnvPath -Value $append -Encoding utf8 }
    Write-Host "Using existing .env; existing secrets and project identity were preserved."
}

$EnvValues = @{}
foreach ($line in Get-Content -LiteralPath $EnvPath) {
    if ($line -match '^\s*([^#=\s]+)\s*=(.*)$') { $EnvValues[$Matches[1]] = $Matches[2].Trim() }
}
$projectName = $EnvValues["COMPOSE_PROJECT_NAME"]
if ($projectName -notmatch '^[a-z0-9][a-z0-9_-]*$') { throw "COMPOSE_PROJECT_NAME in .env is invalid." }
$env:COMPOSE_PROJECT_NAME = $projectName
$ApiPort = 0
$WebPort = 0
if (-not [int]::TryParse($EnvValues["FREE_AI_API_PORT"], [ref]$ApiPort) -or $ApiPort -lt 1024 -or $ApiPort -gt 65535) { throw "FREE_AI_API_PORT in .env is invalid." }
if (-not [int]::TryParse($EnvValues["FREE_AI_WEB_PORT"], [ref]$WebPort) -or $WebPort -lt 1024 -or $WebPort -gt 65535) { throw "FREE_AI_WEB_PORT in .env is invalid." }
if ($ApiPort -eq $WebPort) { throw "API and web host ports must be different." }

# Apply the private ACL to both new and pre-existing configuration files.
$envItem = Get-Item -LiteralPath $EnvPath -Force
if ($envItem.PSIsContainer) { throw ".env must be a regular file, not a directory." }
$identity = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
& icacls.exe $EnvPath /inheritance:r /remove:g "*S-1-1-0" "*S-1-5-32-545" "*S-1-5-11" /grant:r "$($identity):(R,W)" | Out-Null
if ($LASTEXITCODE -ne 0) { throw "Could not restrict .env permissions. No setup was started." }

docker compose config --quiet
if ($LASTEXITCODE -ne 0) { throw "Docker Compose configuration validation failed." }

docker compose up --build --detach
if ($LASTEXITCODE -ne 0) { throw "Docker Compose failed to build or start the platform." }

if (-not $SkipHealthWait) {
    $deadline = (Get-Date).AddSeconds($HealthTimeoutSeconds)
    $healthy = $false
    while ((Get-Date) -lt $deadline) {
        try {
            $api = Invoke-WebRequest -Uri "http://127.0.0.1:$ApiPort/api/v1/health" -UseBasicParsing -TimeoutSec 5
            $web = Invoke-WebRequest -Uri "http://127.0.0.1:$WebPort/health" -UseBasicParsing -TimeoutSec 5
            if ($api.StatusCode -ge 200 -and $api.StatusCode -lt 300 -and $web.StatusCode -ge 200 -and $web.StatusCode -lt 300) {
                $healthy = $true
                break
            }
        }
        catch { Start-Sleep -Seconds 5 }
        Start-Sleep -Seconds 2
    }
    if (-not $healthy) {
        docker compose ps
        docker compose logs --tail=100 api web
        throw "The API and web console did not become healthy within $HealthTimeoutSeconds seconds."
    }
}

Write-Host ""
Write-Host "Free Online AI Platform containers are running."
Write-Host "Web console: http://127.0.0.1:$WebPort"
Write-Host "API health:  http://127.0.0.1:$ApiPort/api/v1/health"
Write-Host ""
Write-Host "Read the one-time owner bootstrap token (keep it private):"
Write-Host "  Select-String '^BOOTSTRAP_TOKEN=' .env"
Write-Host ""
Write-Host "Then open the web console, complete owner setup, save the generated credentials,"
Write-Host "sign in, and change the temporary password."
Write-Host "After bootstrap, remove BOOTSTRAP_TOKEN from .env and recreate the API container."
Write-Host "Keep SECRETS_MASTER_KEY backed up securely; losing it makes provider credentials unreadable."
Write-Host ""
Write-Host "Logs: docker compose logs -f api web"
Write-Host "Stop: docker compose down (preserves this user's database volume)"
