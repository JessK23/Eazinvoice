function Invoke-Stage1eProcessCapture {
  param(
    [Parameter(Mandatory = $true)][string]$FileName,
    [Parameter(Mandatory = $true)][string[]]$Arguments,
    [Parameter(Mandatory = $true)][string]$RequestedIdentity,
    [int]$TimeoutMilliseconds = 30000
  )
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = $FileName
  $psi.UseShellExecute = $false
  $psi.CreateNoWindow = $true
  $psi.RedirectStandardOutput = $true
  $psi.RedirectStandardError = $true
  $quote = { param($value) '"' + ($value -replace '(\\*)"', '$1$1\"' -replace '(\\+)$', '$1$1') + '"' }
  $psi.Arguments = (($Arguments | ForEach-Object { & $quote ([string]$_) }) -join ' ')
  $process = New-Object System.Diagnostics.Process
  $process.StartInfo = $psi
  try {
    try { if (-not $process.Start()) { throw 'Process did not start.' } }
    catch { return [pscustomobject]@{ ExitCode = -1; RequestedIdentity = $RequestedIdentity; ExecutionFailed = $true; Stdout = ''; Stderr = $_.Exception.Message } }
    $stdoutTask = $process.StandardOutput.ReadToEndAsync()
    $stderrTask = $process.StandardError.ReadToEndAsync()
    if (-not $process.WaitForExit($TimeoutMilliseconds)) {
      try { $process.Kill() } catch {}
      return [pscustomobject]@{ ExitCode = -1; RequestedIdentity = $RequestedIdentity; ExecutionFailed = $true; Stdout = ''; Stderr = 'Process capture timed out.' }
    }
    $process.WaitForExit()
    return [pscustomobject]@{ ExitCode = $process.ExitCode; RequestedIdentity = $RequestedIdentity; ExecutionFailed = $false; Stdout = $stdoutTask.Result; Stderr = $stderrTask.Result }
  }
  catch {
    return [pscustomobject]@{ ExitCode = -1; RequestedIdentity = $RequestedIdentity; ExecutionFailed = $true; Stdout = ''; Stderr = $_.Exception.Message }
  }
  finally { $process.Dispose() }
}

function Get-Stage1eDockerClassification {
  param($Result)

  if ($null -eq $Result) { return [pscustomobject]@{ state = 'UNVERIFIED'; detail = 'Missing Docker inspection result.' } }
  $required = @('ExitCode', 'RequestedIdentity', 'ExecutionFailed', 'Stdout', 'Stderr')
  foreach ($name in $required) {
    if (-not $Result.PSObject.Properties.Name.Contains($name)) { return [pscustomobject]@{ state = 'UNVERIFIED'; detail = "Docker inspection result is missing $name." } }
  }
  if ($Result.ExecutionFailed -isnot [bool]) { return [pscustomobject]@{ state = 'UNVERIFIED'; detail = 'ExecutionFailed must be a Boolean.' } }
  if ($Result.ExitCode -is [bool] -or $Result.ExitCode -isnot [int] -and $Result.ExitCode -isnot [long]) { return [pscustomobject]@{ state = 'UNVERIFIED'; detail = 'ExitCode must be an integer.' } }
  if ($Result.RequestedIdentity -isnot [string] -or [string]::IsNullOrWhiteSpace($Result.RequestedIdentity)) { return [pscustomobject]@{ state = 'UNVERIFIED'; detail = 'RequestedIdentity must be a non-empty string.' } }
  if ($Result.Stdout -isnot [string] -or $Result.Stderr -isnot [string]) { return [pscustomobject]@{ state = 'UNVERIFIED'; detail = 'Stdout and Stderr must be strings.' } }
  if ($Result.ExecutionFailed) { return [pscustomobject]@{ state = 'UNVERIFIED'; detail = 'Docker inspection could not be executed.' } }

  $exitCode = [int64]$Result.ExitCode
  if ($exitCode -lt 0) { return [pscustomobject]@{ state = 'UNVERIFIED'; detail = 'ExitCode cannot be negative.' } }
  $stdout = $Result.Stdout.Trim()
  $diagnostic = $Result.Stderr.Trim()
  if ($exitCode -eq 0) {
    if ($diagnostic -match '(?i)error response from daemon|no such container|permission denied|daemon unavailable|not found' -or $stdout -match '(?i)error response from daemon|no such container|permission denied|daemon unavailable') {
      return [pscustomobject]@{ state = 'UNVERIFIED'; detail = 'Docker inspection contained contradictory error evidence.' }
    }
    if (-not $Result.PSObject.Properties.Name.Contains('Identity') -or $Result.Identity -isnot [string] -or [string]::IsNullOrWhiteSpace($Result.Identity) -or $Result.Identity -ne $Result.RequestedIdentity) {
      return [pscustomobject]@{ state = 'UNVERIFIED'; detail = 'Docker inspection identity did not match the requested resource.' }
    }
    return [pscustomobject]@{ state = 'PRESENT'; detail = 'Container is inspectable.'; identity = $Result.Identity }
  }

  $match = [regex]::Match($diagnostic, '^Error response from daemon:[ \t]*no such container(?::[ \t]*(?<name>[^\r\n]+))?[ \t]*$')
  if ($exitCode -eq 1 -and $match.Success) {
    if ($stdout) { return [pscustomobject]@{ state = 'UNVERIFIED'; detail = 'Docker absence result contained contradictory success output.' } }
    $reported = $match.Groups['name'].Value.Trim()
    if ($reported -and $reported -ne [string]$Result.RequestedIdentity) {
      return [pscustomobject]@{ state = 'UNVERIFIED'; detail = 'Docker reported absence for a different resource.' }
    }
    return [pscustomobject]@{ state = 'ABSENT'; detail = $diagnostic; identity = $Result.RequestedIdentity }
  }
  return [pscustomobject]@{ state = 'UNVERIFIED'; detail = $(if ($diagnostic) { $diagnostic } else { 'Docker inspection returned no diagnostic.' }) }
}
