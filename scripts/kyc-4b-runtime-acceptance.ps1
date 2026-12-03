[CmdletBinding(SupportsShouldProcess)]
param(
  [switch]$Execute,
  [string]$ClusterName = "eazinvoice-kyc-4b-$([guid]::NewGuid().ToString('N').Substring(0, 12))",
  [string]$DatabaseName = "eazinvoice_kyc_4b_$([guid]::NewGuid().ToString('N').Substring(0, 12))",
  [string]$ProjectRoot = (Split-Path -Parent $PSScriptRoot)
)

$ErrorActionPreference = "Stop"
$protected = @("eazinvoice", "eazinvoice_kyc_test", "eazinvoice_kyc_rls_rehearsal")
if ($protected -contains $DatabaseName) { throw "Protected database target rejected: $DatabaseName" }
if ($DatabaseName -notmatch '^eazinvoice_kyc_4b_[a-z0-9_]+$') { throw "Database must be a dedicated KYC-4B target" }
if ($ClusterName -notmatch '^eazinvoice-kyc-4b-[a-z0-9]+$') { throw "Cluster must be owned by KYC-4B" }

$plan = [ordered]@{
  cluster = $ClusterName
  database = $DatabaseName
  migrations = "Supported repository migrations only; applied only to the disposable target"
  roles = @("eazinvoice_tenant_runtime", "eazinvoice_tenant_broker")
  cases = 8
  providers = "Disabled; synthetic fixtures only"
  cleanup = "Only resources created by this invocation"
  stages = @(
    "isolated PostgreSQL 17 target and restricted roles",
    "supported migrations",
    "core identity/business/subscription fixture",
    "KYC case/consent/evidence fixture",
    "createServerAsync explicit postgresPool",
    "guarded POST /__e2e__/session",
    "eight authenticated POST /subscriptions cases",
    "authoritative PostgreSQL assertions",
    "owned cleanup and redacted reporting"
  )
}
Write-Output ($plan | ConvertTo-Json -Depth 4)

if (-not $Execute) {
  Write-Output "PLAN ONLY: no Docker, PostgreSQL, migrations, application server or HTTP acceptance executed."
  Write-Output "R11 OFFLINE CHECK: all orchestration stages are declared; runtime provisioning remains disabled."
  exit 0
}

if (-not $PSCmdlet.ShouldProcess("$ClusterName / $DatabaseName", "Execute KYC-4B isolated runtime acceptance")) { exit 0 }
if (-not $env:KYC_4B_RUNTIME_BOOTSTRAP) { throw "KYC-4B execution requires KYC_4B_RUNTIME_BOOTSTRAP pointing to an approved isolated runtime bootstrap module." }
$entrypoint = Join-Path $ProjectRoot "scripts/kyc-4b-runtime-entrypoint.mjs"
if (-not (Test-Path -LiteralPath $entrypoint)) { throw "KYC-4B Node entrypoint not found: $entrypoint" }
$env:KYC_4B_RUN_ID = "run-$($ClusterName.Substring("eazinvoice-kyc-4b-".Length))"
$env:KYC_4B_DATABASE_NAME = $DatabaseName
$node = Get-Command node -ErrorAction Stop
& $node.Source $entrypoint
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
