[CmdletBinding()]
param([switch]$Execute)

$ErrorActionPreference = 'Stop'
$script:RepositoryRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$script:StateRoot = if ($env:LOCALAPPDATA) { $env:LOCALAPPDATA } else { $env:TEMP }
$script:StateDir = Join-Path $script:StateRoot 'EazInvoiceStage1E'
. (Join-Path $PSScriptRoot 'lib\stage-1e-docker-classifier.ps1')
Import-Module (Join-Path $PSScriptRoot 'lib\stage-1e-journal-lock.psm1') -Force

function Get-Stage1eRunRecordDirectory { New-Item -ItemType Directory -Path $script:StateDir -Force | Out-Null; return $script:StateDir }
function Assert-NoStage1eOrphans {
  $dir = Get-Stage1eRunRecordDirectory
  $records = Get-ChildItem -LiteralPath $dir -Filter 'run-*.json' -File -ErrorAction SilentlyContinue
  $active = @($records | ForEach-Object { try { $r = Get-Content $_.FullName -Raw | ConvertFrom-Json; if ($r.status -eq 'ABANDONED' -or $r.status -eq 'ACTIVE') { $r } } catch { throw "Invalid Stage 1E recovery record: $($_.Name)" } })
  if ($active.Count -gt 0) { throw "Stage 1E refuses a new run while unresolved owned records exist: $((($active | ForEach-Object runId) -join ', '))" }
}
function Test-Stage1eJournalTransition($From, $To) {
  $allowed = @{
    INITIALIZING = @('INITIALIZING','ACTIVE','ABANDONED','CLEANUP_PENDING')
    ACTIVE = @('ACTIVE','ABANDONED','CLEANUP_PENDING')
    ABANDONED = @('ABANDONED','CLEANUP_PENDING','CLEANED')
    CLEANUP_PENDING = @('CLEANUP_PENDING','CLEANED')
    CLEANED = @('CLEANED')
  }
  return $allowed.ContainsKey($From) -and ($allowed[$From] -contains $To)
}
function Write-Stage1eJournal($Status, $Reason = $null) {
  $dir = Get-Stage1eRunRecordDirectory
  $lock = Acquire-Stage1eJournalLock -Directory $dir -RunId $script:RunId
  try {
    $final = Join-Path $dir ("$($script:RunId).json")
    $current = if (Test-Path -LiteralPath $final) { Get-Content -LiteralPath $final -Raw | ConvertFrom-Json } else { $null }
    if ($current) {
      if ($null -eq $current.schemaVersion -or $null -eq $current.journalVersion -or $current.schemaVersion -ne 1) { throw 'Unsupported or missing Stage 1E journal version.' }
      if (-not (Test-Stage1eJournalTransition $current.status $Status)) { throw "Illegal Stage 1E journal transition: $($current.status) -> $Status" }
      $version = [int]$current.journalVersion + 1
    } else { $version = 1 }
    $record = [ordered]@{ schemaVersion=1; journalVersion=$version; runId=$script:RunId; container=$target.container; database=$target.database; ownershipLabel=$target.ownershipLabel; status=$Status; actor='powershell-supervisor'; updatedAt=[DateTime]::UtcNow.ToString('o'); diagnostics=$script:DiagnosticDir }
    if ($Reason) { $record.reason = ($Reason -replace '(?i)(password|token|secret|connectionString|databaseUrl)\s*[=:]\s*[^\s,;]+', '$1=[REDACTED]') }
    $tmp = Join-Path $dir (".$($script:RunId).$PID.$([guid]::NewGuid().ToString('N')).tmp")
    $record | ConvertTo-Json -Compress | Set-Content -LiteralPath $tmp -Encoding UTF8 -NoNewline
    Move-Item -LiteralPath $tmp -Destination $final -Force
  } finally { Release-Stage1eJournalLock $lock }
}
function Get-Stage1eDockerAbsence($Container) {
  $result = Invoke-Stage1eProcessCapture -FileName 'docker' -Arguments @('inspect', $Container) -RequestedIdentity $Container
  if ($result.ExitCode -eq 0) { $result | Add-Member -NotePropertyName Identity -NotePropertyValue $Container }
  return Get-Stage1eDockerClassification -Result $result
}

function Assert-Stage1eSafeEnvironment {
  $forbidden = @('DATABASE_URL', 'EAZINVOICE_SESSION_DATABASE_URL', 'EAZINVOICE_PROVISIONING_DATABASE_URL', 'EAZINVOICE_E2E_BOOTSTRAP_DATABASE_URL', 'RENDER_DATABASE_URL', 'RENDER_EXTERNAL_URL')
  $present = @($forbidden | Where-Object { [Environment]::GetEnvironmentVariable($_) })
  if ($present.Count -gt 0) { throw "Stage 1E refuses execution while protected/ambient configuration is present: $($present -join ', ')" }
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Stage 1E requires node on PATH.' }
  if (-not $env:STAGE_1E_RUNTIME_BOOTSTRAP) { throw 'STAGE_1E_RUNTIME_BOOTSTRAP is required.' }
  $bootstrapPath = $env:STAGE_1E_RUNTIME_BOOTSTRAP
  if (-not [IO.Path]::IsPathRooted($bootstrapPath)) { $bootstrapPath = Join-Path $script:RepositoryRoot $bootstrapPath }
  $bootstrapPath = [IO.Path]::GetFullPath($bootstrapPath)
  $rootWithSlash = ([IO.Path]::GetFullPath($script:RepositoryRoot)).TrimEnd([IO.Path]::DirectorySeparatorChar, [IO.Path]::AltDirectorySeparatorChar) + [IO.Path]::DirectorySeparatorChar
  if (-not $bootstrapPath.StartsWith($rootWithSlash, [StringComparison]::OrdinalIgnoreCase)) { throw 'Stage 1E bootstrap must be inside the repository.' }
  if (-not (Test-Path -LiteralPath $bootstrapPath -PathType Leaf)) { throw "Stage 1E bootstrap does not exist: $bootstrapPath" }
  [pscustomobject]@{ Bootstrap = $bootstrapPath; AmbientDatabaseConfiguration = $false; Repository = $script:RepositoryRoot }
}

$script:RunId = if ($env:STAGE_1E_RUN_ID) { $env:STAGE_1E_RUN_ID } else { 'run-' + ([guid]::NewGuid().ToString('N').Substring(0,12)) }
if ($script:RunId -notmatch '^run-[a-z0-9]+$') { throw 'Invalid Stage 1E run identity.' }
$suffix = $script:RunId.Substring(4)
$target = @{ runId=$script:RunId; database="eazinvoice_stage1e_$suffix"; container="eazinvoice-stage1e-$suffix"; ownershipLabel="eazinvoice.stage1e.run=$script:RunId"; postgresVersion="17"; requireAttestation=$true; owned=$true; production=$false; existingResource=$false }
$targetJson = $target | ConvertTo-Json -Compress

if (-not $Execute) {
  [pscustomobject]@{ Mode='plan-only'; Target=$target; ExecuteRequired=$true; DockerTouched=$false; PostgreSQLTouched=$false; Preflight='Deferred until -Execute because no bootstrap was selected.' } | ConvertTo-Json -Depth 5
  exit 0
}
if ($env:STAGE_1E_RUNTIME_AUTHORIZATION -ne 'true') { throw 'Stage 1E execution requires STAGE_1E_RUNTIME_AUTHORIZATION=true.' }
$preflight = Assert-Stage1eSafeEnvironment
$null = Assert-NoStage1eOrphans
$env:STAGE_1E_RUNTIME_BOOTSTRAP = $preflight.Bootstrap
$env:STAGE_1E_TARGET_JSON = $targetJson
$env:STAGE_1E_MODE = 'execute'
$tempDir = Join-Path ([IO.Path]::GetTempPath()) ("stage1e-" + $script:RunId)
New-Item -ItemType Directory -Path $tempDir -Force | Out-Null
$attestationFile = Join-Path $tempDir 'attestation.json'
$approvalFile = Join-Path $tempDir 'approval.json'
$env:STAGE_1E_ATTESTATION_FILE = $attestationFile
$env:STAGE_1E_APPROVAL_FILE = $approvalFile
$env:STAGE_1E_STATE_DIR = $script:StateDir
$env:STAGE_1E_PARENT_PID = $PID
$env:STAGE_1E_PARENT_START_TIME = (Get-Process -Id $PID).StartTime.ToUniversalTime().ToString('o')
$heartbeatFile = Join-Path $tempDir 'heartbeat.json'
$env:STAGE_1E_HEARTBEAT_FILE = $heartbeatFile
$heartbeatTimer = $null
$script:DiagnosticDir = $tempDir
Write-Stage1eJournal 'INITIALIZING'
try {
  $stdoutFile = Join-Path $tempDir 'stdout.json'; $stderrFile = Join-Path $tempDir 'stderr.log'
  $node = Start-Process node -ArgumentList $env:STAGE_1E_RUNTIME_BOOTSTRAP -RedirectStandardOutput $stdoutFile -RedirectStandardError $stderrFile -PassThru
  Write-Stage1eJournal 'ACTIVE'
  $heartbeatTimer = New-Object System.Timers.Timer 1000
  Register-ObjectEvent -InputObject $heartbeatTimer -EventName Elapsed -Action { try { Set-Content -LiteralPath $using:heartbeatFile -Value (@{ runId=$using:RunId; parentPid=$using:PID; parentStartTime=$using:parentStartTime; timestamp=[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() } | ConvertTo-Json -Compress) } catch {} } | Out-Null
  $heartbeatTimer.Start()
  $deadline = [DateTime]::UtcNow.AddSeconds(60)
  while (-not (Test-Path -LiteralPath $attestationFile) -and -not $node.HasExited -and [DateTime]::UtcNow -lt $deadline) { Start-Sleep -Milliseconds 250 }
  if (-not (Test-Path -LiteralPath $attestationFile)) {
    $startupError = if (Test-Path -LiteralPath $stderrFile) { (Get-Content -LiteralPath $stderrFile -Raw).Trim() } else { '' }
    if (-not $node.HasExited) { Stop-Process -Id $node.Id -Force }
    Write-Stage1eJournal 'ABANDONED' 'Node failed before target attestation.'
    if ([string]::IsNullOrWhiteSpace($startupError)) { throw 'Stage 1E target attestation was not produced before timeout; Node produced no startup diagnostic.' }
    $safeStartupError = $startupError -replace '(?i)(password|token|secret|connectionString|databaseUrl)\s*[=:]\s*[^\s,;]+', '$1=[REDACTED]'
    throw "Stage 1E Node exited or failed before target attestation: $safeStartupError"
  }
  $attestation = Get-Content -LiteralPath $attestationFile -Raw | ConvertFrom-Json
  if ($attestation.runId -ne $script:RunId -or $attestation.container -ne $target.container -or $attestation.database -ne $target.database -or $attestation.ownershipLabel -ne $target.ownershipLabel -or [int]$attestation.postgresVersion -ne 17 -or $attestation.owned -ne $true -or $attestation.production -eq $true -or $attestation.existingResource -eq $true -or [int]$attestation.port -lt 1) { Set-Content $approvalFile '{"approved":false}'; if (-not $node.HasExited) { Stop-Process -Id $node.Id -Force }; throw 'Stage 1E target attestation failed independent PowerShell validation.' }
  Set-Content -LiteralPath $approvalFile -Value (@{ approved=$true; runId=$script:RunId; ownershipLabel=$target.ownershipLabel } | ConvertTo-Json -Compress)
  while (-not $node.HasExited -and [DateTime]::UtcNow -lt $deadline.AddMinutes(30)) { Start-Sleep -Milliseconds 250 }
  if (-not $node.HasExited) { Stop-Process -Id $node.Id -Force; throw 'Stage 1E runtime timed out.' }
  $nodeOutput = if (Test-Path $stdoutFile) { Get-Content $stdoutFile -Raw } else { '' }
  $nodeExitCode = $node.ExitCode
  if ($nodeExitCode -ne 0) { Write-Stage1eJournal 'ABANDONED' "Node exit code ${nodeExitCode}"; throw "Stage 1E Node runtime failed with exit code ${nodeExitCode}: $nodeOutput" }
  if ([string]::IsNullOrWhiteSpace($nodeOutput)) { throw 'Stage 1E Node runtime produced no structured evidence.' }
  try { $evidence = $nodeOutput | ConvertFrom-Json -ErrorAction Stop } catch { throw "Stage 1E Node runtime produced invalid evidence: $nodeOutput" }
  if (-not $evidence.stages -or -not ($evidence.stages | Where-Object { $_.stage -eq 'cleanup' -and $_.status -eq 'PASS' })) { throw 'Stage 1E Node runtime evidence is incomplete or cleanup did not PASS.' }
  if (-not ($evidence.stages | Where-Object { $_.stage -eq 'httpAccounting' -and $_.status -eq 'PASS' })) { throw 'Stage 1E Node runtime evidence is missing HTTP acceptance.' }
  if (-not ($evidence.stages | Where-Object { $_.stage -eq 'postgresAssertions' -and $_.status -eq 'PASS' })) { throw 'Stage 1E Node runtime evidence is missing PostgreSQL assertions.' }
  $absence = Get-Stage1eDockerAbsence $target.container
  if ($absence.state -ne 'ABSENT') { Write-Stage1eJournal 'CLEANUP_PENDING' $absence.detail; throw "Stage 1E cleanup is not independently verified: $($absence.state)" }
  $evidence = $nodeOutput | ConvertFrom-Json -ErrorAction Stop
  $evidence | Add-Member -NotePropertyName supervisorVerification -NotePropertyValue ([pscustomobject]@{ authority='powershell-docker-inspect'; state=$absence.state; runId=$script:RunId; container=$target.container; ownershipLabel=$target.ownershipLabel; verifiedAt=[DateTime]::UtcNow.ToString('o'); resources=@([pscustomobject]@{ runId=$script:RunId; id=$target.container; ownershipLabel=$target.ownershipLabel; type='container' }) }) -Force
  $env:STAGE_1E_EVIDENCE_JSON = ($evidence | ConvertTo-Json -Depth 20 -Compress)
  $validator = Join-Path $script:RepositoryRoot 'scripts\stage-1e-evidence-validator.mjs'
  $env:STAGE_1E_EXPECTED_TARGET_JSON = $targetJson
  $validationOutput = (& node $validator 2>&1 | Out-String).Trim()
  if ($LASTEXITCODE -ne 0) { throw "Stage 1E evidence integrity validation failed: $validationOutput" }
  try { $validation = $validationOutput | ConvertFrom-Json -ErrorAction Stop } catch { throw "Stage 1E evidence validator produced invalid output: $validationOutput" }
  if ($validation.status -ne 'STRUCTURAL_VALIDATION_PASS' -or $validation.runId -ne $script:RunId) { throw 'Stage 1E evidence did not satisfy the structural acceptance contract.' }
  if ($absence.state -ne 'ABSENT' -or $absence.identity -ne $target.container) { throw 'Stage 1E supervisor did not prove absence of the exact run-owned container.' }
  $final = [ordered]@{ status='FINAL_ACCEPTANCE_PASS'; runId=$script:RunId; target=$target; structuralValidation=$validation; supervisorVerification=$evidence.supervisorVerification; cleanupVerified=$true }
  Write-Stage1eJournal 'CLEANED'
  Write-Output (($final | ConvertTo-Json -Depth 20 -Compress) -replace '(?i)("(?:password|connectionString|databaseUrl|token|secret)"\s*:\s*)"[^"]*"', '$1"[REDACTED]"')
} finally {
  if ($heartbeatTimer) { $heartbeatTimer.Stop(); $heartbeatTimer.Dispose() }
  if ($node -and -not $node.HasExited) { Stop-Process -Id $node.Id -Force -ErrorAction SilentlyContinue }
  Remove-Item Env:STAGE_1E_EVIDENCE_JSON -ErrorAction SilentlyContinue
  Remove-Item Env:STAGE_1E_EXPECTED_TARGET_JSON -ErrorAction SilentlyContinue
  Remove-Item Env:STAGE_1E_ATTESTATION_FILE -ErrorAction SilentlyContinue
  Remove-Item Env:STAGE_1E_APPROVAL_FILE -ErrorAction SilentlyContinue
  Remove-Item Env:STAGE_1E_STATE_DIR -ErrorAction SilentlyContinue
  Remove-Item Env:STAGE_1E_PARENT_PID -ErrorAction SilentlyContinue
  Remove-Item Env:STAGE_1E_PARENT_START_TIME -ErrorAction SilentlyContinue
  Remove-Item Env:STAGE_1E_HEARTBEAT_FILE -ErrorAction SilentlyContinue
  if ($tempDir -and (Test-Path -LiteralPath $tempDir)) {
    $keepDiagnostics = $true
    if (-not $keepDiagnostics) { Remove-Item -LiteralPath $tempDir -Recurse -Force -ErrorAction SilentlyContinue }
  }
}
