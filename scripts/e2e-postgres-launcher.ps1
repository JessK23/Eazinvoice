#requires -Version 5.1
[CmdletBinding()]
param(
  [switch]$RunPlaywright
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$port = 3113
$serverProcess = $null
$secret = $null
$secretPtr = [IntPtr]::Zero
$stdout = Join-Path $env:TEMP "eazinvoice-e2e-server-$PID.out.log"
$stderr = Join-Path $env:TEMP "eazinvoice-e2e-server-$PID.err.log"

function Fail([string]$Message) { throw $Message }

function New-E2eSecret {
  $alphabet = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"
  $rng = New-Object System.Security.Cryptography.RNGCryptoServiceProvider
  $chars = New-Object System.Text.StringBuilder
  try {
    while ($chars.Length -lt 64) {
      $bytes = New-Object byte[] 256
      $rng.GetBytes($bytes)
      foreach ($byte in $bytes) {
        # Rejection sampling avoids modulo bias (256 is not divisible by alphabet length).
        $limit = 256 - (256 % $alphabet.Length)
        if ($byte -ge $limit) { continue }
        [void]$chars.Append($alphabet[$byte % $alphabet.Length])
        if ($chars.Length -eq 64) { break }
      }
    }
    return $chars.ToString()
  } finally {
    $rng.Dispose()
  }
}

function Import-TestEnvironment {
  $envPath = Join-Path $root ".env.test.local"
  if (-not (Test-Path -LiteralPath $envPath)) { Fail ".env.test.local is required." }
  foreach ($line in Get-Content -LiteralPath $envPath) {
    if ($line -match '^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$') {
      $name = $matches[1]
      $value = $matches[2].Trim()
      if ($value.Length -ge 2 -and (($value.StartsWith("'") -and $value.EndsWith("'")) -or ($value.StartsWith('"') -and $value.EndsWith('"')))) {
        $value = $value.Substring(1, $value.Length - 2)
      }
      [Environment]::SetEnvironmentVariable($name, $value, "Process")
    }
  }
  $env:NODE_ENV = "test"
  $env:EAZINVOICE_ENV = "test"
  $env:EAZINVOICE_STORAGE = "postgres"
  $env:EAZINVOICE_E2E_AUTH = "true"
  $env:EAZINVOICE_CORE_TABLE_SYNC = "false"
  $env:EAZINVOICE_POSTGRES_DUAL_WRITE = "false"
  $env:EAZINVOICE_WRITE_FOOTPRINT_INSPECTION = "true"
  $env:EAZINVOICE_WRITE_CEILING = "1428"
  $env:EAZINVOICE_REVERSAL_WRITE_CEILING = "1469"
  $env:PORT = [string]$port
  if (-not $env:DATABASE_URL) { Fail "DATABASE_URL is missing from .env.test.local." }
  if ([string]::IsNullOrWhiteSpace($env:E2E_ALPHA_EMAIL) -or [string]::IsNullOrWhiteSpace($env:E2E_BETA_EMAIL)) {
    Fail "E2E_ALPHA_EMAIL and E2E_BETA_EMAIL must identify the existing approved fixtures; refusing to allow random identity fallback."
  }
}

function Assert-PortFree {
  $listeners = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
  if ($listeners) { Fail "Port $port is already occupied; refusing to terminate or reuse another server." }
}

function Assert-Health {
  for ($i = 0; $i -lt 30; $i++) {
    try {
      $response = Invoke-WebRequest -Uri "http://127.0.0.1:$port/health" -UseBasicParsing -TimeoutSec 2
      if ($response.StatusCode -eq 200) { return }
    } catch { Start-Sleep -Milliseconds 500 }
  }
  Fail "Guarded PostgreSQL server did not become healthy on port $port."
}

try {
  Import-TestEnvironment
  Assert-PortFree
  $secret = New-E2eSecret
  $env:EAZINVOICE_E2E_AUTH_SECRET = $secret

  $serverProcess = Start-Process -FilePath "node" `
    -ArgumentList "scripts/e2e-postgres-server.mjs" `
    -WorkingDirectory $root -PassThru -WindowStyle Hidden `
    -RedirectStandardOutput $stdout -RedirectStandardError $stderr

  Assert-Health
  Write-Host "Guarded server health: PASS"

  & node (Join-Path $root "scripts/postgres-readonly-baseline-inspector.mjs")
  if ($LASTEXITCODE -ne 0) { Fail "Tenant-scoped financial preflight failed." }
  Write-Host "Tenant-scoped financial preflight: PASS"

  if ($RunPlaywright) {
    & npx playwright test --config=playwright.postgres.client.config.js tests/web/expense-postgres-acceptance.spec.js
    if ($LASTEXITCODE -ne 0) { Fail "Playwright acceptance failed; no automatic retry will occur." }
  } else {
    Write-Host "Non-mutating launcher validation complete. Playwright not executed."
  }
} finally {
  if ($serverProcess -and -not $serverProcess.HasExited) {
    Stop-Process -Id $serverProcess.Id -Force -ErrorAction SilentlyContinue
  }
  Remove-Item Env:EAZINVOICE_E2E_AUTH_SECRET -ErrorAction SilentlyContinue
  $secret = $null
  if ($secretPtr -ne [IntPtr]::Zero) {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($secretPtr)
  }
  Remove-Item -LiteralPath $stdout,$stderr -Force -ErrorAction SilentlyContinue
}
