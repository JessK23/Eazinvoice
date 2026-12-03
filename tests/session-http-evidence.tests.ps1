#requires -Version 5.1
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '..\scripts\session-evidence.ps1')
$root = Join-Path ([IO.Path]::GetTempPath()) ('eazinvoice-evidence-test-' + [guid]::NewGuid().ToString('N'))
try {
  $path = Save-SessionFailureEvidence $root 'synthetic-run' @{
    'stdout.log' = 'Authorization: Bearer bearer-secret token=abc123';
    'stderr.log' = 'postgresql://user:db-password@127.0.0.1:5432/db password=db-password';
    'phase.txt' = 'api-readiness'
  } @{ 'db-password' = 'db-password'; 'bearer-secret' = 'bearer-secret'; 'abc123' = 'abc123' }
  if (-not (Test-Path (Join-Path $path 'stdout.log'))) { throw 'Evidence stdout was not retained.' }
  $content = Get-Content (Join-Path $path 'stdout.log') -Raw
  if ($content -match 'bearer-secret|abc123') { throw 'Bearer token was retained.' }
  $dbContent = Get-Content (Join-Path $path 'stderr.log') -Raw
  if ($dbContent -match 'db-password') { throw 'Database password was retained.' }
  Write-Output 'SESSION_HTTP_EVIDENCE_PASS: sanitization and retention.'
}
finally { if (Test-Path $root) { Remove-Item $root -Recurse -Force } }
