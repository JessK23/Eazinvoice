$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
. (Join-Path $PSScriptRoot 'phase-3a-recovery-r2-acl.ps1')

$repo = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$targetId = 'phase3a-recovery-r2'
$secretPath = Join-Path $repo '.env.phase3a-recovery-r2'
$evidencePath = Join-Path $repo 'evidence/phase3a-recovery-r2'
$expected = @{ Host = '127.0.0.1'; Port = 55496; Database = 'eazinvoice_phase3a_recovery_r2'; Container = 'phase3a-recovery-r2'; Volume = 'eazinvoice-phase3a-recovery-data-r2'; Network = 'eazinvoice-phase3a-recovery-net-r2' }

if ((Get-Location).Path -ne $repo) { throw 'Run this preflight from the repository root' }
if ($env:DATABASE_URL) { throw 'Ambient DATABASE_URL is forbidden' }
if ($env:PHASE3A_RECOVERY_EXECUTION_APPROVED -eq 'true' -or $env:PHASE3A_EXECUTION_APPROVED -eq 'true') { throw 'Execution authorization must remain disabled' }
if (-not (Test-Path $secretPath)) {
  $random = New-Object byte[] 48
  $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
  try { $rng.GetBytes($random) } finally { $rng.Dispose() }
  $password = [Convert]::ToBase64String($random)
  $content = @("POSTGRES_DB=$($expected.Database)", 'POSTGRES_USER=phase3a_admin_r2', "POSTGRES_PASSWORD=$password", "PHASE3A_HOST=$($expected.Host)", "PHASE3A_PORT=$($expected.Port)") -join "`n"
  $bytes = [Text.Encoding]::UTF8.GetBytes($content + "`n")
  $stream = [IO.File]::Open($secretPath, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write, [IO.FileShare]::None)
  try { $stream.Write($bytes, 0, $bytes.Length) } finally { $stream.Dispose() }
}

$acl = Get-Acl $secretPath
$identities = Get-RestrictedCredentialIdentities
Test-RestrictedCredentialAcl -Acl $acl -CurrentUserSid $identities.CurrentUserSid -SystemSid $identities.SystemSid | Out-Null
$trackedFiles = @(git ls-files --cached -- '.env.phase3a-recovery-r2')
if ($LASTEXITCODE -ne 0) {
    throw 'Unable to verify credential Git tracking status'
}
if ($trackedFiles.Count -gt 0) {
    throw 'Credential file is tracked by Git'
}

if (Test-Path $evidencePath) {
  if ((Get-ChildItem -LiteralPath $evidencePath -Force | Measure-Object).Count -ne 0) { throw 'R2 evidence directory is not empty' }
} else { New-Item -ItemType Directory -Path $evidencePath | Out-Null }

$port = Get-NetTCPConnection -LocalAddress $expected.Host -LocalPort $expected.Port -ErrorAction SilentlyContinue
$dockerAvailable = $true
try { docker version --format '{{.Server.Version}}' | Out-Null } catch { throw 'Docker inspection failed; refusing to classify R2 as ready' }
$resources = @{ container = ''; volume = ''; network = '' }
if ($dockerAvailable) {
  $resources.container = [string](docker ps -a --filter "name=^/$($expected.Container)$" --format '{{.Names}}')
  if ($LASTEXITCODE -ne 0) {
    throw 'Unable to inspect Recovery R2 Docker container'
  }

  $resources.volume = [string](docker volume ls --filter "name=^$($expected.Volume)$" --format '{{.Name}}')
  if ($LASTEXITCODE -ne 0) {
    throw 'Unable to inspect Recovery R2 Docker volume'
  }

  $resources.network = [string](docker network ls --filter "name=^$($expected.Network)$" --format '{{.Name}}')
  if ($LASTEXITCODE -ne 0) {
    throw 'Unable to inspect Recovery R2 Docker network'
  }

  $resources.container = ([string]::Join("", @($resources.container))).Trim()
  $resources.volume = ([string]::Join("", @($resources.volume))).Trim()
  $resources.network = ([string]::Join("", @($resources.network))).Trim()
}
$probe = node scripts/phase-3a-recovery-r2-execution.mjs --recovery-r2-cli-probe
if ($LASTEXITCODE -ne 0) { throw 'R2 CLI probe failed' }
$payload = $probe | ConvertFrom-Json
if ($payload.status -ne 'CLI_PROBE' -or $payload.target.targetId -ne $targetId -or [int]$payload.migrationCount -ne 45 -or $payload.execution -ne 'NOT_RUN' -or $payload.recovery -ne 'R2_ONLY') { throw 'R2 CLI probe identity mismatch' }

[pscustomobject]@{ status = if ($dockerAvailable -and -not $port -and -not $resources.container -and -not $resources.volume -and -not $resources.network) { 'READY_FOR_AUTHORIZATION_REVIEW' } else { 'BLOCKED' }; target = $targetId; portAvailable = (-not [bool]$port); dockerAvailable = $dockerAvailable; credentialCreated = $true; evidenceReady = $true; cliProbe = 'PASS' } | ConvertTo-Json -Compress
