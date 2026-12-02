[CmdletBinding()]
param(
    [Parameter(Position=0)][ValidateSet("help","install","start","stop","restart","status","logs","update","backup","config","url","version","uninstall")][string]$Command = "help",
    [Parameter(Position=1)][string]$Argument
)
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
Set-Location $Root
function Compose([string[]]$ComposeArgs) {
    docker compose --project-directory $Root -f (Join-Path $Root "compose.yaml") @ComposeArgs
    if ($LASTEXITCODE -ne 0) { throw "Docker Compose command failed." }
}
function Show-Help {
    Write-Host "FREE AI" -ForegroundColor Cyan\n    Write-Host "PLATFORM" -ForegroundColor Magenta
    Write-Host "Usage: free-ai <command>"
    Write-Host "  install/start  Build and start the platform"
    Write-Host "  stop           Stop services; preserve database"
    Write-Host "  restart        Restart API and web"
    Write-Host "  status         Show containers and health"
    Write-Host "  logs [service] Follow service logs"
    Write-Host "  update         Pull latest selected Git ref and rebuild"
    Write-Host "  backup [file]  Create compressed PostgreSQL backup"
    Write-Host "  config         Validate Compose"
    Write-Host "  url            Print local console URL"
    Write-Host "  version        Print Git revision"
    Write-Host "  uninstall      Stop services; preserve database volume"
}
switch ($Command) {
    "help" { Show-Help }
    "url" { Write-Output "http://127.0.0.1:4173" }
    "version" { git rev-parse --short HEAD }
    "config" { Compose @("config","--quiet"); Write-Host "Compose configuration: valid" }
    { $_ -in "install","start" } { & (Join-Path $Root "scripts\docker-setup.ps1") }
    "stop" { Compose @("down") }
    "restart" { Compose @("restart","api","web") }
    "status" {
        Compose @("ps")
        try { Invoke-WebRequest "http://127.0.0.1:3000/api/v1/health" -UseBasicParsing -TimeoutSec 5 | Out-Null; Write-Host "API: healthy" } catch { Write-Host "API: unavailable" }
        try { Invoke-WebRequest "http://127.0.0.1:4173/health" -UseBasicParsing -TimeoutSec 5 | Out-Null; Write-Host "Web: healthy" } catch { Write-Host "Web: unavailable" }
    }
    "logs" { if ($Argument) { Compose @("logs","-f","--tail=200",$Argument) } else { Compose @("logs","-f","--tail=200","api","web") } }
    "update" {
        git pull --ff-only
        if ($LASTEXITCODE -ne 0) { throw "Git update failed; no deployment changes were made." }
        Compose @("up","--build","--detach")
    }
    "backup" {
        if (-not $Argument) { $Argument = Join-Path $HOME ("free-ai-backup-" + (Get-Date -Format "yyyyMMdd-HHmmss") + ".sql.gz") }
        $tmp = "$Argument.sql"
        Compose @("exec","-T","db","pg_dump","-U","postgres","-d","free_ai_platform") | Out-File -FilePath $tmp -Encoding utf8
        $input = [System.IO.File]::OpenRead($tmp)
        $output = [System.IO.File]::Create($Argument)
        try { $gzip = [System.IO.Compression.GzipStream]::new($output,[System.IO.Compression.CompressionLevel]::Optimal); try { $input.CopyTo($gzip) } finally { $gzip.Dispose() } } finally { $input.Dispose(); $output.Dispose(); Remove-Item $tmp -Force }
        Write-Host "Backup created: $Argument"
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
}
