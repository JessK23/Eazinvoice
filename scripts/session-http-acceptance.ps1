[CmdletBinding()]
param([int]$Port = 49327)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
. (Join-Path $PSScriptRoot 'session-acceptance-safety.ps1')
. (Join-Path $PSScriptRoot 'session-evidence.ps1')
$name = "eazinvoice-session-http-$([DateTime]::UtcNow.ToString('yyyyMMddHHmmssfff'))"
$containerId = $null
$ownerLabel = 'session-http-acceptance'
$api = $null
$dataDir = Join-Path ([IO.Path]::GetTempPath()) $name
$apiStdout = $null
$apiStderr = $null
$runSucceeded = $false
$lastPhase = 'initialization'
$failureMessage = $null
$evidenceRoot = Join-Path $root 'artifacts\phase1-http-acceptance\startup-failures'

function New-SecureBase64([int]$ByteCount) {
  $bytes = New-Object byte[] $ByteCount
  $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
  try {
    $rng.GetBytes($bytes)
    return [Convert]::ToBase64String($bytes)
  }
  finally {
    $rng.Dispose()
  }
}

$dbMarker = New-SecureBase64 24
$e2eSecret = New-SecureBase64 24

function Fail([string]$Message) { throw $Message }
function Assert-Exit([string]$Label) { if ($LASTEXITCODE -ne 0) { Fail "$Label failed with exit code $LASTEXITCODE." } }
function Invoke-NativeChecked([string]$Label, [string]$Executable, [object[]]$Arguments, [string]$InputText = $null) {
  $previousPreference = $ErrorActionPreference
  try {
    $ErrorActionPreference = 'Continue'
    if ($null -eq $InputText) {
      $output = @(& $Executable @Arguments 2>&1)
    }
    else {
      $output = @($InputText | & $Executable @Arguments 2>&1)
    }
    $exitCode = $LASTEXITCODE
  }
  finally {
    $ErrorActionPreference = $previousPreference
  }
  if ($exitCode -ne 0) {
    $diagnostic = ($output | ForEach-Object { $_.ToString() }) -join "`n"
    Fail "$Label failed with native exit code ${exitCode}: $diagnostic"
  }
  return $output
}
function Test-DockerNameAvailable([string]$ContainerName) {
  $previousPreference = $ErrorActionPreference
  try {
    $ErrorActionPreference = 'Continue'
    $inspection = @(docker inspect $ContainerName 2>&1)
    $exitCode = $LASTEXITCODE
  }
  finally {
    $ErrorActionPreference = $previousPreference
  }

  if ($exitCode -eq 0) {
    Fail "Generated container name already exists: $ContainerName."
  }

  $diagnostic = ($inspection | ForEach-Object { $_.ToString() }) -join "`n"
  if ($diagnostic -notmatch '(?i)no such object') {
    Fail "Docker name availability check failed with exit code ${exitCode}: $diagnostic"
  }
}
function Get-VerifiedContainer([string]$ExpectedId, [string]$ExpectedName, [string]$ExpectedOwner) {
  $raw = Invoke-NativeChecked 'Verify disposable container ownership' 'docker' @('inspect', $ExpectedId)
  try { return ConvertTo-VerifiedOwnedContainer (($raw -join "`n")) $ExpectedId $ExpectedName $ExpectedOwner }
  catch { Fail ("Disposable container ownership verification failed; refusing cleanup: " + $_.Exception.Message) }
}
function Get-Json([string]$Url, [string]$Method = 'GET', [object]$Body = $null, [hashtable]$Headers = @{}) {
  try {
    $params = @{ Uri = $Url; Method = $Method; Headers = $Headers; UseBasicParsing = $true; TimeoutSec = 10 }
    if ($null -ne $Body) { $params.ContentType = 'application/json'; $params.Body = ($Body | ConvertTo-Json -Compress) }
    $response = Invoke-WebRequest @params
    return @{ Status = [int]$response.StatusCode; Body = ($response.Content | ConvertFrom-Json) }
  } catch {
    if ($_.Exception.Response) {
      $reader = New-Object IO.StreamReader($_.Exception.Response.GetResponseStream())
      $content = $reader.ReadToEnd(); $reader.Dispose()
      return @{ Status = [int]$_.Exception.Response.StatusCode; Body = ($content | ConvertFrom-Json) }
    }
    throw
  }
}
function Get-SafeApiError([object]$ResponseBody) {
  if ($null -eq $ResponseBody) { return $null }
  $property = $ResponseBody.PSObject.Properties['error']
  if ($null -eq $property -or [string]::IsNullOrWhiteSpace([string]$property.Value)) { return $null }
  $message = [string]$property.Value
  $message = $message -replace '(?i)(password|secret|token|authorization|cookie|database_url|connection[_-]?string)\s*[:=]\s*[^,;\s]+', '$1=[REDACTED]'
  if ($message -match '(?i)postgres(ql)?://|bearer\s+') { return '[REDACTED SENSITIVE API ERROR]' }
  return $message.Substring(0, [Math]::Min($message.Length, 500))
}
function Wait-ApiReady([string]$Url, [System.Diagnostics.Process]$Process, [int]$TimeoutSec = 45) {
  $deadline = (Get-Date).AddSeconds($TimeoutSec)
  do {
    if ($Process.HasExited) { Fail "API process exited before readiness; inspect $apiStderr." }
    try {
      $response = Invoke-WebRequest -Uri ($Url + '/health') -Method Get -UseBasicParsing -TimeoutSec 3
      if ([int]$response.StatusCode -ge 200 -and [int]$response.StatusCode -lt 500) { return }
    } catch { }
    Start-Sleep -Milliseconds 500
  } while ((Get-Date) -lt $deadline)
  Fail "API did not become ready within ${TimeoutSec}s; inspect $apiStderr."
}

try {
  if ((Split-Path -Leaf $root) -ne 'eazinvoice') { Fail 'Runner must execute from the authorized eazinvoice project.' }
  if ($env:DATABASE_URL -or $env:EAZINVOICE_AUTHORIZER_DATABASE_URL) { Fail 'External database configuration is inherited; aborting.' }
  if (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) { Fail "API port $Port is already in use." }
  $lastPhase = 'docker-name-check'
  Test-DockerNameAvailable $name
  New-Item -ItemType Directory -Force -Path $dataDir | Out-Null
  $dbPassword = New-SecureBase64 24
  $appPassword = New-SecureBase64 24
  $auditPassword = New-SecureBase64 24
  $lastPhase = 'postgres-container-creation'
  $containerOutput = Invoke-NativeChecked 'PostgreSQL container creation' 'docker' @('run', '-d', '--name', $name, '--label', "eazinvoice.phase1.owner=$ownerLabel", '-e', "POSTGRES_PASSWORD=$dbPassword", '-e', 'POSTGRES_DB=eazinvoice_session', '-p', '127.0.0.1:0:5432', 'postgres:17')
  $containerId = ($containerOutput | Select-Object -Last 1).ToString().Trim()
  if ($containerId -notmatch '^[0-9a-f]{12,64}$') { Fail 'Docker returned an invalid disposable container ID.' }
  $ready = $false
  for ($i = 0; $i -lt 60; $i++) {
    $previousPreference = $ErrorActionPreference
    try { $ErrorActionPreference = 'Continue'; docker exec $name pg_isready -U postgres -d eazinvoice_session *> $null; $ready = ($LASTEXITCODE -eq 0) }
    finally { $ErrorActionPreference = $previousPreference }
    if ($ready) { break }
    Start-Sleep -Milliseconds 500
  }
  if (-not $ready) { Fail 'PostgreSQL did not become ready within 30 seconds.' }
  $dbPort = (docker port $name 5432/tcp).Trim().Split(':')[-1]
  $manifest = Get-Content (Join-Path $root 'database\migration-manifest-026-034.json') -Raw | ConvertFrom-Json
  $lastPhase = 'postgres-migrations'
  foreach ($file in $manifest.migrations) {
    $source = Join-Path $root ('database\migrations\' + $file)
    Invoke-NativeChecked "Copy migration $file" 'docker' @('cp', $source, ($name + ':/tmp/' + $file)) | Out-Null
    Invoke-NativeChecked "Apply migration $file" 'docker' @('exec', $name, 'psql', '-U', 'postgres', '-d', 'eazinvoice_session', '-v', 'ON_ERROR_STOP=1', '-f', ('/tmp/' + $file)) | Out-Null
  }
  $roleSql = "alter role eazinvoice_session_lifecycle password '$dbPassword';"
  Invoke-NativeChecked 'Configure disposable session role' 'docker' @('exec', '-i', $name, 'psql', '-U', 'postgres', '-d', 'eazinvoice_session', '-v', 'ON_ERROR_STOP=1') $roleSql | Out-Null
  $appRoleSql = "alter role eazinvoice_tenant_runtime password '$appPassword';"
  Invoke-NativeChecked 'Configure disposable application role' 'docker' @('exec', '-i', $name, 'psql', '-U', 'postgres', '-d', 'eazinvoice_session', '-v', 'ON_ERROR_STOP=1') $appRoleSql | Out-Null
  $auditRoleSql = "alter role eazinvoice_global_security_audit_writer password '$auditPassword';"
  Invoke-NativeChecked 'Configure disposable audit role' 'docker' @('exec', '-i', $name, 'psql', '-U', 'postgres', '-d', 'eazinvoice_session', '-v', 'ON_ERROR_STOP=1') $auditRoleSql | Out-Null
  $markerSql = "create table if not exists eazinvoice_e2e_run_marker (marker_id text primary key, marker text not null); truncate eazinvoice_e2e_run_marker; insert into eazinvoice_e2e_run_marker(marker_id, marker) values ('current', '$dbMarker');"
  Invoke-NativeChecked 'Create disposable database identity marker' 'docker' @('exec', '-i', $name, 'psql', '-U', 'postgres', '-d', 'eazinvoice_session', '-v', 'ON_ERROR_STOP=1') $markerSql | Out-Null
  $encodedDbPassword = [System.Uri]::EscapeDataString($dbPassword)
  $encodedAppPassword = [System.Uri]::EscapeDataString($appPassword)
  $bootstrapUrl = "postgresql://postgres:$encodedDbPassword@127.0.0.1:$dbPort/eazinvoice_session"
  $appUrl = "postgresql://eazinvoice_tenant_runtime:$encodedAppPassword@127.0.0.1:$dbPort/eazinvoice_session"
  $encodedAuditPassword = [System.Uri]::EscapeDataString($auditPassword)
  $auditUrl = "postgresql://eazinvoice_global_security_audit_writer:$encodedAuditPassword@127.0.0.1:$dbPort/eazinvoice_session"
  $sessionUrl = "postgresql://eazinvoice_session_lifecycle:$encodedDbPassword@127.0.0.1:$dbPort/eazinvoice_session"
  $env:EAZINVOICE_DATA_DIR = $dataDir
  $env:DATABASE_URL = $appUrl
  $env:EAZINVOICE_E2E_BOOTSTRAP_DATABASE_URL = $bootstrapUrl
  $env:EAZINVOICE_SESSION_DATABASE_URL = $sessionUrl
  $env:EAZINVOICE_SECURITY_AUDIT_DATABASE_URL = $auditUrl
  $env:EAZINVOICE_STORAGE = 'postgres'
  $env:NODE_ENV = 'test'; $env:EAZINVOICE_ENV = 'test'; $env:EAZINVOICE_E2E_AUTH = 'true'; $env:EAZINVOICE_E2E_PG_BOOTSTRAP = 'true'; $env:EAZINVOICE_E2E_PG_MARKER = $dbMarker; $env:EAZINVOICE_E2E_AUTH_SECRET = $e2eSecret
  $env:SUPABASE_URL = ''; $env:SUPABASE_ANON_KEY = ''; $env:SUPABASE_SERVICE_ROLE_KEY = ''
  $env:PORT = "$Port"
  $apiStdout = Join-Path $dataDir 'api.stdout.log'; $apiStderr = Join-Path $dataDir 'api.stderr.log'
  $lastPhase = 'api-process-start'
  $api = Start-Process node -ArgumentList 'apps/api/src/server.js' -WorkingDirectory $root -PassThru -WindowStyle Hidden -RedirectStandardOutput $apiStdout -RedirectStandardError $apiStderr
  $base = "http://127.0.0.1:$Port"
  $lastPhase = 'api-readiness'
  Wait-ApiReady $base $api
  # The guarded local fixture endpoint is used only in NODE_ENV=test.
  $lastPhase = 'fixture-bootstrap'
  $fixture = Get-Json "$base/__e2e__/session" 'POST' @{ password = 'Disposable-Only-Password-2026'; adminEmail = 'global-admin@eazinvoice.test' } @{ 'x-eazinvoice-e2e-secret' = $e2eSecret }
  if ($fixture.Status -ne 201) {
    $fixtureError = Get-SafeApiError $fixture.Body
    if ($fixtureError) {
      Fail "Synthetic fixture bootstrap returned HTTP $($fixture.Status): $fixtureError"
    }
    Fail "Synthetic fixture bootstrap returned HTTP $($fixture.Status); no diagnostic was provided."
  }
  $token = $fixture.Body.token
  if (-not $token) { Fail 'Fixture did not return an in-memory session token.' }
  $targetToken = $fixture.Body.betaToken
  $adminToken = $fixture.Body.adminToken
  if (-not $targetToken -or -not $adminToken) { Fail 'Administrator and target session fixtures were not returned.' }
  $me = Get-Json "$base/me" 'GET' $null @{ Authorization = "Bearer $token" }
  if ($me.Status -ne 200) { Fail "Authenticated /me returned HTTP $($me.Status)." }
  $targetBeforeRevoke = Get-Json "$base/me" 'GET' $null @{ Authorization = "Bearer $targetToken" }
  if ($targetBeforeRevoke.Status -ne 200) { Fail 'Target session was not valid before administrator revocation.' }
  $unauthorizedRevoke = Get-Json "$base/admin/sessions/revoke" 'POST' @{ sessionToken = $targetToken }
  if ($unauthorizedRevoke.Status -ne 401) { Fail "Unauthenticated revocation returned HTTP $($unauthorizedRevoke.Status), expected 401." }
  $adminRevoke = Get-Json "$base/admin/sessions/revoke" 'POST' @{ sessionToken = $targetToken } @{ Authorization = "Bearer $adminToken" }
  if ($adminRevoke.Status -ne 200) { Fail "Authorized administrator revocation returned HTTP $($adminRevoke.Status)." }
  $targetAfterRevoke = Get-Json "$base/me" 'GET' $null @{ Authorization = "Bearer $targetToken" }
  if ($targetAfterRevoke.Status -ne 401) { Fail "Administratively revoked session returned HTTP $($targetAfterRevoke.Status), expected 401." }
  $adminStillValid = Get-Json "$base/me" 'GET' $null @{ Authorization = "Bearer $adminToken" }
  if ($adminStillValid.Status -ne 200) { Fail 'Administrator session was affected by target revocation.' }
  $repeatRevoke = Get-Json "$base/admin/sessions/revoke" 'POST' @{ sessionToken = $targetToken } @{ Authorization = "Bearer $adminToken" }
  if ($repeatRevoke.Status -notin @(200, 503)) { Fail "Repeated revocation returned undocumented HTTP $($repeatRevoke.Status)." }
  Write-Output "ADMIN_REVOCATION_PASS: authorized revoke, denied reuse, admin continuity and unauthenticated denial."
  $logout = Get-Json "$base/auth/logout" 'POST' $null @{ Authorization = "Bearer $token" }
  if ($logout.Status -ne 200) { Fail "Logout returned HTTP $($logout.Status)." }
  $reuse = Get-Json "$base/me" 'GET' $null @{ Authorization = "Bearer $token" }
  if ($reuse.Status -ne 401) { Fail "Revoked-session reuse returned HTTP $($reuse.Status), expected 401." }
  Write-Output "SESSION_HTTP_ACCEPTANCE_PASS: login, PostgreSQL session, /me, logout and revoked reuse."
  Write-Output "ADMIN_AUDIT_VERIFICATION: BLOCKED - authoritative audit storage is not exposed by the current runner contract."
  Write-Output "EXPIRY/OUTAGE: BLOCKED - require separate valid-session lifecycle fixtures."
  $runSucceeded = $true
} catch {
  $failureMessage = $_.Exception.Message
  throw
} finally {
  if (-not $runSucceeded) {
    try {
      $stdoutText = if ($apiStdout -and (Test-Path -LiteralPath $apiStdout)) { Get-Content -LiteralPath $apiStdout -Raw } else { '' }
      $stderrText = if ($apiStderr -and (Test-Path -LiteralPath $apiStderr)) { Get-Content -LiteralPath $apiStderr -Raw } else { '' }
      $exitCode = if ($api) { [string]$api.ExitCode } else { '' }
      $readiness = if ($api -and $api.HasExited) { 'process-exited-before-readiness' } else { 'readiness-not-confirmed' }
      $evidence = Save-SessionFailureEvidence $evidenceRoot $name @{
        'runner-error.txt' = $failureMessage
        'last-phase.txt' = $lastPhase
        'api-exit-code.txt' = $exitCode
        'readiness.txt' = $readiness
        'api.stdout.log' = $stdoutText
        'api.stderr.log' = $stderrText
      } @{
        'dbPassword' = $dbPassword
        'appPassword' = $appPassword
        'auditPassword' = $auditPassword
        'e2eSecret' = $e2eSecret
        'bootstrapUrl' = $bootstrapUrl
        'appUrl' = $appUrl
        'sessionUrl' = $sessionUrl
        'auditUrl' = $auditUrl
      }
      Write-Warning "Sanitized startup evidence preserved at $evidence"
    } catch { Write-Warning ('Failure-evidence preservation failed: ' + $_.Exception.Message) }
  }
  if ($api) {
    Stop-Process -Id $api.Id -Force -ErrorAction SilentlyContinue
    try { $api.WaitForExit(5000) | Out-Null } catch { }
  }
  if ($containerId) {
    try {
      [void](Get-VerifiedContainer $containerId $name $ownerLabel)
      Invoke-NativeChecked "Remove verified disposable container and volume" "docker" @("rm", "-fv", $containerId) | Out-Null
    } catch { Write-Warning ("Cleanup safety failure: " + $_.Exception.Message) }
  }
  if (Test-Path $dataDir) { Remove-Item -LiteralPath $dataDir -Recurse -Force -ErrorAction SilentlyContinue }
  Remove-Item Env:EAZINVOICE_DATA_DIR,Env:DATABASE_URL,Env:EAZINVOICE_E2E_BOOTSTRAP_DATABASE_URL,Env:EAZINVOICE_SESSION_DATABASE_URL,Env:EAZINVOICE_SECURITY_AUDIT_DATABASE_URL,Env:EAZINVOICE_STORAGE,Env:PORT,Env:EAZINVOICE_E2E_AUTH,Env:EAZINVOICE_E2E_PG_BOOTSTRAP,Env:EAZINVOICE_E2E_PG_MARKER,Env:EAZINVOICE_E2E_AUTH_SECRET -ErrorAction SilentlyContinue
}
