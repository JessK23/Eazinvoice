# Shared, side-effect-free evidence helpers for the disposable session runner.

function Redact-SessionEvidence([string]$Text, [hashtable]$Secrets = @{}) {
  $safe = [string]$Text
  foreach ($key in $Secrets.Keys) {
    $value = [string]$Secrets[$key]
    if (-not [string]::IsNullOrEmpty($value)) { $safe = $safe.Replace($value, '[REDACTED]') }
  }
  $safe = $safe -replace '(?i)(postgres(?:ql)?://)([^\s/@:]+):([^\s@]+)@', '$1$2:[REDACTED]@'
  $safe = $safe -replace '(?i)(authorization\s*[:=]\s*(?:bearer\s+)?)[^\s,;]+', '$1[REDACTED]'
  $safe = $safe -replace '(?i)((?:token|secret|password|api[_-]?key|cookie)\s*[:=]\s*)[^\s,;]+', '$1[REDACTED]'
  return $safe
}

function Save-SessionFailureEvidence([string]$EvidenceRoot, [string]$RunName, [hashtable]$Fields, [hashtable]$Secrets = @{}) {
  if ([string]::IsNullOrWhiteSpace($EvidenceRoot) -or [string]::IsNullOrWhiteSpace($RunName)) { throw 'Evidence root and run name are required.' }
  $directory = Join-Path $EvidenceRoot $RunName
  New-Item -ItemType Directory -Force -Path $directory | Out-Null
  foreach ($entry in $Fields.GetEnumerator()) {
    $value = if ($null -eq $entry.Value) { '' } else { [string]$entry.Value }
    $safe = Redact-SessionEvidence $value $Secrets
    Set-Content -LiteralPath (Join-Path $directory ([string]$entry.Key)) -Value $safe -Encoding UTF8
  }
  return $directory
}
