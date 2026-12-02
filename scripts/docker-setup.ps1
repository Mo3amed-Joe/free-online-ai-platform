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

Assert-Command -Name "docker" -InstallHint "Install Docker Desktop and start its Linux-container engine."
docker compose version | Out-Null
if ($LASTEXITCODE -ne 0) { throw "Docker Compose v2 is required. Update Docker Desktop." }

$EnvPath = Join-Path $Root ".env"
if (-not (Test-Path -LiteralPath $EnvPath)) {
    $lines = @(
        "POSTGRES_ADMIN_PASSWORD=$(New-CryptoHex)"
        "APP_DB_PASSWORD=$(New-CryptoHex)"
        "BOOTSTRAP_TOKEN=$(New-CryptoHex)"
        "SECRETS_MASTER_KEY=$(New-CryptoBase64)"
    )
    $encoding = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllLines($EnvPath, $lines, $encoding)

    Write-Host "Created .env with cryptographically random secrets."
}
else {
    Write-Host "Using existing .env; it was not overwritten."
}

# Apply the private ACL to both new and pre-existing configuration files.
# An existing .env may have been copied from an unsafe location or inherited
# broad permissions; never start services until its ACL is restricted.
$envItem = Get-Item -LiteralPath $EnvPath -Force
if ($envItem.PSIsContainer) { throw ".env must be a regular file, not a directory." }
$identity = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
& icacls.exe $EnvPath /inheritance:r /remove:g "*S-1-1-0" "*S-1-5-32-545" "*S-1-5-11" /grant:r "$($identity):(R,W)" | Out-Null
if ($LASTEXITCODE -ne 0) {
    if ($lines) { Remove-Item -LiteralPath $EnvPath -Force }
    throw "Could not restrict .env permissions. No setup was started."
}

docker compose config --quiet
if ($LASTEXITCODE -ne 0) { throw "Docker Compose configuration validation failed." }

docker compose up --build --detach
if ($LASTEXITCODE -ne 0) { throw "Docker Compose failed to build or start the platform." }

if (-not $SkipHealthWait) {
    $deadline = (Get-Date).AddSeconds($HealthTimeoutSeconds)
    $healthy = $false
    while ((Get-Date) -lt $deadline) {
        try {
            $api = Invoke-WebRequest -Uri "http://127.0.0.1:3000/api/v1/health" -UseBasicParsing -TimeoutSec 5
            $web = Invoke-WebRequest -Uri "http://127.0.0.1:4173/health" -UseBasicParsing -TimeoutSec 5
            if ($api.StatusCode -ge 200 -and $api.StatusCode -lt 300 -and
                $web.StatusCode -ge 200 -and $web.StatusCode -lt 300) {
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
Write-Host "Free AI Mr. Joe Platform containers are running."
Write-Host "Web console: http://127.0.0.1:4173"
Write-Host "API health:  http://127.0.0.1:3000/api/v1/health"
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
Write-Host "Stop: docker compose down (preserves the database volume)"
