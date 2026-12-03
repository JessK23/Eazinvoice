[CmdletBinding()]
param(
  [string]$RepositoryRoot = (Get-Location).Path,
  [string]$ProbeStdout,
  [string]$ProbeStderr,
  [int]$ProbeExitCode,
  [string]$ConnectionString = $env:PHASE3A_CONNECTION_STRING,
  [string]$SecretFile = $env:PHASE3A_SECRET_FILE,
  [string]$TargetId = $(if($env:PHASE3A_TARGET_ID){$env:PHASE3A_TARGET_ID}else{'phase3a-upgrade-rehearsal-1'})
)

$ErrorActionPreference = 'Stop'
$profiles = @{
  'phase3a-upgrade-rehearsal-1' = @{ Host = '127.0.0.1'; Port = 55492; Database = 'eazinvoice_phase3a_upgrade_rehearsal' }
  'phase3a-upgrade-rehearsal-2' = @{ Host = '127.0.0.1'; Port = 55493; Database = 'eazinvoice_phase3a_upgrade_rehearsal_2' }
  'phase3a-upgrade-rehearsal-3' = @{ Host = '127.0.0.1'; Port = 55494; Database = 'eazinvoice_phase3a_upgrade_rehearsal_3' }
}
if(-not $profiles.ContainsKey($TargetId)){ throw 'Target is not explicitly allowlisted' }
$profile = $profiles[$TargetId]
$ExpectedTargetId = $TargetId
$ExpectedHost = $profile.Host
$ExpectedPort = $profile.Port
$ExpectedDatabase = $profile.Database

function Test-ProbeResult {
  param([string]$Stdout, [string]$Stderr, [int]$ExitCode)
  if ($ExitCode -ne 0) { throw "CLI probe exited with code $ExitCode" }
  try { $result = $Stdout | ConvertFrom-Json -ErrorAction Stop } catch { throw 'CLI probe stdout is not valid JSON' }
  if ($result.status -ne 'CLI_PROBE') { throw 'CLI probe status mismatch' }
  if ([int]$result.migrationCount -ne 45) { throw 'CLI probe migration count mismatch' }
  if ($result.execution -ne 'NOT_RUN') { throw 'CLI probe execution state mismatch' }
  if ($result.target.targetId -ne $ExpectedTargetId) { throw 'CLI probe target ID mismatch' }
  [pscustomobject]@{ status = $result.status; migrationCount = [int]$result.migrationCount; execution = $result.execution; targetId = $result.target.targetId; stderrPresent = [bool]$Stderr }
}

function Test-ConnectionTarget {
  param([string]$Value)
  if ([string]::IsNullOrWhiteSpace($Value)) { throw 'PHASE3A_CONNECTION_STRING is missing' }
  try { $uri = [Uri]$Value } catch { throw 'PHASE3A_CONNECTION_STRING is invalid' }
  if ($uri.Host -ne $ExpectedHost -or $uri.Port -ne $ExpectedPort -or $uri.AbsolutePath.TrimStart('/') -ne $ExpectedDatabase) { throw 'PHASE3A_CONNECTION_STRING target mismatch' }
  return $true
}

function Test-SecretFile {
  param([string]$Value)
  if ([string]::IsNullOrWhiteSpace($Value)) { throw 'PHASE3A_SECRET_FILE is missing' }
  if (-not (Test-Path -LiteralPath $Value)) { throw 'PHASE3A_SECRET_FILE does not exist' }
  $expectedSecret = switch($TargetId) { 'phase3a-upgrade-rehearsal-2' { '.env.phase3a-a1-2' } 'phase3a-upgrade-rehearsal-3' { '.env.phase3a-a1-3' } default { '.env.phase3a-a1' } }
  if ([IO.Path]::GetFileName($Value) -ne $expectedSecret) { throw 'PHASE3A_SECRET_FILE belongs to another target' }
  if (-not (git -C $RepositoryRoot check-ignore $Value 2>$null)) { throw 'PHASE3A_SECRET_FILE is not Git-ignored' }
}

if (-not $PSBoundParameters.ContainsKey('ProbeStdout')) {
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = 'node'
  $psi.Arguments = 'scripts/phase-3a-upgrade-rehearsal.mjs --cli-probe'
  $psi.WorkingDirectory = $RepositoryRoot
  $psi.UseShellExecute = $false
  $psi.RedirectStandardOutput = $true
  $psi.RedirectStandardError = $true
  $process = New-Object System.Diagnostics.Process
  $process.StartInfo = $psi
  [void]$process.Start()
  $stdout = $process.StandardOutput.ReadToEnd()
  $stderr = $process.StandardError.ReadToEnd()
  $process.WaitForExit()
  $exitCode = $process.ExitCode
} else {
  $stdout = $ProbeStdout; $stderr = $ProbeStderr; $exitCode = $ProbeExitCode
}

try {
  $probe = Test-ProbeResult -Stdout $stdout -Stderr $stderr -ExitCode $exitCode
  Test-ConnectionTarget -Value $ConnectionString | Out-Null
  Test-SecretFile -Value $SecretFile
  [pscustomobject]@{ status = 'PASS'; probe = $probe; connectionTarget = "$ExpectedHost`:$ExpectedPort/$ExpectedDatabase" } | ConvertTo-Json -Compress
  exit 0
} catch {
  [pscustomobject]@{ status = 'BLOCKED'; reason = $_.Exception.Message } | ConvertTo-Json -Compress
  exit 1
}
