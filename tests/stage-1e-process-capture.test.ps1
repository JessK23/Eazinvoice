$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '..\scripts\lib\stage-1e-docker-classifier.ps1')

$script:passed = 0
function Assert-True($condition, [string]$message) {
  if (-not $condition) { throw "FAIL: $message" }
  $script:passed++
}
function Invoke-Fixture([string]$command, [int]$timeout = 5000, [string]$identity = 'fixture-container') {
  Invoke-Stage1eProcessCapture -FileName 'powershell' -Arguments @('-NoProfile', '-NonInteractive', '-Command', $command) -RequestedIdentity $identity -TimeoutMilliseconds $timeout
}

$r = Invoke-Fixture "Write-Output stdout-only"
Assert-True ($r.Stdout.Trim() -eq 'stdout-only' -and [string]::IsNullOrEmpty($r.Stderr) -and $r.ExitCode -eq 0 -and -not $r.ExecutionFailed) 'C01 stdout-only capture'

$r = Invoke-Fixture "[Console]::Error.WriteLine('stderr-only')"
Assert-True ($r.Stderr.Trim() -eq 'stderr-only' -and [string]::IsNullOrEmpty($r.Stdout) -and $r.ExitCode -eq 0) 'C02 stderr-only capture'

$r = Invoke-Fixture "Write-Output stdout; [Console]::Error.WriteLine('stderr')"
Assert-True ($r.Stdout.Trim() -eq 'stdout' -and $r.Stderr.Trim() -eq 'stderr') 'C03 simultaneous streams remain separated'

$r = Invoke-Fixture "exit 0"
Assert-True ($r.ExitCode -eq 0 -and -not $r.ExecutionFailed) 'C04 exit code 0 preserved'

$r = Invoke-Fixture "exit 1"
Assert-True ($r.ExitCode -eq 1 -and -not $r.ExecutionFailed) 'C05 exit code 1 preserved'

$r = Invoke-Fixture "exit 37"
Assert-True ($r.ExitCode -eq 37 -and -not $r.ExecutionFailed) 'C06 unexpected exit code preserved'

$r = Invoke-Stage1eProcessCapture -FileName 'stage-1e-command-does-not-exist.exe' -Arguments @('probe') -RequestedIdentity 'fixture-container'
Assert-True ($r.ExecutionFailed -eq $true) 'C07 process-launch failure is explicit'

$r = Invoke-Fixture "Start-Sleep -Seconds 3" 100
Assert-True ($r.ExecutionFailed -eq $true) 'C08 timeout is explicit failure'
Assert-True ((Get-Stage1eDockerClassification $r).state -eq 'UNVERIFIED') 'C09 timeout is unverified'

$r = Invoke-Fixture "Write-Output 'Error response from daemon: no such container'; [Console]::Error.WriteLine('permission denied')" 5000
Assert-True ((Get-Stage1eDockerClassification ([pscustomobject]@{ ExitCode=$r.ExitCode; RequestedIdentity=$r.RequestedIdentity; ExecutionFailed=$r.ExecutionFailed; Stdout=$r.Stdout; Stderr=$r.Stderr })).state -eq 'UNVERIFIED') 'C10 contradictory evidence is unverified'

Assert-True ($r.RequestedIdentity -eq 'fixture-container') 'C11 identity propagation'

$failure = Invoke-Stage1eProcessCapture -FileName 'stage-1e-command-does-not-exist.exe' -Arguments @('probe') -RequestedIdentity 'fixture-container'
Assert-True ((Get-Stage1eDockerClassification $failure).state -ne 'ABSENT') 'C12 capture failure cannot be absent'

$present = [pscustomobject]@{ ExitCode=0; RequestedIdentity='fixture-container'; ExecutionFailed=$false; Stdout='fixture-container'; Stderr=''; Identity='fixture-container' }
Assert-True ((Get-Stage1eDockerClassification $present).state -eq 'PRESENT') 'C13 valid inspection is present'

$absent = [pscustomobject]@{ ExitCode=1; RequestedIdentity='fixture-container'; ExecutionFailed=$false; Stdout=''; Stderr='Error response from daemon: no such container: fixture-container' }
Assert-True ((Get-Stage1eDockerClassification $absent).state -eq 'ABSENT') 'C14 recognized absence is absent'

$ambiguous = [pscustomobject]@{ ExitCode=1; RequestedIdentity='fixture-container'; ExecutionFailed=$false; Stdout=''; Stderr='container not found' }
Assert-True ((Get-Stage1eDockerClassification $ambiguous).state -eq 'UNVERIFIED') 'C15 ambiguous diagnostic is unverified'

$r = Invoke-Fixture "1..1000 | ForEach-Object { Write-Output ('out-' + `$PSItem); [Console]::Error.WriteLine('err-' + `$PSItem) }" 10000
Assert-True ($r.Stdout -match 'out-1000' -and $r.Stderr -match 'err-1000' -and -not $r.ExecutionFailed) 'C16 substantial output has no deadlock'

$r = Invoke-Fixture "Start-Sleep -Seconds 3" 100
Assert-True ($r.ExecutionFailed -eq $true -and (Get-Stage1eDockerClassification $r).state -eq 'UNVERIFIED') 'C17 timed-out child cannot produce absence'

Write-Output "stage-1e-process-capture: $script:passed/17 PASS"
