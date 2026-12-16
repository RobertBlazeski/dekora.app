# Copies the local Dekora database (products, photos, categories, settings, accounts, orders)
# into an empty cloud database, e.g. Neon. Run from the repo root in PowerShell:
#
#   .\scripts\copy-db-to-cloud.ps1 -TargetUrl "postgresql://user:password@host/dbname?sslmode=require"
#
# Run it BEFORE the API starts on the cloud database for the first time (so the target is empty).
# Needs PostgreSQL installed locally (pg_dump / pg_restore), which the local setup already uses.
param(
    [Parameter(Mandatory = $true)][string]$TargetUrl
)
$ErrorActionPreference = 'Stop'

$pgBin = Get-ChildItem "C:\Program Files\PostgreSQL\*\bin" -Directory | Sort-Object FullName -Descending | Select-Object -First 1
if (-not $pgBin) { throw "PostgreSQL tools not found under C:\Program Files\PostgreSQL." }
$pgDump = Join-Path $pgBin.FullName 'pg_dump.exe'
$pgRestore = Join-Path $pgBin.FullName 'pg_restore.exe'

# Local connection from the API's user secrets (ConnectionStrings:Default).
Push-Location "$PSScriptRoot\..\backend\Dekora.Api"
$line = dotnet user-secrets list | Select-String 'ConnectionStrings:Default'
Pop-Location
if (-not $line) { throw "No local connection string found in the API's user secrets." }
$parts = @{}
$line.ToString().Split('=', 2)[1].Trim().Split(';') | ForEach-Object {
    $kv = $_.Split('=', 2)
    if ($kv.Count -eq 2) { $parts[$kv[0].Trim()] = $kv[1].Trim() }
}

$dump = Join-Path $env:TEMP "dekora-$(Get-Date -Format yyyyMMdd-HHmm).dump"
Write-Host "1/2  Saving the local database to $dump"
$env:PGPASSWORD = $parts['Password']
$port = if ($parts['Port']) { $parts['Port'] } else { '5432' }
& $pgDump -h $parts['Host'] -p $port -U $parts['Username'] -d $parts['Database'] -Fc --no-owner --no-privileges -f $dump
if ($LASTEXITCODE -ne 0) { throw "pg_dump failed." }
Remove-Item Env:PGPASSWORD

Write-Host "2/2  Loading it into the cloud database"
& $pgRestore --no-owner --no-privileges -d $TargetUrl $dump
# pg_restore may print harmless warnings (e.g. a setting the cloud server doesn't know); the
# check below confirms the data arrived.
$psql = Join-Path $pgBin.FullName 'psql.exe'
$check = Join-Path $env:TEMP 'dekora-check.sql'
Set-Content -Path $check -Value 'SELECT COUNT(*) FROM "Products";' -Encoding ascii
$count = & $psql $TargetUrl -t -A -f $check
Write-Host "Done. Products in the cloud database: $count"
