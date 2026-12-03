Set-StrictMode -Version Latest

function Acquire-Stage1eJournalLock {
  param([Parameter(Mandatory)][string]$Directory, [Parameter(Mandatory)][string]$RunId, [int]$MaxAttempts = 20, [int]$RetryDelayMs = 25)
  $lock = Join-Path $Directory "$RunId.lock"
  for ($attempt = 0; $attempt -lt $MaxAttempts; $attempt++) {
    try {
      New-Item -ItemType Directory -Path $lock -ErrorAction Stop | Out-Null
      $owner = Join-Path $lock 'owner'
      $token = "$PID-$([guid]::NewGuid().ToString('N'))"
      @{ token = $token; pid = $PID; createdAt = [DateTime]::UtcNow.ToString('o') } | ConvertTo-Json -Compress | Set-Content -LiteralPath $owner -Encoding UTF8 -NoNewline
      return [pscustomobject]@{ Path = $lock; Token = $token }
    } catch {
      if ($attempt -eq ($MaxAttempts - 1)) { throw 'JOURNAL_LOCK_HELD: Stage 1E journal coordination timed out.' }
      Start-Sleep -Milliseconds $RetryDelayMs
    }
  }
  throw 'JOURNAL_LOCK_HELD'
}

function Release-Stage1eJournalLock {
  param([Parameter(Mandatory)]$Lock)
  $path = $Lock.Path; $token = $Lock.Token
  if (-not $path -or -not $token) { throw 'Stage 1E journal lock ownership is unavailable.' }
  if (-not (Test-Path -LiteralPath $path -PathType Container)) { throw 'Stage 1E journal lock disappeared before release.' }
  $ownerPath = Join-Path $path 'owner'
  if (-not (Test-Path -LiteralPath $ownerPath -PathType Leaf)) { throw 'Stage 1E journal lock owner record is missing.' }
  try { $owner = Get-Content -LiteralPath $ownerPath -Raw | ConvertFrom-Json } catch { throw 'Stage 1E journal lock owner record is malformed.' }
  if ($owner.token -ne $token) { throw 'Stage 1E journal lock ownership mismatch; refusing release.' }
  $handoff = "$path.releasing.$([guid]::NewGuid().ToString('N'))"
  try {
    Move-Item -LiteralPath $path -Destination $handoff -ErrorAction Stop
    Remove-Item -LiteralPath (Join-Path $handoff 'owner') -Force -ErrorAction Stop
    Remove-Item -LiteralPath $handoff -Force -ErrorAction Stop
  } catch { throw "Stage 1E journal lock release failed safely: $($_.Exception.Message)" }
}

Export-ModuleMember -Function Acquire-Stage1eJournalLock, Release-Stage1eJournalLock
