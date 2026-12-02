[CmdletBinding()]
param(
    [Parameter(Position=0)][string]$Command = "help",
    [Parameter(Position=1)][string]$Argument
)
$ErrorActionPreference = "Stop"
if ($Command -in @("-h","--help")) { $Command = "help" }
if ($Command -in @("-v","--version")) { $Command = "version" }
$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
Set-Location $Root

$ApiPort = 3000
$WebPort = 4173
$EnvPath = Join-Path $Root ".env"
if (Test-Path -LiteralPath $EnvPath) {
    foreach ($line in Get-Content -LiteralPath $EnvPath) {
        if ($line -match '^FREE_AI_API_PORT=(\d+)
function Compose([string[]]$ComposeArgs) {
    docker compose --project-directory $Root -f (Join-Path $Root "compose.yaml") @ComposeArgs
    if ($LASTEXITCODE -ne 0) { throw "Docker Compose command failed." }
}
function Show-Help {
    Write-Host ""
    Write-Host "FREE AI MR. JOE PLATFORM" -ForegroundColor Cyan
    Write-Host "Usage: free-ai <command>" -ForegroundColor Gray
    Write-Host "  install/start  Build and start the platform"
    Write-Host "  stop           Stop services; preserve database"
    Write-Host "  restart        Restart API and web"
    Write-Host "  status         Show containers and health"
    Write-Host "  doctor         Diagnose host prerequisites and service health"
    Write-Host "  logs [service] Follow service logs"
    Write-Host "  update         Pull latest selected Git ref and rebuild"
    Write-Host "  backup [file]  Create and verify PostgreSQL backup"
    Write-Host "  config         Validate Compose"
    Write-Host "  url            Print local console URL"
    Write-Host "  api-url        Print local API base URL"
    Write-Host "  version        Print product version and Git revision"
    Write-Host "  uninstall      Remove app; preserve database volume"
    Write-Host "Options: --help, -h, --version, -v"
}
switch ($Command) {
    "help" { Show-Help }
    "url" { Write-Output "http://127.0.0.1:$WebPort" }
    "api-url" { Write-Output "http://127.0.0.1:$ApiPort" }
    "version" {
        $manifest = Get-Content (Join-Path $Root "package.json") -Raw | ConvertFrom-Json
        $revision = git -C $Root rev-parse --short HEAD 2>$null
        if ($LASTEXITCODE -ne 0) { $revision = "source archive" }
        Write-Host "Free Online AI Platform $($manifest.version)"
        Write-Host "Git: $revision"
    }
    "config" { Compose @("config","--quiet"); Write-Host "Compose configuration: valid" }
    "doctor" {
        $errors = 0
        Write-Host "Free Online AI Platform system diagnostics"
        foreach ($tool in @("docker","git","openssl")) {
            if (Get-Command $tool -ErrorAction SilentlyContinue) { Write-Host "  [OK] $tool" }
            else { Write-Host "  [MISSING] $tool"; $errors++ }
        }
        if (Get-Command docker -ErrorAction SilentlyContinue) {
            docker compose version | Out-Null
            if ($LASTEXITCODE -eq 0) { Write-Host "  [OK] Docker Compose v2" }
            else { Write-Host "  [MISSING] Docker Compose v2"; $errors++ }
            docker info *> $null
            if ($LASTEXITCODE -eq 0) { Write-Host "  [OK] Docker daemon" }
            else { Write-Host "  [MISSING] Docker daemon is not running or accessible"; $errors++ }
            try { Compose @("config","--quiet"); Write-Host "  [OK] Compose configuration" }
            catch { Write-Host "  [ERROR] Compose configuration"; $errors++ }
        }
        if (Test-Path (Join-Path $Root ".env")) { Write-Host "  [OK] Private environment file exists" }
        else { Write-Host "  [WARN] .env not created yet; run free-ai install" }
        foreach ($endpoint in @(
            @{ Name = "API"; Url = "http://127.0.0.1:$ApiPort/api/v1/health" },
            @{ Name = "Web"; Url = "http://127.0.0.1:$WebPort/health" }
        )) {
            try { Invoke-WebRequest $endpoint.Url -UseBasicParsing -TimeoutSec 5 | Out-Null; Write-Host "  [OK] $($endpoint.Name) health" }
            catch { Write-Host "  [INFO] $($endpoint.Name) is not healthy (services may be stopped)" }
        }
        if ($errors -gt 0) { throw "Diagnostics found $errors blocking issue(s)." }
        Write-Host "Diagnostics completed."
    }
    { $_ -in "install","start" } { & (Join-Path $Root "scripts\docker-setup.ps1") }
    "stop" { Compose @("down") }
    "restart" { Compose @("restart","api","web") }
    "status" {
        Compose @("ps")
        try { Invoke-WebRequest "http://127.0.0.1:$ApiPort/api/v1/health" -UseBasicParsing -TimeoutSec 5 | Out-Null; Write-Host "API: healthy" } catch { Write-Host "API: unavailable" }
        try { Invoke-WebRequest "http://127.0.0.1:$WebPort/health" -UseBasicParsing -TimeoutSec 5 | Out-Null; Write-Host "Web: healthy" } catch { Write-Host "Web: unavailable" }
    }
    "logs" { if ($Argument) { Compose @("logs","-f","--tail=200",$Argument) } else { Compose @("logs","-f","--tail=200","api","web") } }
    "update" {
        git -C $Root pull --ff-only
        if ($LASTEXITCODE -ne 0) { throw "Git update failed; no deployment changes were made." }
        Compose @("up","--build","--detach")
    }
    "backup" {
        if (-not $Argument) { $Argument = Join-Path $HOME ("free-ai-backup-" + (Get-Date -Format "yyyyMMdd-HHmmss") + ".sql.gz") }
        $destination = [System.IO.Path]::GetFullPath($Argument)
        $parent = Split-Path -Parent $destination
        if ($parent) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
        $temporary = "$destination.tmp.$PID"
        $start = [System.Diagnostics.ProcessStartInfo]::new()
        $start.FileName = "docker"
        $start.UseShellExecute = $false
        $start.RedirectStandardOutput = $true
        $start.RedirectStandardError = $true
        foreach ($part in @("compose","--project-directory",$Root,"-f",(Join-Path $Root "compose.yaml"),"exec","-T","db","pg_dump","-U","postgres","-d","free_ai_platform")) {
            [void]$start.ArgumentList.Add($part)
        }
        $process = [System.Diagnostics.Process]::new()
        $process.StartInfo = $start
        if (-not $process.Start()) { throw "Could not start Docker for the database backup." }
        $stderrTask = $process.StandardError.ReadToEndAsync()
        try {
            $stream = [System.IO.File]::Create($temporary)
            try { $process.StandardOutput.BaseStream.CopyTo($stream) } finally { $stream.Dispose() }
            $process.WaitForExit()
            $stderr = $stderrTask.GetAwaiter().GetResult()
            if ($process.ExitCode -ne 0) { throw "pg_dump failed: $stderr" }
            $input = [System.IO.File]::OpenRead($temporary)
            try {
                $gzip = [System.IO.Compression.GZipStream]::new($input,[System.IO.Compression.CompressionMode]::Decompress)
                try { $gzip.CopyTo([System.IO.Stream]::Null) } finally { $gzip.Dispose() }
            } finally { $input.Dispose() }
            Move-Item -LiteralPath $temporary -Destination $destination -Force
            Write-Host "Verified backup created: $destination"
        } catch {
            if (Test-Path -LiteralPath $temporary) { Remove-Item -LiteralPath $temporary -Force }
            throw
        } finally { $process.Dispose() }
    }
    "uninstall" {
        Write-Host "This removes the application files and stops containers. The PostgreSQL data volume is preserved."
        $confirm = Read-Host "Continue? [y/N]"
        if ($confirm -match "^[Yy]$") {
            Compose @("down")
            $bin = Join-Path $Root "bin"
            $userPath = [Environment]::GetEnvironmentVariable("Path", "User")
            $parts = @($userPath -split ";" | Where-Object { $_ -and $_.TrimEnd("\") -ne $bin.TrimEnd("\") })
            [Environment]::SetEnvironmentVariable("Path", ($parts -join ";"), "User")
            Set-Location $HOME
            Remove-Item -LiteralPath $Root -Recurse -Force
            Write-Host "Application files removed. PostgreSQL data volume was preserved."
            Write-Host "Open a new terminal to refresh PATH."
        }
    }
    default { Show-Help; throw "Unknown command: $Command" }
}
) { $ApiPort = [int]$Matches[1] }
        if ($line -match '^FREE_AI_WEB_PORT=(\d+)
function Compose([string[]]$ComposeArgs) {
    docker compose --project-directory $Root -f (Join-Path $Root "compose.yaml") @ComposeArgs
    if ($LASTEXITCODE -ne 0) { throw "Docker Compose command failed." }
}
function Show-Help {
    Write-Host ""
    Write-Host "FREE AI MR. JOE PLATFORM" -ForegroundColor Cyan
    Write-Host "Usage: free-ai <command>" -ForegroundColor Gray
    Write-Host "  install/start  Build and start the platform"
    Write-Host "  stop           Stop services; preserve database"
    Write-Host "  restart        Restart API and web"
    Write-Host "  status         Show containers and health"
    Write-Host "  doctor         Diagnose host prerequisites and service health"
    Write-Host "  logs [service] Follow service logs"
    Write-Host "  update         Pull latest selected Git ref and rebuild"
    Write-Host "  backup [file]  Create and verify PostgreSQL backup"
    Write-Host "  config         Validate Compose"
    Write-Host "  url            Print local console URL"
    Write-Host "  version        Print product version and Git revision"
    Write-Host "  uninstall      Remove app; preserve database volume"
    Write-Host "Options: --help, -h, --version, -v"
}
switch ($Command) {
    "help" { Show-Help }
    "url" { Write-Output "http://127.0.0.1:4173" }
    "version" {
        $manifest = Get-Content (Join-Path $Root "package.json") -Raw | ConvertFrom-Json
        $revision = git -C $Root rev-parse --short HEAD 2>$null
        if ($LASTEXITCODE -ne 0) { $revision = "source archive" }
        Write-Host "Free Online AI Platform $($manifest.version)"
        Write-Host "Git: $revision"
    }
    "config" { Compose @("config","--quiet"); Write-Host "Compose configuration: valid" }
    "doctor" {
        $errors = 0
        Write-Host "Free Online AI Platform system diagnostics"
        foreach ($tool in @("docker","git","openssl")) {
            if (Get-Command $tool -ErrorAction SilentlyContinue) { Write-Host "  [OK] $tool" }
            else { Write-Host "  [MISSING] $tool"; $errors++ }
        }
        if (Get-Command docker -ErrorAction SilentlyContinue) {
            docker compose version | Out-Null
            if ($LASTEXITCODE -eq 0) { Write-Host "  [OK] Docker Compose v2" }
            else { Write-Host "  [MISSING] Docker Compose v2"; $errors++ }
            docker info *> $null
            if ($LASTEXITCODE -eq 0) { Write-Host "  [OK] Docker daemon" }
            else { Write-Host "  [MISSING] Docker daemon is not running or accessible"; $errors++ }
            try { Compose @("config","--quiet"); Write-Host "  [OK] Compose configuration" }
            catch { Write-Host "  [ERROR] Compose configuration"; $errors++ }
        }
        if (Test-Path (Join-Path $Root ".env")) { Write-Host "  [OK] Private environment file exists" }
        else { Write-Host "  [WARN] .env not created yet; run free-ai install" }
        foreach ($endpoint in @(
            @{ Name = "API"; Url = "http://127.0.0.1:$ApiPort/api/v1/health" },
            @{ Name = "Web"; Url = "http://127.0.0.1:$WebPort/health" }
        )) {
            try { Invoke-WebRequest $endpoint.Url -UseBasicParsing -TimeoutSec 5 | Out-Null; Write-Host "  [OK] $($endpoint.Name) health" }
            catch { Write-Host "  [INFO] $($endpoint.Name) is not healthy (services may be stopped)" }
        }
        if ($errors -gt 0) { throw "Diagnostics found $errors blocking issue(s)." }
        Write-Host "Diagnostics completed."
    }
    { $_ -in "install","start" } { & (Join-Path $Root "scripts\docker-setup.ps1") }
    "stop" { Compose @("down") }
    "restart" { Compose @("restart","api","web") }
    "status" {
        Compose @("ps")
        try { Invoke-WebRequest "http://127.0.0.1:$ApiPort/api/v1/health" -UseBasicParsing -TimeoutSec 5 | Out-Null; Write-Host "API: healthy" } catch { Write-Host "API: unavailable" }
        try { Invoke-WebRequest "http://127.0.0.1:$WebPort/health" -UseBasicParsing -TimeoutSec 5 | Out-Null; Write-Host "Web: healthy" } catch { Write-Host "Web: unavailable" }
    }
    "logs" { if ($Argument) { Compose @("logs","-f","--tail=200",$Argument) } else { Compose @("logs","-f","--tail=200","api","web") } }
    "update" {
        git -C $Root pull --ff-only
        if ($LASTEXITCODE -ne 0) { throw "Git update failed; no deployment changes were made." }
        Compose @("up","--build","--detach")
    }
    "backup" {
        if (-not $Argument) { $Argument = Join-Path $HOME ("free-ai-backup-" + (Get-Date -Format "yyyyMMdd-HHmmss") + ".sql.gz") }
        $destination = [System.IO.Path]::GetFullPath($Argument)
        $parent = Split-Path -Parent $destination
        if ($parent) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
        $temporary = "$destination.tmp.$PID"
        $start = [System.Diagnostics.ProcessStartInfo]::new()
        $start.FileName = "docker"
        $start.UseShellExecute = $false
        $start.RedirectStandardOutput = $true
        $start.RedirectStandardError = $true
        foreach ($part in @("compose","--project-directory",$Root,"-f",(Join-Path $Root "compose.yaml"),"exec","-T","db","pg_dump","-U","postgres","-d","free_ai_platform")) {
            [void]$start.ArgumentList.Add($part)
        }
        $process = [System.Diagnostics.Process]::new()
        $process.StartInfo = $start
        if (-not $process.Start()) { throw "Could not start Docker for the database backup." }
        $stderrTask = $process.StandardError.ReadToEndAsync()
        try {
            $stream = [System.IO.File]::Create($temporary)
            try { $process.StandardOutput.BaseStream.CopyTo($stream) } finally { $stream.Dispose() }
            $process.WaitForExit()
            $stderr = $stderrTask.GetAwaiter().GetResult()
            if ($process.ExitCode -ne 0) { throw "pg_dump failed: $stderr" }
            $input = [System.IO.File]::OpenRead($temporary)
            try {
                $gzip = [System.IO.Compression.GZipStream]::new($input,[System.IO.Compression.CompressionMode]::Decompress)
                try { $gzip.CopyTo([System.IO.Stream]::Null) } finally { $gzip.Dispose() }
            } finally { $input.Dispose() }
            Move-Item -LiteralPath $temporary -Destination $destination -Force
            Write-Host "Verified backup created: $destination"
        } catch {
            if (Test-Path -LiteralPath $temporary) { Remove-Item -LiteralPath $temporary -Force }
            throw
        } finally { $process.Dispose() }
    }
    "uninstall" {
        Write-Host "This removes the application files and stops containers. The PostgreSQL data volume is preserved."
        $confirm = Read-Host "Continue? [y/N]"
        if ($confirm -match "^[Yy]$") {
            Compose @("down")
            $bin = Join-Path $Root "bin"
            $userPath = [Environment]::GetEnvironmentVariable("Path", "User")
            $parts = @($userPath -split ";" | Where-Object { $_ -and $_.TrimEnd("\") -ne $bin.TrimEnd("\") })
            [Environment]::SetEnvironmentVariable("Path", ($parts -join ";"), "User")
            Set-Location $HOME
            Remove-Item -LiteralPath $Root -Recurse -Force
            Write-Host "Application files removed. PostgreSQL data volume was preserved."
            Write-Host "Open a new terminal to refresh PATH."
        }
    }
    default { Show-Help; throw "Unknown command: $Command" }
}
) { $WebPort = [int]$Matches[1] }
    }
}

function Compose([string[]]$ComposeArgs) {
    docker compose --project-directory $Root -f (Join-Path $Root "compose.yaml") @ComposeArgs
    if ($LASTEXITCODE -ne 0) { throw "Docker Compose command failed." }
}
function Show-Help {
    Write-Host ""
    Write-Host "FREE AI MR. JOE PLATFORM" -ForegroundColor Cyan
    Write-Host "Usage: free-ai <command>" -ForegroundColor Gray
    Write-Host "  install/start  Build and start the platform"
    Write-Host "  stop           Stop services; preserve database"
    Write-Host "  restart        Restart API and web"
    Write-Host "  status         Show containers and health"
    Write-Host "  doctor         Diagnose host prerequisites and service health"
    Write-Host "  logs [service] Follow service logs"
    Write-Host "  update         Pull latest selected Git ref and rebuild"
    Write-Host "  backup [file]  Create and verify PostgreSQL backup"
    Write-Host "  config         Validate Compose"
    Write-Host "  url            Print local console URL"
    Write-Host "  version        Print product version and Git revision"
    Write-Host "  uninstall      Remove app; preserve database volume"
    Write-Host "Options: --help, -h, --version, -v"
}
switch ($Command) {
    "help" { Show-Help }
    "url" { Write-Output "http://127.0.0.1:4173" }
    "version" {
        $manifest = Get-Content (Join-Path $Root "package.json") -Raw | ConvertFrom-Json
        $revision = git -C $Root rev-parse --short HEAD 2>$null
        if ($LASTEXITCODE -ne 0) { $revision = "source archive" }
        Write-Host "Free Online AI Platform $($manifest.version)"
        Write-Host "Git: $revision"
    }
    "config" { Compose @("config","--quiet"); Write-Host "Compose configuration: valid" }
    "doctor" {
        $errors = 0
        Write-Host "Free Online AI Platform system diagnostics"
        foreach ($tool in @("docker","git","openssl")) {
            if (Get-Command $tool -ErrorAction SilentlyContinue) { Write-Host "  [OK] $tool" }
            else { Write-Host "  [MISSING] $tool"; $errors++ }
        }
        if (Get-Command docker -ErrorAction SilentlyContinue) {
            docker compose version | Out-Null
            if ($LASTEXITCODE -eq 0) { Write-Host "  [OK] Docker Compose v2" }
            else { Write-Host "  [MISSING] Docker Compose v2"; $errors++ }
            docker info *> $null
            if ($LASTEXITCODE -eq 0) { Write-Host "  [OK] Docker daemon" }
            else { Write-Host "  [MISSING] Docker daemon is not running or accessible"; $errors++ }
            try { Compose @("config","--quiet"); Write-Host "  [OK] Compose configuration" }
            catch { Write-Host "  [ERROR] Compose configuration"; $errors++ }
        }
        if (Test-Path (Join-Path $Root ".env")) { Write-Host "  [OK] Private environment file exists" }
        else { Write-Host "  [WARN] .env not created yet; run free-ai install" }
        foreach ($endpoint in @(
            @{ Name = "API"; Url = "http://127.0.0.1:$ApiPort/api/v1/health" },
            @{ Name = "Web"; Url = "http://127.0.0.1:$WebPort/health" }
        )) {
            try { Invoke-WebRequest $endpoint.Url -UseBasicParsing -TimeoutSec 5 | Out-Null; Write-Host "  [OK] $($endpoint.Name) health" }
            catch { Write-Host "  [INFO] $($endpoint.Name) is not healthy (services may be stopped)" }
        }
        if ($errors -gt 0) { throw "Diagnostics found $errors blocking issue(s)." }
        Write-Host "Diagnostics completed."
    }
    { $_ -in "install","start" } { & (Join-Path $Root "scripts\docker-setup.ps1") }
    "stop" { Compose @("down") }
    "restart" { Compose @("restart","api","web") }
    "status" {
        Compose @("ps")
        try { Invoke-WebRequest "http://127.0.0.1:$ApiPort/api/v1/health" -UseBasicParsing -TimeoutSec 5 | Out-Null; Write-Host "API: healthy" } catch { Write-Host "API: unavailable" }
        try { Invoke-WebRequest "http://127.0.0.1:$WebPort/health" -UseBasicParsing -TimeoutSec 5 | Out-Null; Write-Host "Web: healthy" } catch { Write-Host "Web: unavailable" }
    }
    "logs" { if ($Argument) { Compose @("logs","-f","--tail=200",$Argument) } else { Compose @("logs","-f","--tail=200","api","web") } }
    "update" {
        git -C $Root pull --ff-only
        if ($LASTEXITCODE -ne 0) { throw "Git update failed; no deployment changes were made." }
        Compose @("up","--build","--detach")
    }
    "backup" {
        if (-not $Argument) { $Argument = Join-Path $HOME ("free-ai-backup-" + (Get-Date -Format "yyyyMMdd-HHmmss") + ".sql.gz") }
        $destination = [System.IO.Path]::GetFullPath($Argument)
        $parent = Split-Path -Parent $destination
        if ($parent) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
        $temporary = "$destination.tmp.$PID"
        $start = [System.Diagnostics.ProcessStartInfo]::new()
        $start.FileName = "docker"
        $start.UseShellExecute = $false
        $start.RedirectStandardOutput = $true
        $start.RedirectStandardError = $true
        foreach ($part in @("compose","--project-directory",$Root,"-f",(Join-Path $Root "compose.yaml"),"exec","-T","db","pg_dump","-U","postgres","-d","free_ai_platform")) {
            [void]$start.ArgumentList.Add($part)
        }
        $process = [System.Diagnostics.Process]::new()
        $process.StartInfo = $start
        if (-not $process.Start()) { throw "Could not start Docker for the database backup." }
        $stderrTask = $process.StandardError.ReadToEndAsync()
        try {
            $stream = [System.IO.File]::Create($temporary)
            try { $process.StandardOutput.BaseStream.CopyTo($stream) } finally { $stream.Dispose() }
            $process.WaitForExit()
            $stderr = $stderrTask.GetAwaiter().GetResult()
            if ($process.ExitCode -ne 0) { throw "pg_dump failed: $stderr" }
            $input = [System.IO.File]::OpenRead($temporary)
            try {
                $gzip = [System.IO.Compression.GZipStream]::new($input,[System.IO.Compression.CompressionMode]::Decompress)
                try { $gzip.CopyTo([System.IO.Stream]::Null) } finally { $gzip.Dispose() }
            } finally { $input.Dispose() }
            Move-Item -LiteralPath $temporary -Destination $destination -Force
            Write-Host "Verified backup created: $destination"
        } catch {
            if (Test-Path -LiteralPath $temporary) { Remove-Item -LiteralPath $temporary -Force }
            throw
        } finally { $process.Dispose() }
    }
    "uninstall" {
        Write-Host "This removes the application files and stops containers. The PostgreSQL data volume is preserved."
        $confirm = Read-Host "Continue? [y/N]"
        if ($confirm -match "^[Yy]$") {
            Compose @("down")
            $bin = Join-Path $Root "bin"
            $userPath = [Environment]::GetEnvironmentVariable("Path", "User")
            $parts = @($userPath -split ";" | Where-Object { $_ -and $_.TrimEnd("\") -ne $bin.TrimEnd("\") })
            [Environment]::SetEnvironmentVariable("Path", ($parts -join ";"), "User")
            Set-Location $HOME
            Remove-Item -LiteralPath $Root -Recurse -Force
            Write-Host "Application files removed. PostgreSQL data volume was preserved."
            Write-Host "Open a new terminal to refresh PATH."
        }
    }
    default { Show-Help; throw "Unknown command: $Command" }
}
